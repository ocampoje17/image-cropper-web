import { detectGpuBackend } from '@/lib/gpu/detect'
import type { GpuBackendKind } from './types'
import {
  applyFxToImageData,
  canvasFromImageData,
  gradeImageDataCpu,
  sourceToImageData,
} from './cpu-grade'
import type { GradeOptions, Lut3D, LutFxSettings, LutLayer } from './types'
import { DEFAULT_FX } from './types'
import { webgl2ApplyLutLayers } from './webgl2-grade'
import { webgpuApplyLutLayers } from './webgpu-grade'

export interface GradeResult {
  canvas: HTMLCanvasElement
  backend: GpuBackendKind
}

function resolveLayers(
  opts: GradeOptions,
  singleLutId: string | null | undefined,
): Array<{ lut: Lut3D; amount: number }> {
  const out: Array<{ lut: Lut3D; amount: number }> = []

  if (opts.layers && opts.layers.length > 0) {
    for (const layer of opts.layers) {
      if (!layer.enabled || !layer.lutId || layer.amount <= 0) continue
      if (layer.lutId === 'identity' || layer.lutId === 'none') continue
      const lut = opts.resolveLut(layer.lutId)
      if (!lut || lut.id === 'identity') continue
      out.push({ lut, amount: layer.amount })
    }
    return out
  }

  if (singleLutId && singleLutId !== 'identity' && singleLutId !== 'none') {
    const lut = opts.resolveLut(singleLutId)
    if (lut && lut.id !== 'identity') {
      out.push({ lut, amount: opts.amount })
    }
  }
  return out
}

function hasActiveFx(fx?: LutFxSettings): boolean {
  if (!fx) return false
  return fx.grain > 0.001 || fx.halation > 0.001 || fx.bloom > 0.001
}

/**
 * Grade an image with LUT layers + optional cinematic FX.
 * Prefers WebGPU → WebGL2 → CPU. Non-stacking is ensured by always
 * starting from the provided base source (not a previously graded bitmap).
 */
export async function gradeImage(
  source: CanvasImageSource,
  width: number,
  height: number,
  opts: GradeOptions & { lutId?: string | null; preferredBackend?: GpuBackendKind },
): Promise<GradeResult> {
  const layers = resolveLayers(opts, opts.lutId)
  const fx = opts.fx ?? DEFAULT_FX
  const needFx = hasActiveFx(fx)

  // Fast path: nothing to do
  if (layers.length === 0 && !needFx) {
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    canvas.getContext('2d')!.drawImage(source, 0, 0, width, height)
    return { canvas, backend: 'cpu' }
  }

  let backend: GpuBackendKind =
    opts.preferredBackend ?? (await detectGpuBackend())

  // Prefer WebGPU
  if (!opts.preferredBackend) {
    backend = await detectGpuBackend()
  }

  let canvas: HTMLCanvasElement | null = null
  let used: GpuBackendKind = 'cpu'

  if (layers.length > 0 && backend === 'webgpu') {
    canvas = await webgpuApplyLutLayers(source, width, height, layers)
    if (canvas) used = 'webgpu'
  }

  if (!canvas && layers.length > 0 && (backend === 'webgpu' || backend === 'webgl2')) {
    try {
      canvas = webgl2ApplyLutLayers(source, width, height, layers)
      used = 'webgl2'
    } catch {
      canvas = null
    }
  }

  if (!canvas) {
    // Full CPU path including layers
    const imageData = sourceToImageData(source, width, height)
    const graded = gradeImageDataCpu(imageData, {
      ...opts,
      layers: layers.map(
        (l, i): LutLayer => ({
          id: `L${i}`,
          lutId: l.lut.id,
          amount: l.amount,
          enabled: true,
        }),
      ),
      resolveLut: (id) => layers.find((l) => l.lut.id === id)?.lut ?? opts.resolveLut(id),
      fx: needFx ? fx : DEFAULT_FX,
    })
    return { canvas: canvasFromImageData(graded), backend: 'cpu' }
  }

  // Apply FX on CPU after GPU LUT
  if (needFx) {
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    if (ctx) {
      const imageData = ctx.getImageData(0, 0, width, height)
      applyFxToImageData(imageData, fx, opts.seed ?? 1)
      ctx.putImageData(imageData, 0, 0)
    }
  }

  return { canvas, backend: used }
}

/** Preview-friendly: may downscale for performance when maxEdge set. */
export async function gradeImagePreview(
  source: CanvasImageSource,
  srcW: number,
  srcH: number,
  opts: GradeOptions & { lutId?: string | null; maxEdge?: number },
): Promise<GradeResult & { previewScale: number }> {
  const maxEdge = opts.maxEdge ?? 2048
  const scale = Math.min(1, maxEdge / Math.max(srcW, srcH))
  const w = Math.max(1, Math.round(srcW * scale))
  const h = Math.max(1, Math.round(srcH * scale))

  let src: CanvasImageSource = source
  if (scale < 1) {
    const c = document.createElement('canvas')
    c.width = w
    c.height = h
    c.getContext('2d')!.drawImage(source, 0, 0, w, h)
    src = c
  }

  const result = await gradeImage(src, w, h, opts)
  return { ...result, previewScale: scale }
}
