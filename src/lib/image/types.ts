export type OutputFormat =
  | 'image/jpeg'
  | 'image/png'
  | 'image/webp'
  | 'image/avif'
  | 'image/gif'
  | 'image/bmp'
  | 'image/x-icon'

export type FillMode = 'transparent' | 'solid'

export type ActiveTool = 'crop' | 'resize' | 'compress' | 'convert' | 'lut'

export interface ImageMeta {
  id: string
  name: string
  type: string
  byteLength: number
  width: number
  height: number
}

export interface DecodedImage {
  meta: ImageMeta
  bitmap: ImageBitmap
  objectUrl: string
}

export interface EncodeOptions {
  format: OutputFormat
  quality: number // 0–1
  fillColor?: string
}

export const FORMAT_EXTENSIONS: Record<OutputFormat, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/avif': 'avif',
  'image/gif': 'gif',
  'image/bmp': 'bmp',
  'image/x-icon': 'ico',
}

export const FORMAT_LABELS: Record<OutputFormat, string> = {
  'image/jpeg': 'JPEG',
  'image/png': 'PNG',
  'image/webp': 'WebP',
  'image/avif': 'AVIF',
  'image/gif': 'GIF',
  'image/bmp': 'BMP',
  'image/x-icon': 'ICO',
}

export const LOSSY_FORMATS: OutputFormat[] = [
  'image/jpeg',
  'image/webp',
  'image/avif',
]

export const ALPHA_FORMATS: OutputFormat[] = [
  'image/png',
  'image/webp',
  'image/avif',
  'image/gif',
]

export function formatSupportsAlpha(format: OutputFormat): boolean {
  return ALPHA_FORMATS.includes(format)
}

export function formatNeedsQuality(format: OutputFormat): boolean {
  return LOSSY_FORMATS.includes(format)
}

export function mimeToOutputFormat(mime: string): OutputFormat {
  const m = mime.toLowerCase()
  if (m === 'image/jpg' || m === 'image/jpeg') return 'image/jpeg'
  if (m === 'image/png') return 'image/png'
  if (m === 'image/webp') return 'image/webp'
  if (m === 'image/avif') return 'image/avif'
  if (m === 'image/gif') return 'image/gif'
  if (m === 'image/bmp' || m === 'image/x-ms-bmp') return 'image/bmp'
  if (m === 'image/x-icon' || m === 'image/vnd.microsoft.icon') return 'image/x-icon'
  return 'image/png'
}
