import { applyLutToColor } from './color'
import type { Lut3D } from './types'
import { fitMaxEdge, THUMB_MAX_EDGE } from './thumb-cache'

export type BaseThumb = {
  imageData: ImageData
  width: number
  height: number
}

/** Downscale source once for all list thumbnails. */
export function createBaseThumb(
  source: CanvasImageSource,
  srcW: number,
  srcH: number,
  maxEdge: number = THUMB_MAX_EDGE,
): BaseThumb {
  const { width, height } = fitMaxEdge(srcW, srcH, maxEdge)
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) throw new Error('Canvas 2D unavailable')
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(source, 0, 0, width, height)
  return {
    imageData: ctx.getImageData(0, 0, width, height),
    width,
    height,
  }
}

/**
 * Apply a single LUT at full strength onto a copy of base ImageData.
 * CPU-only — appropriate for ~64px thumbs.
 */
export function gradeBaseWithLut(
  base: BaseThumb,
  lut: Lut3D | null,
  amount = 1,
): ImageData {
  const { width, height, imageData } = base
  const src = imageData.data
  const out = new ImageData(width, height)
  const dst = out.data
  const a = Math.min(1, Math.max(0, amount))

  if (!lut || lut.id === 'identity' || a <= 0) {
    dst.set(src)
    return out
  }

  for (let i = 0; i < width * height; i++) {
    const p = i * 4
    const r = src[p]! / 255
    const g = src[p + 1]! / 255
    const b = src[p + 2]! / 255
    const [or, og, ob] = applyLutToColor(lut, r, g, b, a)
    dst[p] = Math.round(or * 255)
    dst[p + 1] = Math.round(og * 255)
    dst[p + 2] = Math.round(ob * 255)
    dst[p + 3] = src[p + 3]!
  }
  return out
}

export async function imageDataToThumbBlob(
  imageData: ImageData,
  quality = 0.92,
): Promise<Blob> {
  const canvas = document.createElement('canvas')
  canvas.width = imageData.width
  canvas.height = imageData.height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas 2D unavailable')
  ctx.putImageData(imageData, 0, 0)
  return new Promise((resolve, reject) => {
    // Prefer PNG for crisp small previews (no JPEG blockiness)
    canvas.toBlob(
      (blob) => {
        if (blob) {
          resolve(blob)
          return
        }
        canvas.toBlob(
          (jpeg) =>
            jpeg ? resolve(jpeg) : reject(new Error('toBlob failed')),
          'image/jpeg',
          quality,
        )
      },
      'image/png',
    )
  })
}

export async function gradeLutThumbBlob(
  base: BaseThumb,
  lut: Lut3D | null,
  amount = 1,
): Promise<Blob> {
  const graded = gradeBaseWithLut(base, lut, amount)
  return imageDataToThumbBlob(graded)
}
