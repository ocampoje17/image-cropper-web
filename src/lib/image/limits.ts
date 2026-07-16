/** Soft warning threshold (~12 megapixels). */
export const SOFT_MAX_MEGAPIXELS = 12
export const SOFT_MAX_PIXELS = SOFT_MAX_MEGAPIXELS * 1_000_000

/** Hard guard to avoid runaway memory on export. */
export const HARD_MAX_DIMENSION = 16_000

export function megapixels(width: number, height: number): number {
  return (width * height) / 1_000_000
}

export function exceedsSoftLimit(width: number, height: number): boolean {
  return width * height > SOFT_MAX_PIXELS
}
