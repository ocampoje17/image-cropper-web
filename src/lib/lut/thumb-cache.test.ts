import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  fitMaxEdge,
  lutThumbCache,
  thumbCacheKey,
  THUMB_CACHE_CAP,
} from './thumb-cache'

describe('fitMaxEdge', () => {
  it('keeps small images', () => {
    expect(fitMaxEdge(40, 30, 64)).toEqual({ width: 40, height: 30 })
  })

  it('scales landscape to max edge', () => {
    expect(fitMaxEdge(1920, 1080, 128)).toEqual({ width: 128, height: 72 })
  })

  it('scales portrait to max edge', () => {
    expect(fitMaxEdge(1080, 1920, 128)).toEqual({ width: 72, height: 128 })
  })
})

describe('thumbCacheKey', () => {
  it('includes image, lut, size, amount', () => {
    expect(thumbCacheKey('img1', 'cine-a', 128, 'a1')).toBe(
      'img1|cine-a|128|a1',
    )
  })
})

describe('lutThumbCache LRU', () => {
  afterEach(() => {
    lutThumbCache.clearAll()
    vi.restoreAllMocks()
  })

  it('returns stored url and touches LRU', () => {
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
    lutThumbCache.set('k1', 'blob:a', 'img')
    expect(lutThumbCache.get('k1')).toBe('blob:a')
  })

  it('evicts oldest when over cap', () => {
    const revoke = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
    for (let i = 0; i < THUMB_CACHE_CAP + 1; i++) {
      lutThumbCache.set(`k${i}`, `blob:${i}`, 'img')
    }
    expect(lutThumbCache.size).toBe(THUMB_CACHE_CAP)
    expect(lutThumbCache.get('k0')).toBeUndefined()
    expect(revoke).toHaveBeenCalled()
  })

  it('clearImage only drops matching imageId', () => {
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
    lutThumbCache.set('a', 'blob:a', 'img1')
    lutThumbCache.set('b', 'blob:b', 'img2')
    lutThumbCache.clearImage('img1')
    expect(lutThumbCache.get('a')).toBeUndefined()
    expect(lutThumbCache.get('b')).toBe('blob:b')
  })
})
