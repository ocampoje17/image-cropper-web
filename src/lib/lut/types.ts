export type LutSource = 'preset' | 'hald' | 'cube' | 'match' | 'merged'

export type LutCategoryId =
  | 'featured'
  | 'neutral'
  | 'cinematic'
  | 'film'
  | 'vintage'
  | 'warm'
  | 'cool'
  | 'portrait'
  | 'landscape'
  | 'moody'
  | 'vibrant'
  | 'bw'
  | 'fade'
  | 'night'
  | 'instant'
  | 'food'
  | 'custom'

export const LUT_CATEGORY_ORDER: LutCategoryId[] = [
  'featured',
  'neutral',
  'cinematic',
  'film',
  'vintage',
  'warm',
  'cool',
  'portrait',
  'landscape',
  'moody',
  'vibrant',
  'bw',
  'fade',
  'night',
  'instant',
  'food',
  'custom',
]

/** Baked 3D LUT, RGB interleaved float 0..1, length = size³ × 3 */
export interface Lut3D {
  id: string
  name: string
  category: LutCategoryId
  size: number
  data: Float32Array
  source: LutSource
}

export type CurveKind = 'linear' | 'soft' | 'hard' | 'film' | 's' | 'lift-shadows' | 'crush'

export interface LutRecipe {
  id: string
  /** i18n key under lut.presets.<id> or fallback to name */
  name: string
  category: LutCategoryId
  featured?: boolean
  contrast?: number
  saturation?: number
  temperature?: number
  tint?: number
  brightness?: number
  /** per-channel lift (shadows), gamma, gain (highlights) */
  lift?: [number, number, number]
  gamma?: [number, number, number]
  gain?: [number, number, number]
  splitShadow?: [number, number, number]
  splitHighlight?: [number, number, number]
  splitBalance?: number
  vibrance?: number
  curve?: CurveKind
  /** hue rotate degrees */
  hue?: number
  /** desaturate toward mono then recolor (0..1) for stylized B&W tints */
  monoMix?: number
  monoTint?: [number, number, number]
}

export interface LutLayer {
  id: string
  /** null = passthrough / none */
  lutId: string | null
  amount: number
  enabled: boolean
}

export interface LutFxSettings {
  grain: number
  grainSize: number
  halation: number
  halationRadius: number
  bloom: number
  bloomRadius: number
  bloomThreshold: number
}

export const DEFAULT_FX: LutFxSettings = {
  grain: 0,
  grainSize: 1,
  halation: 0,
  halationRadius: 8,
  bloom: 0,
  bloomRadius: 12,
  bloomThreshold: 0.65,
}

export interface LutListEntry {
  id: string
  name: string
  category: LutCategoryId
  source: LutSource
  lastUsedAt?: number
  favoriteAt?: number
}

export interface StoredCustomLut {
  id: string
  name: string
  category: LutCategoryId
  source: LutSource
  size: number
  /** RGB float interleaved */
  data: Float32Array
  createdAt: number
}

export interface LutPrefs {
  defaultAmount: number
  advancedLayers: boolean
  recentCap: number
  favoritesCap: number
  /** Last library filter: featured | all | category id | recent | favorites */
  lastCategory: string
}

export const DEFAULT_LUT_PREFS: LutPrefs = {
  defaultAmount: 1,
  advancedLayers: false,
  recentCap: 20,
  favoritesCap: 50,
  lastCategory: 'featured',
}

export type GpuBackendKind = 'webgpu' | 'webgl2' | 'cpu'

export interface GradeOptions {
  /** 0..1 per simple mode; ignored when layers provided with own amounts */
  amount: number
  layers?: LutLayer[]
  fx?: LutFxSettings
  /** Resolve lutId → Lut3D (preset cache / custom) */
  resolveLut: (id: string) => Lut3D | null
  seed?: number
}
