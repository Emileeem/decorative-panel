// EXIF is metadata, not a pixel transform. Browsers apply it; PDF image XObjects do not.
export function jpegOrientation(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  if (view.byteLength < 4 || view.getUint16(0) !== 0xffd8) return 1
  let offset = 2
  while (offset + 4 <= view.byteLength) {
    const marker = view.getUint16(offset), length = view.getUint16(offset + 2)
    if (marker === 0xffda || marker === 0xffd9 || length < 2 || offset + 2 + length > view.byteLength) break
    if (marker === 0xffe1 && length >= 16 && view.getUint32(offset + 4) === 0x45786966 && view.getUint16(offset + 8) === 0) {
      const tiff = offset + 10, end = offset + 2 + length
      const little = view.getUint16(tiff) === 0x4949
      if (![0x4949, 0x4d4d].includes(view.getUint16(tiff)) || view.getUint16(tiff + 2, little) !== 42) return 1
      const directory = tiff + view.getUint32(tiff + 4, little)
      if (directory + 2 > end) return 1
      const count = view.getUint16(directory, little)
      for (let i = 0; i < count; i++) {
        const entry = directory + 2 + i * 12
        if (entry + 12 > end) return 1
        if (view.getUint16(entry, little) === 0x0112 && view.getUint16(entry + 2, little) === 3 && view.getUint32(entry + 4, little) === 1) {
          const value = view.getUint16(entry + 8, little)
          return value >= 1 && value <= 8 ? value : 1
        }
      }
    }
    offset += length + 2
  }
  return 1
}
export const exifMatrix = (orientation) => ({
  1: [1, 0, 0, 1, 0, 0], 2: [-1, 0, 0, 1, 1, 0],
  3: [-1, 0, 0, -1, 1, 1], 4: [1, 0, 0, -1, 0, 1],
  5: [0, -1, -1, 0, 1, 1], 6: [0, -1, 1, 0, 0, 1],
  7: [0, 1, 1, 0, 0, 0], 8: [0, 1, -1, 0, 1, 0],
}[orientation] || [1, 0, 0, 1, 0, 0])
