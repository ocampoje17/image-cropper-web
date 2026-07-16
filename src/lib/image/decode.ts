import type { DecodedImage, ImageMeta } from './types'
import { exceedsSoftLimit } from './limits'

export async function decodeImage(file: File): Promise<DecodedImage> {
  if (!file.type.startsWith('image/') && !isLikelyImageName(file.name)) {
    throw new Error('NOT_AN_IMAGE')
  }

  const objectUrl = URL.createObjectURL(file)
  try {
    const bitmap = await createImageBitmap(file)
    const meta: ImageMeta = {
      id: crypto.randomUUID(),
      name: file.name || 'image',
      type: file.type || guessMime(file.name),
      byteLength: file.size,
      width: bitmap.width,
      height: bitmap.height,
    }
    return { meta, bitmap, objectUrl }
  } catch (err) {
    URL.revokeObjectURL(objectUrl)
    throw err
  }
}

export function releaseDecoded(image: DecodedImage | null | undefined) {
  if (!image) return
  try {
    image.bitmap.close()
  } catch {
    /* already closed */
  }
  URL.revokeObjectURL(image.objectUrl)
}

export function softLimitWarning(width: number, height: number): boolean {
  return exceedsSoftLimit(width, height)
}

function isLikelyImageName(name: string) {
  return /\.(jpe?g|png|webp|gif|bmp|avif|ico)$/i.test(name)
}

function guessMime(name: string): string {
  const lower = name.toLowerCase()
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg'
  if (lower.endsWith('.png')) return 'image/png'
  if (lower.endsWith('.webp')) return 'image/webp'
  if (lower.endsWith('.gif')) return 'image/gif'
  if (lower.endsWith('.bmp')) return 'image/bmp'
  if (lower.endsWith('.avif')) return 'image/avif'
  if (lower.endsWith('.ico')) return 'image/x-icon'
  return 'application/octet-stream'
}
