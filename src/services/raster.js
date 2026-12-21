export function loadImage(url) {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error('Não foi possível abrir a imagem. Confira se o arquivo é válido.'))
    image.src = url
  })
}
export function canvasBlob(canvas) {
  return new Promise((resolve, reject) => canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error('O navegador não conseguiu converter a imagem.')), 'image/png'))
}
export async function rasterBytes(source) {
  if (source.kind === 'png' || source.kind === 'jpeg') return new Uint8Array(await source.file.arrayBuffer())
  const canvas = document.createElement('canvas')
  canvas.width = source.width; canvas.height = source.height
  try {
    const context = canvas.getContext('2d')
    if (!context) throw new Error('Memória insuficiente para converter esta imagem.')
    context.drawImage(source.image, 0, 0, source.width, source.height)
    return new Uint8Array(await (await canvasBlob(canvas)).arrayBuffer())
  } finally { canvas.width = 0; canvas.height = 0 }
}
