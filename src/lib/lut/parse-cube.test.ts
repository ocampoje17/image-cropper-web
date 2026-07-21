import { describe, expect, it } from 'vitest'
import { parseCubeText } from './parse-cube'
import { sampleLut3D } from './color'

describe('parseCubeText', () => {
  it('parses a minimal 2³ cube', () => {
    const text = `
TITLE "Test"
LUT_3D_SIZE 2
DOMAIN_MIN 0.0 0.0 0.0
DOMAIN_MAX 1.0 1.0 1.0

0 0 0
1 0 0
0 1 0
1 1 0
0 0 1
1 0 1
0 1 1
1 1 1
`
    const lut = parseCubeText(text)
    expect(lut.size).toBe(2)
    expect(lut.data.length).toBe(2 * 2 * 2 * 3)
    expect(lut.name).toBe('Test')
    const [r, g, b] = sampleLut3D(lut.data, lut.size, 1, 0, 0)
    expect(r).toBeCloseTo(1, 5)
    expect(g).toBeCloseTo(0, 5)
    expect(b).toBeCloseTo(0, 5)
  })

  it('rejects 1D cubes', () => {
    expect(() => parseCubeText('LUT_1D_SIZE 16\n0 0 0\n')).toThrow(/1D/)
  })
})
