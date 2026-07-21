import { applyRecipeToColor, sampleLut3D } from './color'
import type { Lut3D, LutRecipe } from './types'

/** Distinct probe colors spanning shadows / midtones / highlights / hues */
const SWATCH_PROBES: ReadonlyArray<readonly [number, number, number]> = [
  [0.12, 0.12, 0.14],
  [0.35, 0.28, 0.22],
  [0.55, 0.55, 0.55],
  [0.72, 0.62, 0.48],
  [0.88, 0.88, 0.9],
  [0.25, 0.4, 0.55],
  [0.55, 0.22, 0.2],
]

const recipeSwatchCache = new Map<string, string[]>()

function toCssRgb(r: number, g: number, b: number): string {
  const rr = Math.max(0, Math.min(255, Math.round(r * 255)))
  const gg = Math.max(0, Math.min(255, Math.round(g * 255)))
  const bb = Math.max(0, Math.min(255, Math.round(b * 255)))
  return `rgb(${rr}, ${gg}, ${bb})`
}

/** Solid color chips for a recipe — clearer than multi-stop gradients. */
export function recipeToSwatchColors(recipe: LutRecipe): string[] {
  const hit = recipeSwatchCache.get(recipe.id)
  if (hit) return hit
  const colors = SWATCH_PROBES.map(([r, g, b]) => {
    const [or, og, ob] = applyRecipeToColor(r, g, b, recipe)
    return toCssRgb(or, og, ob)
  })
  recipeSwatchCache.set(recipe.id, colors)
  return colors
}

export function lutToSwatchColors(lut: Lut3D): string[] {
  return SWATCH_PROBES.map(([r, g, b]) => {
    const [or, og, ob] = sampleLut3D(lut.data, lut.size, r, g, b)
    return toCssRgb(or, og, ob)
  })
}

/** @deprecated Prefer recipeToSwatchColors for UI chips */
export function recipeToGradient(recipe: LutRecipe): string {
  const colors = recipeToSwatchColors(recipe)
  const stops = colors.map((c, i) => {
    const pct = (i / Math.max(1, colors.length - 1)) * 100
    return `${c} ${pct.toFixed(0)}%`
  })
  return `linear-gradient(90deg, ${stops.join(', ')})`
}

/** @deprecated Prefer lutToSwatchColors for UI chips */
export function lutToGradient(lut: Lut3D): string {
  const colors = lutToSwatchColors(lut)
  const stops = colors.map((c, i) => {
    const pct = (i / Math.max(1, colors.length - 1)) * 100
    return `${c} ${pct.toFixed(0)}%`
  })
  return `linear-gradient(90deg, ${stops.join(', ')})`
}

export const ORIGINAL_SWATCH_COLORS = [
  'rgb(40, 40, 44)',
  'rgb(90, 90, 96)',
  'rgb(140, 140, 148)',
  'rgb(190, 190, 196)',
  'rgb(230, 230, 234)',
  'rgb(70, 100, 140)',
  'rgb(160, 90, 80)',
]
