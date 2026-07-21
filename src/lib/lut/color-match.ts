import { bakeLutFromFn, DEFAULT_LUT_SIZE } from './bake'
import { clamp01, luminance } from './color'
import type { Lut3D } from './types'

function samplePixels(
  imageData: ImageData,
  maxSamples: number,
): Float32Array {
  const { width, height, data } = imageData
  const total = width * height
  const step = Math.max(1, Math.floor(total / maxSamples))
  const out: number[] = []
  for (let i = 0; i < total; i += step) {
    const p = i * 4
    const a = data[p + 3]!
    if (a < 8) continue
    out.push(data[p]! / 255, data[p + 1]! / 255, data[p + 2]! / 255)
    if (out.length / 3 >= maxSamples) break
  }
  return new Float32Array(out)
}

function meanStd(samples: Float32Array): {
  mean: [number, number, number]
  std: [number, number, number]
} {
  const n = samples.length / 3
  if (n === 0) {
    return { mean: [0.5, 0.5, 0.5], std: [0.25, 0.25, 0.25] }
  }
  let mr = 0
  let mg = 0
  let mb = 0
  for (let i = 0; i < samples.length; i += 3) {
    mr += samples[i]!
    mg += samples[i + 1]!
    mb += samples[i + 2]!
  }
  mr /= n
  mg /= n
  mb /= n
  let sr = 0
  let sg = 0
  let sb = 0
  for (let i = 0; i < samples.length; i += 3) {
    sr += (samples[i]! - mr) ** 2
    sg += (samples[i + 1]! - mg) ** 2
    sb += (samples[i + 2]! - mb) ** 2
  }
  sr = Math.sqrt(sr / n) || 1e-3
  sg = Math.sqrt(sg / n) || 1e-3
  sb = Math.sqrt(sb / n) || 1e-3
  return { mean: [mr, mg, mb], std: [sr, sg, sb] }
}

/** Build CDF histogram (256 bins) per channel */
function channelCdf(samples: Float32Array, channel: 0 | 1 | 2): Float32Array {
  const hist = new Float32Array(256)
  const n = samples.length / 3
  for (let i = 0; i < samples.length; i += 3) {
    const v = clamp01(samples[i + channel]!)
    hist[Math.min(255, Math.floor(v * 255))]! += 1
  }
  const cdf = new Float32Array(256)
  let acc = 0
  for (let i = 0; i < 256; i++) {
    acc += hist[i]! / n
    cdf[i] = acc
  }
  // ensure last is 1
  cdf[255] = 1
  return cdf
}

function invertCdf(cdf: Float32Array, target: number): number {
  // find smallest i where cdf[i] >= target
  for (let i = 0; i < 256; i++) {
    if (cdf[i]! >= target) return i / 255
  }
  return 1
}

function imageDataFromSource(
  source: CanvasImageSource,
  maxEdge: number,
): ImageData {
  let w: number
  let h: number
  if (source instanceof HTMLImageElement) {
    w = source.naturalWidth
    h = source.naturalHeight
  } else if (source instanceof HTMLCanvasElement) {
    w = source.width
    h = source.height
  } else if (typeof ImageBitmap !== 'undefined' && source instanceof ImageBitmap) {
    w = source.width
    h = source.height
  } else {
    // OffscreenCanvas etc.
    const s = source as { width: number; height: number }
    w = s.width
    h = s.height
  }
  const scale = Math.min(1, maxEdge / Math.max(w, h))
  const cw = Math.max(1, Math.round(w * scale))
  const ch = Math.max(1, Math.round(h * scale))
  const canvas = document.createElement('canvas')
  canvas.width = cw
  canvas.height = ch
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) throw new Error('Canvas 2D unavailable')
  ctx.drawImage(source, 0, 0, cw, ch)
  return ctx.getImageData(0, 0, cw, ch)
}

export type ColorMatchMode = 'reinhard' | 'histogram'

/**
 * Build a 3D LUT that transfers color statistics from reference → matches
 * source look toward reference (applied on source pixels).
 */
export function buildColorMatchLut(
  source: CanvasImageSource,
  reference: CanvasImageSource,
  opts?: {
    mode?: ColorMatchMode
    size?: number
    id?: string
    name?: string
    maxSamples?: number
    maxEdge?: number
  },
): Lut3D {
  const mode = opts?.mode ?? 'reinhard'
  const size = opts?.size ?? DEFAULT_LUT_SIZE
  const maxSamples = opts?.maxSamples ?? 8000
  const maxEdge = opts?.maxEdge ?? 512

  const srcData = imageDataFromSource(source, maxEdge)
  const refData = imageDataFromSource(reference, maxEdge)
  const srcSamples = samplePixels(srcData, maxSamples)
  const refSamples = samplePixels(refData, maxSamples)

  if (mode === 'histogram') {
    const srcCdfs = [
      channelCdf(srcSamples, 0),
      channelCdf(srcSamples, 1),
      channelCdf(srcSamples, 2),
    ] as const
    const refCdfs = [
      channelCdf(refSamples, 0),
      channelCdf(refSamples, 1),
      channelCdf(refSamples, 2),
    ] as const

    const mapChannel = (v: number, ch: 0 | 1 | 2) => {
      const bin = Math.min(255, Math.floor(clamp01(v) * 255))
      const p = srcCdfs[ch][bin]!
      return invertCdf(refCdfs[ch], p)
    }

    return bakeLutFromFn(
      size,
      (r, g, b) => [
        clamp01(mapChannel(r, 0)),
        clamp01(mapChannel(g, 1)),
        clamp01(mapChannel(b, 2)),
      ],
      {
        id: opts?.id ?? `match-${crypto.randomUUID()}`,
        name: opts?.name ?? 'Color Match',
        category: 'custom',
        source: 'match',
      },
    )
  }

  // Reinhard-style mean/std transfer in RGB (simple, fast, good enough)
  const srcStat = meanStd(srcSamples)
  const refStat = meanStd(refSamples)

  return bakeLutFromFn(
    size,
    (r, g, b) => {
      const rr =
        ((r - srcStat.mean[0]) * (refStat.std[0] / srcStat.std[0])) +
        refStat.mean[0]
      const gg =
        ((g - srcStat.mean[1]) * (refStat.std[1] / srcStat.std[1])) +
        refStat.mean[1]
      const bb =
        ((b - srcStat.mean[2]) * (refStat.std[2] / srcStat.std[2])) +
        refStat.mean[2]
      // mild luminance preserve blend so skin/structure less wrecked
      const y0 = luminance(r, g, b)
      const y1 = luminance(rr, gg, bb)
      const scale = y1 > 1e-6 ? y0 / y1 : 1
      const mix = 0.35
      const pr = clamp01(rr * lerp(1, scale, mix))
      const pg = clamp01(gg * lerp(1, scale, mix))
      const pb = clamp01(bb * lerp(1, scale, mix))
      return [pr, pg, pb]
    },
    {
      id: opts?.id ?? `match-${crypto.randomUUID()}`,
      name: opts?.name ?? 'Color Match',
      category: 'custom',
      source: 'match',
    },
  )
}

function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t
}

export async function buildColorMatchLutFromFiles(
  sourceBitmap: ImageBitmap,
  referenceFile: File,
  opts?: { mode?: ColorMatchMode; name?: string },
): Promise<Lut3D> {
  const refBitmap = await createImageBitmap(referenceFile)
  try {
    const modeLabel = opts?.mode === 'histogram' ? 'Hist' : 'Reinhard'
    const baseName = referenceFile.name.replace(/\.[^.]+$/, '')
    return buildColorMatchLut(sourceBitmap, refBitmap, {
      mode: opts?.mode ?? 'reinhard',
      name: opts?.name ?? `Match (${modeLabel}): ${baseName}`,
    })
  } finally {
    refBitmap.close()
  }
}
