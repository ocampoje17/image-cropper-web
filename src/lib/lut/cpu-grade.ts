import { applyLutToColor, clamp01, luminance } from './color'
import type { GradeOptions, Lut3D, LutFxSettings, LutLayer } from './types'
import { DEFAULT_FX } from './types'

function hash2(x: number, y: number, seed: number): number {
  let n = x * 374761393 + y * 668265263 + seed * 1274126177
  n = (n ^ (n >> 13)) * 1274126177
  n = n ^ (n >> 16)
  return (n >>> 0) / 4294967295
}

function gaussianBlurChannel(
  src: Float32Array,
  w: number,
  h: number,
  radius: number,
): Float32Array {
  const r = Math.max(1, Math.round(radius))
  const tmp = new Float32Array(src.length)
  const out = new Float32Array(src.length)
  const sigma = r * 0.5
  const kernel: number[] = []
  let sum = 0
  for (let i = -r; i <= r; i++) {
    const v = Math.exp(-(i * i) / (2 * sigma * sigma))
    kernel.push(v)
    sum += v
  }
  for (let i = 0; i < kernel.length; i++) kernel[i]! /= sum

  // horizontal
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let acc = 0
      for (let k = -r; k <= r; k++) {
        const xx = Math.min(w - 1, Math.max(0, x + k))
        acc += src[y * w + xx]! * kernel[k + r]!
      }
      tmp[y * w + x] = acc
    }
  }
  // vertical
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let acc = 0
      for (let k = -r; k <= r; k++) {
        const yy = Math.min(h - 1, Math.max(0, y + k))
        acc += tmp[yy * w + x]! * kernel[k + r]!
      }
      out[y * w + x] = acc
    }
  }
  return out
}

export function applyFxToImageData(
  imageData: ImageData,
  fx: LutFxSettings,
  seed = 1,
): void {
  const { width: w, height: h, data } = imageData
  const n = w * h
  const hasBloom = fx.bloom > 0.001
  const hasHalation = fx.halation > 0.001
  const hasGrain = fx.grain > 0.001

  if (!hasBloom && !hasHalation && !hasGrain) return

  let bloomR: Float32Array | null = null
  let bloomG: Float32Array | null = null
  let bloomB: Float32Array | null = null
  let halR: Float32Array | null = null
  let halG: Float32Array | null = null
  let halB: Float32Array | null = null

  if (hasBloom || hasHalation) {
    const thr = fx.bloomThreshold
    const br = new Float32Array(n)
    const bg = new Float32Array(n)
    const bb = new Float32Array(n)
    const hr = new Float32Array(n)
    const hg = new Float32Array(n)
    const hb = new Float32Array(n)
    for (let i = 0; i < n; i++) {
      const p = i * 4
      const r = data[p]! / 255
      const g = data[p + 1]! / 255
      const b = data[p + 2]! / 255
      const y = luminance(r, g, b)
      const bm = Math.max(0, y - thr) / (1 - thr + 1e-6)
      br[i] = r * bm
      bg[i] = g * bm
      bb[i] = b * bm
      // halation: red-weighted highlights
      const hm = Math.max(0, y - thr * 0.85)
      hr[i] = r * hm * 1.2
      hg[i] = g * hm * 0.4
      hb[i] = b * hm * 0.25
    }
    if (hasBloom) {
      const rad = Math.max(1, fx.bloomRadius * 0.35)
      bloomR = gaussianBlurChannel(br, w, h, rad)
      bloomG = gaussianBlurChannel(bg, w, h, rad)
      bloomB = gaussianBlurChannel(bb, w, h, rad)
    }
    if (hasHalation) {
      const rad = Math.max(1, fx.halationRadius * 0.4)
      halR = gaussianBlurChannel(hr, w, h, rad)
      halG = gaussianBlurChannel(hg, w, h, rad)
      halB = gaussianBlurChannel(hb, w, h, rad)
    }
  }

  const grainAmt = fx.grain
  const grainSize = Math.max(0.5, fx.grainSize)

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x
      const p = i * 4
      let r = data[p]! / 255
      let g = data[p + 1]! / 255
      let b = data[p + 2]! / 255

      if (bloomR && bloomG && bloomB) {
        const a = fx.bloom
        r = clamp01(r + bloomR[i]! * a)
        g = clamp01(g + bloomG[i]! * a)
        b = clamp01(b + bloomB[i]! * a)
      }
      if (halR && halG && halB) {
        const a = fx.halation
        r = clamp01(r + halR[i]! * a)
        g = clamp01(g + halG[i]! * a * 0.7)
        b = clamp01(b + halB[i]! * a * 0.5)
      }
      if (hasGrain) {
        const gx = Math.floor(x / grainSize)
        const gy = Math.floor(y / grainSize)
        const nse = hash2(gx, gy, seed) * 2 - 1
        const y0 = luminance(r, g, b)
        const response = 1 - Math.abs(y0 - 0.5) * 0.6
        const gamt = grainAmt * 0.18 * response
        r = clamp01(r + nse * gamt)
        g = clamp01(g + nse * gamt)
        b = clamp01(b + nse * gamt)
      }

      data[p] = Math.round(r * 255)
      data[p + 1] = Math.round(g * 255)
      data[p + 2] = Math.round(b * 255)
    }
  }
}

function effectiveLayers(opts: GradeOptions): LutLayer[] {
  if (opts.layers && opts.layers.length > 0) {
    return opts.layers.filter((l) => l.enabled && l.lutId && l.amount > 0)
  }
  return []
}

export function gradeImageDataCpu(
  imageData: ImageData,
  opts: GradeOptions,
): ImageData {
  const layers = effectiveLayers(opts)
  const { width, height, data } = imageData
  const out = new ImageData(width, height)
  const od = out.data

  // Pre-resolve LUTs
  const resolved: Array<{ lut: Lut3D; amount: number }> = []
  for (const layer of layers) {
    if (!layer.lutId) continue
    const lut = opts.resolveLut(layer.lutId)
    if (!lut || lut.id === 'identity') continue
    resolved.push({ lut, amount: layer.amount })
  }

  // Simple mode: single amount with first resolved from external single-lut callers
  // handled by layers always

  for (let i = 0; i < width * height; i++) {
    const p = i * 4
    let r = data[p]! / 255
    let g = data[p + 1]! / 255
    let b = data[p + 2]! / 255
    const a = data[p + 3]!

    for (const { lut, amount } of resolved) {
      ;[r, g, b] = applyLutToColor(lut, r, g, b, amount)
    }

    od[p] = Math.round(clamp01(r) * 255)
    od[p + 1] = Math.round(clamp01(g) * 255)
    od[p + 2] = Math.round(clamp01(b) * 255)
    od[p + 3] = a
  }

  const fx = opts.fx ?? DEFAULT_FX
  applyFxToImageData(out, fx, opts.seed ?? 1)
  return out
}

export function canvasFromImageData(imageData: ImageData): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = imageData.width
  canvas.height = imageData.height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas 2D unavailable')
  ctx.putImageData(imageData, 0, 0)
  return canvas
}

export function sourceToImageData(
  source: CanvasImageSource,
  width: number,
  height: number,
): ImageData {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) throw new Error('Canvas 2D unavailable')
  ctx.drawImage(source, 0, 0, width, height)
  return ctx.getImageData(0, 0, width, height)
}
