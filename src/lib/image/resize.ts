import { createCanvasFromSource } from './canvas'

export interface ResizeOptions {
  width: number
  height: number
  smooth?: boolean
}

export function resizeToCanvas(
  source: CanvasImageSource,
  options: ResizeOptions,
): HTMLCanvasElement {
  const w = Math.max(1, Math.round(options.width))
  const h = Math.max(1, Math.round(options.height))
  return createCanvasFromSource(source, w, h, { smooth: options.smooth !== false })
}

export function computeAspectSize(
  sourceW: number,
  sourceH: number,
  targetW?: number,
  targetH?: number,
): { width: number; height: number } {
  if (targetW && targetH) return { width: targetW, height: targetH }
  if (targetW) {
    return {
      width: targetW,
      height: Math.max(1, Math.round((targetW / sourceW) * sourceH)),
    }
  }
  if (targetH) {
    return {
      width: Math.max(1, Math.round((targetH / sourceH) * sourceW)),
      height: targetH,
    }
  }
  return { width: sourceW, height: sourceH }
}
