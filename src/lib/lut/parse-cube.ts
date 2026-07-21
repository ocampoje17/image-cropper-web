import { clamp01 } from './color'
import type { Lut3D } from './types'

export class CubeParseError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'CubeParseError'
  }
}

/**
 * Parse an Adobe/Resolve-style .cube 3D LUT text file.
 * Supports TITLE, LUT_3D_SIZE, DOMAIN_MIN/MAX, and N³ RGB lines.
 */
export function parseCubeText(
  text: string,
  opts?: { id?: string; name?: string },
): Lut3D {
  const lines = text.split(/\r?\n/)
  let title = opts?.name ?? 'Imported CUBE'
  let size = 0
  let domainMin = [0, 0, 0]
  let domainMax = [1, 1, 1]
  const samples: number[] = []

  for (const raw of lines) {
    const line = raw.trim()
    if (!line || line.startsWith('#')) continue

    const upper = line.toUpperCase()
    if (upper.startsWith('TITLE')) {
      const m = line.match(/TITLE\s+"?([^"]+)"?/i)
      if (m?.[1]) title = m[1].trim()
      continue
    }
    if (upper.startsWith('LUT_3D_SIZE')) {
      const parts = line.split(/\s+/)
      size = Number(parts[1])
      if (!Number.isFinite(size) || size < 2 || size > 256) {
        throw new CubeParseError(`Invalid LUT_3D_SIZE: ${parts[1]}`)
      }
      continue
    }
    if (upper.startsWith('DOMAIN_MIN')) {
      const parts = line.split(/\s+/).slice(1).map(Number)
      if (parts.length >= 3) domainMin = [parts[0]!, parts[1]!, parts[2]!]
      continue
    }
    if (upper.startsWith('DOMAIN_MAX')) {
      const parts = line.split(/\s+/).slice(1).map(Number)
      if (parts.length >= 3) domainMax = [parts[0]!, parts[1]!, parts[2]!]
      continue
    }
    if (upper.startsWith('LUT_1D_SIZE') || upper.startsWith('LUT_1D')) {
      throw new CubeParseError('1D CUBE LUTs are not supported; use 3D CUBE')
    }

    // data line: r g b
    if (/^[+-]?\d/.test(line) || line.startsWith('.')) {
      const nums = line.split(/\s+/).map(Number).filter((n) => Number.isFinite(n))
      if (nums.length >= 3) {
        samples.push(nums[0]!, nums[1]!, nums[2]!)
      }
    }
  }

  if (size < 2) {
    // infer size from sample count
    const n = Math.round(Math.cbrt(samples.length / 3))
    if (n * n * n * 3 === samples.length) size = n
    else throw new CubeParseError('Missing LUT_3D_SIZE and could not infer size')
  }

  const expected = size * size * size * 3
  if (samples.length < expected) {
    throw new CubeParseError(
      `Expected ${expected / 3} RGB samples, got ${samples.length / 3}`,
    )
  }

  const dr = [
    domainMax[0]! - domainMin[0]!,
    domainMax[1]! - domainMin[1]!,
    domainMax[2]! - domainMin[2]!,
  ]
  const data = new Float32Array(expected)
  for (let i = 0; i < expected; i += 3) {
    data[i] = clamp01((samples[i]! - domainMin[0]!) / (dr[0] || 1))
    data[i + 1] = clamp01((samples[i + 1]! - domainMin[1]!) / (dr[1] || 1))
    data[i + 2] = clamp01((samples[i + 2]! - domainMin[2]!) / (dr[2] || 1))
  }

  return {
    id: opts?.id ?? `cube-${crypto.randomUUID()}`,
    name: title,
    category: 'custom',
    size,
    data,
    source: 'cube',
  }
}

export async function parseCubeFile(file: File): Promise<Lut3D> {
  const text = await file.text()
  const base = file.name.replace(/\.cube$/i, '') || 'Imported CUBE'
  return parseCubeText(text, { name: base })
}
