import { canvasToBlob, canvasToImageData, fillCanvasBackground } from './canvas'
import { encodeBmp } from './encode-bmp'
import { encodeGif } from './encode-gif'
import { encodeIco } from './encode-ico'
import type { EncodeOptions, OutputFormat } from './types'
import { formatSupportsAlpha } from './types'

function quality01(q: number) {
  return Math.min(1, Math.max(0.01, q))
}

async function encodeWithJsquash(
  canvas: HTMLCanvasElement,
  format: 'image/avif' | 'image/webp' | 'image/jpeg',
  quality: number,
): Promise<Blob> {
  const imageData = canvasToImageData(canvas)
  const q = Math.round(quality01(quality) * 100)

  if (format === 'image/avif') {
    const { encode } = await import('@jsquash/avif')
    const buf = await encode(imageData, { quality: q })
    return new Blob([buf], { type: 'image/avif' })
  }
  if (format === 'image/webp') {
    const { encode } = await import('@jsquash/webp')
    const buf = await encode(imageData, { quality: q })
    return new Blob([buf], { type: 'image/webp' })
  }
  const { encode } = await import('@jsquash/jpeg')
  const buf = await encode(imageData, { quality: q })
  return new Blob([buf], { type: 'image/jpeg' })
}

async function tryCanvasEncode(
  canvas: HTMLCanvasElement,
  format: OutputFormat,
  quality: number,
): Promise<Blob | null> {
  try {
    if (format === 'image/png') {
      return await canvasToBlob(canvas, 'image/png')
    }
    if (format === 'image/jpeg') {
      return await canvasToBlob(canvas, 'image/jpeg', quality01(quality))
    }
    if (format === 'image/webp') {
      const blob = await canvasToBlob(canvas, 'image/webp', quality01(quality))
      // some browsers return empty/image-png fallback
      if (blob.type === 'image/webp' || blob.size > 0) return blob
      return null
    }
    return null
  } catch {
    return null
  }
}

/**
 * Encode canvas to target format.
 * Prefer native canvas for PNG/JPEG/WebP; fall back to jsquash WASM for AVIF and failures.
 */
export async function encodeCanvas(
  canvas: HTMLCanvasElement,
  options: EncodeOptions,
): Promise<Blob> {
  const { format, quality, fillColor } = options
  let work = canvas

  // Flatten alpha for formats that don't support it
  if (!formatSupportsAlpha(format)) {
    work = fillCanvasBackground(canvas, fillColor ?? '#ffffff')
  }

  if (format === 'image/bmp') {
    return encodeBmp(canvasToImageData(work))
  }

  if (format === 'image/gif') {
    return encodeGif(canvasToImageData(work))
  }

  if (format === 'image/x-icon') {
    return encodeIco(work, work.width, work.height)
  }

  if (format === 'image/avif') {
    return encodeWithJsquash(work, 'image/avif', quality)
  }

  const native = await tryCanvasEncode(work, format, quality)
  if (native) return native

  if (format === 'image/webp') {
    return encodeWithJsquash(work, 'image/webp', quality)
  }
  if (format === 'image/jpeg') {
    return encodeWithJsquash(work, 'image/jpeg', quality)
  }

  // PNG fallback
  return canvasToBlob(work, 'image/png')
}

export async function estimateEncodedSize(
  canvas: HTMLCanvasElement,
  options: EncodeOptions,
): Promise<number> {
  const blob = await encodeCanvas(canvas, options)
  return blob.size
}
