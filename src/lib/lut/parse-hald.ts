import { clamp01 } from './color'
import type { Lut3D } from './types'

export class HaldParseError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'HaldParseError'
  }
}

/**
 * Hald CLUT level n:
 * - square image of size n³ × n³ (e.g. level 8 → 512×512)
 * - encodes a 3D cube of size n² (e.g. 64³)
 *
 * Pixel for cube indices (red, green, blue) in 0..cubeSize-1:
 *   x = (blue % n) * cubeSize + red
 *   y = floor(blue / n) * cubeSize + green
 */
export function detectHaldLevel(width: number, height: number): number | null {
  if (width !== height || width < 8) return null
  const level = Math.round(Math.cbrt(width))
  if (level < 2 || level > 16) return null
  if (level * level * level === width) return level
  return null
}

export function haldCubeSize(level: number): number {
  return level * level
}

export function haldImageSize(level: number): number {
  return level * level * level
}

/**
 * Extract 3D LUT from a Hald CLUT ImageData (RGBA).
 */
export function extractHaldFromImageData(
  imageData: Pick<ImageData, 'width' | 'height' | 'data'>,
  opts?: { id?: string; name?: string; level?: number },
): Lut3D {
  const { width, height, data: px } = imageData
  const level = opts?.level ?? detectHaldLevel(width, height)
  if (!level) {
    throw new HaldParseError(
      `Image ${width}×${height} is not a square Hald CLUT (expected size level³×level³)`,
    )
  }
  const expected = haldImageSize(level)
  if (width !== expected || height !== expected) {
    throw new HaldParseError(
      `Hald level ${level} expects ${expected}×${expected}, got ${width}×${height}`,
    )
  }

  const size = haldCubeSize(level)
  const out = new Float32Array(size * size * size * 3)

  let oi = 0
  for (let bi = 0; bi < size; bi++) {
    for (let gi = 0; gi < size; gi++) {
      for (let ri = 0; ri < size; ri++) {
        const x = (bi % level) * size + ri
        const y = Math.floor(bi / level) * size + gi
        if (x >= width || y >= height) {
          throw new HaldParseError('Hald coordinates out of bounds')
        }
        const p = (y * width + x) * 4
        out[oi++] = clamp01(px[p]! / 255)
        out[oi++] = clamp01(px[p + 1]! / 255)
        out[oi++] = clamp01(px[p + 2]! / 255)
      }
    }
  }

  return {
    id: opts?.id ?? `hald-${crypto.randomUUID()}`,
    name: opts?.name ?? 'Hald CLUT',
    category: 'custom',
    size,
    data: out,
    source: 'hald',
  }
}

/** Downsample a large cube to target size (nearest). */
export function downsampleLut3D(lut: Lut3D, targetSize: number): Lut3D {
  if (lut.size === targetSize) return lut
  const src = lut.size
  const n = targetSize
  const data = new Float32Array(n * n * n * 3)
  let i = 0
  for (let zi = 0; zi < n; zi++) {
    for (let yi = 0; yi < n; yi++) {
      for (let xi = 0; xi < n; xi++) {
        const r = xi / (n - 1)
        const g = yi / (n - 1)
        const b = zi / (n - 1)
        const sx = Math.round(r * (src - 1))
        const sy = Math.round(g * (src - 1))
        const sz = Math.round(b * (src - 1))
        const si = ((sz * src + sy) * src + sx) * 3
        data[i++] = lut.data[si]!
        data[i++] = lut.data[si + 1]!
        data[i++] = lut.data[si + 2]!
      }
    }
  }
  return { ...lut, size: n, data }
}

export async function parseHaldFromBitmap(
  bitmap: ImageBitmap,
  opts?: { id?: string; name?: string },
): Promise<Lut3D> {
  const canvas = document.createElement('canvas')
  canvas.width = bitmap.width
  canvas.height = bitmap.height
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) throw new HaldParseError('Canvas 2D unavailable')
  ctx.drawImage(bitmap, 0, 0)
  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height)
  let lut = extractHaldFromImageData(imageData, opts)
  if (lut.size > 48) {
    lut = downsampleLut3D(lut, 33)
  }
  return lut
}

export async function parseHaldFile(file: File): Promise<Lut3D> {
  const bitmap = await createImageBitmap(file)
  try {
    const name = file.name.replace(/\.[^.]+$/, '') || 'Hald CLUT'
    return await parseHaldFromBitmap(bitmap, { name })
  } finally {
    bitmap.close()
  }
}
