/** LRU cache of blob: URLs for graded LUT list thumbnails. */

/** Bake at 2× display for sharper list thumbs (CSS ~64px). */
export const THUMB_MAX_EDGE = 128
export const THUMB_DISPLAY_PX = 64
export const THUMB_CACHE_CAP = 96
export const THUMB_AMOUNT_KEY = 'a1'

export function thumbCacheKey(
  imageId: string,
  lutId: string,
  size: number = THUMB_MAX_EDGE,
  amountKey: string = THUMB_AMOUNT_KEY,
): string {
  return `${imageId}|${lutId}|${size}|${amountKey}`
}

type Entry = {
  url: string
  imageId: string
}

class LutThumbCache {
  private map = new Map<string, Entry>()
  private max: number

  constructor(max = THUMB_CACHE_CAP) {
    this.max = max
  }

  get(key: string): string | undefined {
    const hit = this.map.get(key)
    if (!hit) return undefined
    // touch LRU
    this.map.delete(key)
    this.map.set(key, hit)
    return hit.url
  }

  has(key: string): boolean {
    return this.map.has(key)
  }

  set(key: string, url: string, imageId: string) {
    const prev = this.map.get(key)
    if (prev) {
      if (prev.url !== url) URL.revokeObjectURL(prev.url)
      this.map.delete(key)
    }
    this.map.set(key, { url, imageId })
    while (this.map.size > this.max) {
      const first = this.map.keys().next().value
      if (first === undefined) break
      const e = this.map.get(first)
      this.map.delete(first)
      if (e) URL.revokeObjectURL(e.url)
    }
  }

  /** Drop all entries for an image (new working file / apply). */
  clearImage(imageId: string) {
    for (const [key, e] of [...this.map.entries()]) {
      if (e.imageId === imageId) {
        URL.revokeObjectURL(e.url)
        this.map.delete(key)
      }
    }
  }

  clearAll() {
    for (const e of this.map.values()) {
      URL.revokeObjectURL(e.url)
    }
    this.map.clear()
  }

  get size() {
    return this.map.size
  }
}

export const lutThumbCache = new LutThumbCache()

/** Pure helper: fit dimensions into maxEdge (tests without canvas). */
export function fitMaxEdge(
  width: number,
  height: number,
  maxEdge: number,
): { width: number; height: number } {
  const w = Math.max(1, Math.round(width))
  const h = Math.max(1, Math.round(height))
  const edge = Math.max(1, Math.round(maxEdge))
  const scale = Math.min(1, edge / Math.max(w, h))
  return {
    width: Math.max(1, Math.round(w * scale)),
    height: Math.max(1, Math.round(h * scale)),
  }
}
