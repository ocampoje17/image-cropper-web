import { createCanvasFromSource } from './canvas'
import { encodeCanvas } from './encode'
import type { EncodeOptions, OutputFormat } from './types'

export interface CompressResult {
  blob: Blob
  quality: number
  width: number
  height: number
}

/**
 * Binary-search quality to approach a target byte size (lossy formats).
 * Falls back to a single encode when targetBytes is unset.
 */
export async function compressImage(
  source: CanvasImageSource,
  width: number,
  height: number,
  format: OutputFormat,
  options: {
    quality: number
    targetBytes?: number
    fillColor?: string
  },
): Promise<CompressResult> {
  const canvas = createCanvasFromSource(source, width, height)

  if (!options.targetBytes || options.targetBytes <= 0) {
    const blob = await encodeCanvas(canvas, {
      format,
      quality: options.quality,
      fillColor: options.fillColor,
    })
    return { blob, quality: options.quality, width, height }
  }

  let low = 0.05
  let high = 1
  let best: CompressResult | null = null
  const target = options.targetBytes

  for (let i = 0; i < 8; i++) {
    const mid = (low + high) / 2
    const encodeOpts: EncodeOptions = {
      format,
      quality: mid,
      fillColor: options.fillColor,
    }
    const blob = await encodeCanvas(canvas, encodeOpts)
    best = { blob, quality: mid, width, height }
    if (blob.size > target) {
      high = mid
    } else {
      low = mid
    }
  }

  return best!
}
