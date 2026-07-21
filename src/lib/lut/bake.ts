import { applyLutToColor, applyRecipeToColor } from './color'
import type { Lut3D, LutRecipe, LutSource } from './types'

export const DEFAULT_LUT_SIZE = 33
export const THUMB_LUT_SIZE = 17

/** Bake a color transform function into a 3D LUT grid. */
export function bakeLutFromFn(
  size: number,
  fn: (r: number, g: number, b: number) => [number, number, number],
  meta: {
    id: string
    name: string
    category: Lut3D['category']
    source: LutSource
  },
): Lut3D {
  const n = Math.max(2, Math.round(size))
  const data = new Float32Array(n * n * n * 3)
  let i = 0
  for (let zi = 0; zi < n; zi++) {
    const b = zi / (n - 1)
    for (let yi = 0; yi < n; yi++) {
      const g = yi / (n - 1)
      for (let xi = 0; xi < n; xi++) {
        const r = xi / (n - 1)
        const [or, og, ob] = fn(r, g, b)
        data[i++] = or
        data[i++] = og
        data[i++] = ob
      }
    }
  }
  return {
    id: meta.id,
    name: meta.name,
    category: meta.category,
    size: n,
    data,
    source: meta.source,
  }
}

export function bakeRecipe(
  recipe: LutRecipe,
  size: number = DEFAULT_LUT_SIZE,
): Lut3D {
  return bakeLutFromFn(
    size,
    (r, g, b) => applyRecipeToColor(r, g, b, recipe),
    {
      id: recipe.id,
      name: recipe.name,
      category: recipe.category,
      source: 'preset',
    },
  )
}

/** Identity LUT (no grading). */
export function bakeIdentity(
  size: number = DEFAULT_LUT_SIZE,
  id = 'identity',
  name = 'Original',
): Lut3D {
  return bakeLutFromFn(size, (r, g, b) => [r, g, b], {
    id,
    name,
    category: 'neutral',
    source: 'preset',
  })
}

/** Merge multiple LUTs (each with amount) into one 3D LUT — for export. */
export function bakeMergedLuts(
  layers: Array<{ lut: Lut3D; amount: number }>,
  size: number = DEFAULT_LUT_SIZE,
  meta?: Partial<Pick<Lut3D, 'id' | 'name'>>,
): Lut3D {
  return bakeLutFromFn(
    size,
    (r, g, b) => {
      let rr = r
      let gg = g
      let bb = b
      for (const layer of layers) {
        if (layer.amount <= 0) continue
        ;[rr, gg, bb] = applyLutToColor(layer.lut, rr, gg, bb, layer.amount)
      }
      return [rr, gg, bb]
    },
    {
      id: meta?.id ?? `merged-${crypto.randomUUID().slice(0, 8)}`,
      name: meta?.name ?? 'Merged LUT',
      category: 'custom',
      source: 'merged',
    },
  )
}
