import {
  DEFAULT_LUT_PREFS,
  type LutListEntry,
  type LutPrefs,
} from '../types'
import { LUT_FAVORITES_KEY, LUT_PREFS_KEY, LUT_RECENT_KEY } from './keys'

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return fallback
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

function writeJson(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // quota / private mode — ignore
  }
}

export function loadPrefs(): LutPrefs {
  const p = readJson<Partial<LutPrefs>>(LUT_PREFS_KEY, {})
  return { ...DEFAULT_LUT_PREFS, ...p }
}

export function savePrefs(prefs: Partial<LutPrefs>) {
  writeJson(LUT_PREFS_KEY, { ...loadPrefs(), ...prefs })
}

export function loadRecent(): LutListEntry[] {
  return readJson<LutListEntry[]>(LUT_RECENT_KEY, [])
}

export function loadFavorites(): LutListEntry[] {
  return readJson<LutListEntry[]>(LUT_FAVORITES_KEY, [])
}

export function pushRecent(entry: LutListEntry, cap = loadPrefs().recentCap) {
  const list = loadRecent().filter((e) => e.id !== entry.id)
  list.unshift({ ...entry, lastUsedAt: Date.now() })
  writeJson(LUT_RECENT_KEY, list.slice(0, cap))
  return list.slice(0, cap)
}

export function toggleFavorite(entry: LutListEntry, cap = loadPrefs().favoritesCap): {
  favorites: LutListEntry[]
  isFavorite: boolean
} {
  const list = loadFavorites()
  const idx = list.findIndex((e) => e.id === entry.id)
  if (idx >= 0) {
    list.splice(idx, 1)
    writeJson(LUT_FAVORITES_KEY, list)
    return { favorites: list, isFavorite: false }
  }
  list.unshift({ ...entry, favoriteAt: Date.now() })
  const next = list.slice(0, cap)
  writeJson(LUT_FAVORITES_KEY, next)
  return { favorites: next, isFavorite: true }
}

export function isFavorite(id: string): boolean {
  return loadFavorites().some((e) => e.id === id)
}

export function removeFavorite(id: string) {
  const list = loadFavorites().filter((e) => e.id !== id)
  writeJson(LUT_FAVORITES_KEY, list)
  return list
}

export function removeRecent(id: string) {
  const list = loadRecent().filter((e) => e.id !== id)
  writeJson(LUT_RECENT_KEY, list)
  return list
}
