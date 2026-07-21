import { describe, expect, it } from 'vitest'
import { bakeIdentity, bakeMergedLuts, bakeRecipe } from './bake'
import { applyLutToColor, sampleLut3D } from './color'
import { getAllRecipes } from './recipes'
import { lutToCubeText } from './export-cube'
import { parseCubeText } from './parse-cube'

describe('bake', () => {
  it('identity LUT is approximately passthrough', () => {
    const lut = bakeIdentity(9)
    for (const t of [0, 0.25, 0.5, 0.75, 1]) {
      const [r, g, b] = sampleLut3D(lut.data, lut.size, t, t, t)
      expect(r).toBeCloseTo(t, 2)
      expect(g).toBeCloseTo(t, 2)
      expect(b).toBeCloseTo(t, 2)
    }
  })

  it('amount 0 leaves color unchanged', () => {
    const recipe = getAllRecipes().find((r) => r.id.includes('cine-teal'))!
    const lut = bakeRecipe(recipe, 9)
    const [r, g, b] = applyLutToColor(lut, 0.4, 0.5, 0.6, 0)
    expect(r).toBeCloseTo(0.4, 5)
    expect(g).toBeCloseTo(0.5, 5)
    expect(b).toBeCloseTo(0.6, 5)
  })

  it('generates at least 180 recipes', () => {
    expect(getAllRecipes().length).toBeGreaterThanOrEqual(180)
  })

  it('export cube round-trips size', () => {
    const lut = bakeIdentity(5, 'id', 'Round')
    const text = lutToCubeText(lut)
    const parsed = parseCubeText(text)
    expect(parsed.size).toBe(5)
    expect(parsed.data.length).toBe(lut.data.length)
  })

  it('merged LUTs stack in bake space', () => {
    const a = bakeRecipe(
      {
        id: 't-a',
        name: 'A',
        category: 'neutral',
        brightness: 0.1,
      },
      5,
    )
    const b = bakeRecipe(
      {
        id: 't-b',
        name: 'B',
        category: 'neutral',
        contrast: 0.2,
      },
      5,
    )
    const merged = bakeMergedLuts(
      [
        { lut: a, amount: 1 },
        { lut: b, amount: 1 },
      ],
      5,
    )
    expect(merged.size).toBe(5)
    const [r] = sampleLut3D(merged.data, merged.size, 0.5, 0.5, 0.5)
    expect(r).not.toBeCloseTo(0.5, 2)
  })
})
