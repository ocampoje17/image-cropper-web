import { clamp } from '@/lib/utils'
import type { CurveKind, LutRecipe } from './types'

export function clamp01(v: number): number {
  return clamp(v, 0, 1)
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0 || 1e-6))
  return t * t * (3 - 2 * t)
}

/** sRGB channel → linear */
export function srgbToLinear(c: number): number {
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
}

export function linearToSrgb(c: number): number {
  const v = clamp01(c)
  return v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055
}

const LUMA = [0.2126, 0.7152, 0.0722] as const

export function luminance(r: number, g: number, b: number): number {
  return LUMA[0] * r + LUMA[1] * g + LUMA[2] * b
}

function applyCurve(x: number, kind: CurveKind = 'linear'): number {
  const t = clamp01(x)
  switch (kind) {
    case 'soft':
      return smoothstep(0, 1, t * 0.85 + 0.075)
    case 'hard':
      return clamp01((t - 0.5) * 1.35 + 0.5)
    case 'film': {
      // gentle S + slight shoulder
      const s = t * t * (3 - 2 * t)
      return lerp(t, s, 0.55) * 0.96 + 0.02
    }
    case 's': {
      const s = t * t * (3 - 2 * t)
      return lerp(t, s, 0.85)
    }
    case 'lift-shadows':
      return Math.pow(t, 0.85) * 0.97 + 0.02
    case 'crush':
      return clamp01((t - 0.04) / 0.92)
    default:
      return t
  }
}

/** Temperature: +warm (more R, less B), Tint: +magenta (more R+B, less G) */
function applyWhiteBalance(
  r: number,
  g: number,
  b: number,
  temperature: number,
  tint: number,
): [number, number, number] {
  const t = temperature / 100
  const m = tint / 100
  let rr = r * (1 + t * 0.18) + m * 0.04
  let gg = g * (1 - Math.abs(t) * 0.04) - m * 0.08
  let bb = b * (1 - t * 0.18) + m * 0.04
  return [rr, gg, bb]
}

function applySaturation(
  r: number,
  g: number,
  b: number,
  sat: number,
  vibrance: number,
): [number, number, number] {
  const y = luminance(r, g, b)
  const s = 1 + sat
  let rr = y + (r - y) * s
  let gg = y + (g - y) * s
  let bb = y + (b - y) * s
  if (vibrance !== 0) {
    const maxc = Math.max(rr, gg, bb)
    const minc = Math.min(rr, gg, bb)
    const chroma = maxc - minc
    // boost low-chroma more
    const v = vibrance * (1 - clamp01(chroma * 1.5))
    const vs = 1 + v
    rr = y + (rr - y) * vs
    gg = y + (gg - y) * vs
    bb = y + (bb - y) * vs
  }
  return [rr, gg, bb]
}

function applyContrastBrightness(
  r: number,
  g: number,
  b: number,
  contrast: number,
  brightness: number,
): [number, number, number] {
  const c = 1 + contrast
  const off = brightness
  return [
    (r - 0.5) * c + 0.5 + off,
    (g - 0.5) * c + 0.5 + off,
    (b - 0.5) * c + 0.5 + off,
  ]
}

function applyLiftGammaGain(
  r: number,
  g: number,
  b: number,
  lift: [number, number, number] | undefined,
  gamma: [number, number, number] | undefined,
  gain: [number, number, number] | undefined,
): [number, number, number] {
  const L = lift ?? [0, 0, 0]
  const G = gamma ?? [1, 1, 1]
  const A = gain ?? [1, 1, 1]
  const gr = (x: number, i: number) => {
    const lifted = x + L[i]! * (1 - x)
    const g = Math.max(0.05, G[i]!)
    const gained = Math.pow(clamp01(lifted), 1 / g) * A[i]!
    return gained
  }
  return [gr(r, 0), gr(g, 1), gr(b, 2)]
}

function applySplitTone(
  r: number,
  g: number,
  b: number,
  shadow: [number, number, number] | undefined,
  highlight: [number, number, number] | undefined,
  balance: number,
): [number, number, number] {
  if (!shadow && !highlight) return [r, g, b]
  const y = luminance(r, g, b)
  const bal = clamp(balance, -1, 1)
  const shadowW = clamp01(1 - y * (1.2 - bal * 0.3))
  const highW = clamp01(y * (1.2 + bal * 0.3))
  const s = shadow ?? [0, 0, 0]
  const h = highlight ?? [0, 0, 0]
  return [
    r + s[0]! * shadowW + h[0]! * highW,
    g + s[1]! * shadowW + h[1]! * highW,
    b + s[2]! * shadowW + h[2]! * highW,
  ]
}

function hueRotate(r: number, g: number, b: number, degrees: number): [number, number, number] {
  if (!degrees) return [r, g, b]
  const rad = (degrees * Math.PI) / 180
  const cos = Math.cos(rad)
  const sin = Math.sin(rad)
  // approximate hue rotation matrix
  const rr =
    r * (0.213 + cos * 0.787 - sin * 0.213) +
    g * (0.715 - cos * 0.715 - sin * 0.715) +
    b * (0.072 - cos * 0.072 + sin * 0.928)
  const gg =
    r * (0.213 - cos * 0.213 + sin * 0.143) +
    g * (0.715 + cos * 0.285 + sin * 0.14) +
    b * (0.072 - cos * 0.072 - sin * 0.283)
  const bb =
    r * (0.213 - cos * 0.213 - sin * 0.787) +
    g * (0.715 - cos * 0.715 + sin * 0.715) +
    b * (0.072 + cos * 0.928 + sin * 0.072)
  return [rr, gg, bb]
}

/** Apply a recipe color transform to one sRGB sample (0..1). */
export function applyRecipeToColor(
  r: number,
  g: number,
  b: number,
  recipe: LutRecipe,
): [number, number, number] {
  let rr = r
  let gg = g
  let bb = b

  if (recipe.curve && recipe.curve !== 'linear') {
    rr = applyCurve(rr, recipe.curve)
    gg = applyCurve(gg, recipe.curve)
    bb = applyCurve(bb, recipe.curve)
  }

  ;[rr, gg, bb] = applyWhiteBalance(
    rr,
    gg,
    bb,
    recipe.temperature ?? 0,
    recipe.tint ?? 0,
  )
  ;[rr, gg, bb] = applyContrastBrightness(
    rr,
    gg,
    bb,
    recipe.contrast ?? 0,
    recipe.brightness ?? 0,
  )
  ;[rr, gg, bb] = applyLiftGammaGain(rr, gg, bb, recipe.lift, recipe.gamma, recipe.gain)
  ;[rr, gg, bb] = applySaturation(
    rr,
    gg,
    bb,
    recipe.saturation ?? 0,
    recipe.vibrance ?? 0,
  )
  ;[rr, gg, bb] = applySplitTone(
    rr,
    gg,
    bb,
    recipe.splitShadow,
    recipe.splitHighlight,
    recipe.splitBalance ?? 0,
  )

  if (recipe.hue) {
    ;[rr, gg, bb] = hueRotate(rr, gg, bb, recipe.hue)
  }

  if (recipe.monoMix && recipe.monoMix > 0) {
    const y = luminance(rr, gg, bb)
    const tint = recipe.monoTint ?? [1, 1, 1]
    const monoR = y * tint[0]!
    const monoG = y * tint[1]!
    const monoB = y * tint[2]!
    const m = clamp01(recipe.monoMix)
    rr = lerp(rr, monoR, m)
    gg = lerp(gg, monoG, m)
    bb = lerp(bb, monoB, m)
  }

  return [clamp01(rr), clamp01(gg), clamp01(bb)]
}

/** Trilinear sample of a 3D LUT (RGB interleaved float). */
export function sampleLut3D(
  data: Float32Array,
  size: number,
  r: number,
  g: number,
  b: number,
): [number, number, number] {
  const max = size - 1
  const x = clamp01(r) * max
  const y = clamp01(g) * max
  const z = clamp01(b) * max
  const x0 = Math.floor(x)
  const y0 = Math.floor(y)
  const z0 = Math.floor(z)
  const x1 = Math.min(x0 + 1, max)
  const y1 = Math.min(y0 + 1, max)
  const z1 = Math.min(z0 + 1, max)
  const fx = x - x0
  const fy = y - y0
  const fz = z - z0

  const idx = (xi: number, yi: number, zi: number) =>
    ((zi * size + yi) * size + xi) * 3

  const c000 = idx(x0, y0, z0)
  const c100 = idx(x1, y0, z0)
  const c010 = idx(x0, y1, z0)
  const c110 = idx(x1, y1, z0)
  const c001 = idx(x0, y0, z1)
  const c101 = idx(x1, y0, z1)
  const c011 = idx(x0, y1, z1)
  const c111 = idx(x1, y1, z1)

  const out: [number, number, number] = [0, 0, 0]
  for (let ch = 0; ch < 3; ch++) {
    const v000 = data[c000 + ch]!
    const v100 = data[c100 + ch]!
    const v010 = data[c010 + ch]!
    const v110 = data[c110 + ch]!
    const v001 = data[c001 + ch]!
    const v101 = data[c101 + ch]!
    const v011 = data[c011 + ch]!
    const v111 = data[c111 + ch]!
    const i00 = lerp(v000, v100, fx)
    const i10 = lerp(v010, v110, fx)
    const i01 = lerp(v001, v101, fx)
    const i11 = lerp(v011, v111, fx)
    const j0 = lerp(i00, i10, fy)
    const j1 = lerp(i01, i11, fy)
    out[ch] = lerp(j0, j1, fz)
  }
  return out
}

export function applyLutToColor(
  lut: { data: Float32Array; size: number },
  r: number,
  g: number,
  b: number,
  amount: number,
): [number, number, number] {
  if (amount <= 0) return [r, g, b]
  const [lr, lg, lb] = sampleLut3D(lut.data, lut.size, r, g, b)
  if (amount >= 1) return [lr, lg, lb]
  return [lerp(r, lr, amount), lerp(g, lg, amount), lerp(b, lb, amount)]
}
