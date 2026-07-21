import type { Lut3D } from './types'

/** Serialize a 3D LUT to Adobe .cube text (TITLE + LUT_3D_SIZE + samples). */
export function lutToCubeText(lut: Lut3D, title?: string): string {
  const name = (title ?? lut.name).replace(/"/g, "'")
  const lines: string[] = [
    `# Exported from Image Cropper`,
    `TITLE "${name}"`,
    `LUT_3D_SIZE ${lut.size}`,
    `DOMAIN_MIN 0.0 0.0 0.0`,
    `DOMAIN_MAX 1.0 1.0 1.0`,
    ``,
  ]
  const { data, size } = lut
  // Order: for blue, for green, for red (common .cube convention)
  for (let zi = 0; zi < size; zi++) {
    for (let yi = 0; yi < size; yi++) {
      for (let xi = 0; xi < size; xi++) {
        const i = ((zi * size + yi) * size + xi) * 3
        const r = data[i]!.toFixed(6)
        const g = data[i + 1]!.toFixed(6)
        const b = data[i + 2]!.toFixed(6)
        lines.push(`${r} ${g} ${b}`)
      }
    }
  }
  return lines.join('\n') + '\n'
}

export function lutToCubeBlob(lut: Lut3D, title?: string): Blob {
  return new Blob([lutToCubeText(lut, title)], { type: 'text/plain' })
}
