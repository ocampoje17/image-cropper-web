/** Encode RGB canvas ImageData to uncompressed 24-bit BMP. */
export function encodeBmp(imageData: ImageData): Blob {
  const { width, height, data } = imageData
  const rowSize = Math.ceil((width * 3) / 4) * 4
  const pixelSize = rowSize * height
  const fileSize = 54 + pixelSize
  const buffer = new ArrayBuffer(fileSize)
  const view = new DataView(buffer)
  const bytes = new Uint8Array(buffer)

  // BITMAPFILEHEADER
  view.setUint16(0, 0x4d42, true) // 'BM'
  view.setUint32(2, fileSize, true)
  view.setUint32(10, 54, true)

  // BITMAPINFOHEADER
  view.setUint32(14, 40, true)
  view.setInt32(18, width, true)
  view.setInt32(22, height, true) // bottom-up
  view.setUint16(26, 1, true)
  view.setUint16(28, 24, true)
  view.setUint32(30, 0, true)
  view.setUint32(34, pixelSize, true)
  view.setInt32(38, 2835, true)
  view.setInt32(42, 2835, true)

  let offset = 54
  for (let y = height - 1; y >= 0; y--) {
    const rowStart = y * width * 4
    for (let x = 0; x < width; x++) {
      const i = rowStart + x * 4
      const r = data[i]!
      const g = data[i + 1]!
      const b = data[i + 2]!
      const a = data[i + 3]! / 255
      // composite on white for semi-transparent pixels
      bytes[offset++] = Math.round(b * a + 255 * (1 - a))
      bytes[offset++] = Math.round(g * a + 255 * (1 - a))
      bytes[offset++] = Math.round(r * a + 255 * (1 - a))
    }
    // row padding
    while (offset % 4 !== 0) bytes[offset++] = 0
  }

  return new Blob([buffer], { type: 'image/bmp' })
}
