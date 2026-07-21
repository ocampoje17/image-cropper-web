import type { LutCategoryId, LutRecipe } from '../types'
import { generateAllRecipes } from './generate'

let cached: LutRecipe[] | null = null
let byId: Map<string, LutRecipe> | null = null

export function getAllRecipes(): LutRecipe[] {
  if (!cached) {
    cached = generateAllRecipes()
    byId = new Map(cached.map((r) => [r.id, r]))
  }
  return cached
}

export function getRecipeById(id: string): LutRecipe | undefined {
  getAllRecipes()
  return byId!.get(id)
}

export function getRecipesByCategory(category: LutCategoryId): LutRecipe[] {
  return getAllRecipes().filter((r) => r.category === category)
}

export function getFeaturedRecipes(): LutRecipe[] {
  return getAllRecipes().filter((r) => r.featured)
}

export function searchRecipes(query: string): LutRecipe[] {
  const q = query.trim().toLowerCase()
  if (!q) return getAllRecipes()
  return getAllRecipes().filter(
    (r) =>
      r.name.toLowerCase().includes(q) ||
      r.id.toLowerCase().includes(q) ||
      r.category.includes(q),
  )
}
