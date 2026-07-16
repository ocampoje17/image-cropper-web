import { createCanvasFromSource, canvasToImageData } from './canvas'

const ICO_SIZES = [16, 32, 48] as const

/** Encode ICO containing PNG images at standard sizes. */
export async function encodeIco(source: CanvasImageSource, sourceW: number, sourceH: number): Promise<Blob> {
  const pngBlobs: { size: number; bytes: Uint8Array }[] = []

  for (const size of ICO_SIZES) {
    const canvas = createCanvasFromSource(source, size, size, { smooth: true })
    // ensure opaque-ish for tiny icons: leave alpha as-is
    void canvasToImageData(canvas)
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('PNG encode failed'))), 'image/png')
    })
    const buf = new Uint8Array(await blob.arrayBuffer())
    pngBlobs.push({ size, bytes: buf })
  }

  // ICONDIR + ICONDIRENTRY * n + PNG data
  const count = pngBlobs.length
  const headerSize = 6 + count * 16
  const totalSize = headerSize + pngBlobs.reduce((s, p) => s + p.bytes.byteLength, 0)
  const buffer = new ArrayBuffer(totalSize)
  const view = new DataView(buffer)
  const out = new Uint8Array(buffer)

  view.setUint16(0, 0, true) // reserved
  view.setUint16(2, 1, true) // type = icon
  view.setUint16(4, count, true)

  let dataOffset = headerSize
  pngBlobs.forEach((png, i) => {
    const entry = 6 + i * 16
    const w = png.size >= 256 ? 0 : png.size
    const h = png.size >= 256 ? 0 : png.size
    view.setUint8(entry, w)
    view.setUint8(entry + 1, h)
    view.setUint8(entry + 2, 0) // color palette
    view.setUint8(entry + 3, 0)
    view.setUint16(entry + 4, 1, true) // planes
    view.setUint16(entry + 6, 32, true) // bit count
    view.setUint32(entry + 8, png.bytes.byteLength, true)
    view.setUint32(entry + 12, dataOffset, true)
    out.set(png.bytes, dataOffset)
    dataOffset += png.bytes.byteLength
  })

  void sourceW
  void sourceH
  return new Blob([buffer], { type: 'image/x-icon' })
}
