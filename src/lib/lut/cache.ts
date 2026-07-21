import { bakeIdentity, bakeRecipe, DEFAULT_LUT_SIZE } from './bake'
import { getRecipeById } from './recipes'
import type { Lut3D } from './types'

const presetCache = new Map<string, Lut3D>()
const customCache = new Map<string, Lut3D>()
const MAX_PRESET_CACHE = 48

function touchPreset(key: string, lut: Lut3D) {
  if (presetCache.has(key)) presetCache.delete(key)
  presetCache.set(key, lut)
  while (presetCache.size > MAX_PRESET_CACHE) {
    const first = presetCache.keys().next().value
    if (first === undefined) break
    presetCache.delete(first)
  }
}

export function resolvePresetLut(
  id: string,
  size: number = DEFAULT_LUT_SIZE,
): Lut3D | null {
  const key = `${id}@${size}`
  const hit = presetCache.get(key)
  if (hit) {
    touchPreset(key, hit)
    return hit
  }
  if (id === 'identity' || id === 'none') {
    const lut = bakeIdentity(size, 'identity', 'Original')
    touchPreset(key, lut)
    return lut
  }
  const recipe = getRecipeById(id)
  if (!recipe) return null
  if (recipe.id === 'identity') {
    const lut = bakeIdentity(size, 'identity', recipe.name)
    touchPreset(key, lut)
    return lut
  }
  const lut = bakeRecipe(recipe, size)
  touchPreset(key, lut)
  return lut
}

export function setCustomLut(lut: Lut3D) {
  customCache.set(lut.id, lut)
}

export function getCustomLut(id: string): Lut3D | null {
  return customCache.get(id) ?? null
}

export function removeCustomLut(id: string) {
  customCache.delete(id)
}

export function resolveLut(
  id: string,
  size: number = DEFAULT_LUT_SIZE,
): Lut3D | null {
  return getCustomLut(id) ?? resolvePresetLut(id, size)
}

export function clearLutCaches() {
  presetCache.clear()
  customCache.clear()
}
