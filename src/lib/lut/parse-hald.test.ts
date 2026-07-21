import { describe, expect, it } from 'vitest'
import {
  detectHaldLevel,
  extractHaldFromImageData,
  haldCubeSize,
  haldImageSize,
} from './parse-hald'
import { sampleLut3D } from './color'

describe('parse-hald', () => {
  it('detects level from image size level³', () => {
    expect(detectHaldLevel(8, 8)).toBe(2) // 2³
    expect(detectHaldLevel(27, 27)).toBe(3)
    expect(detectHaldLevel(64, 64)).toBe(4)
    expect(detectHaldLevel(512, 512)).toBe(8)
    expect(detectHaldLevel(100, 100)).toBeNull()
    expect(detectHaldLevel(512, 256)).toBeNull()
  })

  it('extracts identity-like Hald for level 2', () => {
    const level = 2
    const size = haldCubeSize(level)
    const dim = haldImageSize(level)
    expect(size).toBe(4)
    expect(dim).toBe(8)
    const data = new Uint8ClampedArray(dim * dim * 4)
    for (let bi = 0; bi < size; bi++) {
      for (let gi = 0; gi < size; gi++) {
        for (let ri = 0; ri < size; ri++) {
          const x = (bi % level) * size + ri
          const y = Math.floor(bi / level) * size + gi
          const p = (y * dim + x) * 4
          data[p] = Math.round((ri / (size - 1)) * 255)
          data[p + 1] = Math.round((gi / (size - 1)) * 255)
          data[p + 2] = Math.round((bi / (size - 1)) * 255)
          data[p + 3] = 255
        }
      }
    }
    const imageData = {
      width: dim,
      height: dim,
      data,
    } as ImageData
    const lut = extractHaldFromImageData(imageData, { level })
    expect(lut.size).toBe(size)
    const [r, g, b] = sampleLut3D(lut.data, lut.size, 1, 0.5, 0)
    expect(r).toBeCloseTo(1, 1)
    expect(g).toBeCloseTo(0.5, 1)
    expect(b).toBeCloseTo(0, 1)
  })
})
