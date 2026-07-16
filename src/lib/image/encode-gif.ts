import { GIFEncoder, quantize, applyPalette } from 'gifenc'

export function encodeGif(imageData: ImageData): Blob {
  const { data, width, height } = imageData
  // gifenc expects Uint8Array/ClampedArray of RGBA
  const rgba = data instanceof Uint8ClampedArray ? data : new Uint8ClampedArray(data)
  const palette = quantize(rgba, 256, { format: 'rgb565' })
  const index = applyPalette(rgba, palette)
  const gif = GIFEncoder()
  gif.writeFrame(index, width, height, { palette })
  gif.finish()
  const bytes = gif.bytes()
  // Copy into a fresh ArrayBuffer-backed view so Blob gets ArrayBuffer, not SharedArrayBuffer
  const copy = new Uint8Array(bytes.byteLength)
  copy.set(bytes)
  return new Blob([copy.buffer], { type: 'image/gif' })
}
