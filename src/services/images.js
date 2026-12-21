import * as pdfjs from 'pdfjs-dist'
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import { loadImage, canvasBlob } from './raster.js'

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl
const base = import.meta.env.BASE_URL
const MAX_PREVIEW_EDGE = 1800

async function bitmapSource(file, kind) {
  const mime = { png: 'image/png', jpeg: 'image/jpeg', webp: 'image/webp', svg: 'image/svg+xml' }[kind]
  const url = URL.createObjectURL(file.type === mime ? file : new Blob([file], { type: mime }))
  try {
    const image = await loadImage(url)
    if (!image.naturalWidth || !image.naturalHeight) throw new Error('A imagem não tem dimensões válidas.')
    return { kind, file, image, url, width: image.naturalWidth, height: image.naturalHeight, name: file.name,
      dispose: () => URL.revokeObjectURL(url) }
  } catch (error) { URL.revokeObjectURL(url); throw error }
}
export async function importFile(file) {
  if (!file || file.size === 0) throw new Error('Selecione um arquivo com conteúdo.')
  const extension = file.name.split('.').pop().toLowerCase()
  if (!['png', 'jpg', 'jpeg', 'webp', 'svg', 'pdf'].includes(extension)) throw new Error('Use PNG, JPG, WEBP, SVG ou PDF.')
  if (extension !== 'pdf') {
    if (extension === 'svg') {
      const xml = new DOMParser().parseFromString(await file.text(), 'image/svg+xml')
      if (xml.querySelector('parsererror') || xml.documentElement.localName !== 'svg') throw new Error('O SVG não é válido.')
      // A standalone image must not depend on network resources or execute active content.
      const unsafeAttribute = (attr) => {
        if (attr.name.startsWith('xmlns')) return false
        if (attr.localName === 'href' && !/^#|^data:image\/(?:png|jpeg|webp);/i.test(attr.value)) return true
        return /^on/i.test(attr.name) || /(?:https?:|\/\/|javascript:)/i.test(attr.value)
          || (/url\(/i.test(attr.value) && !/url\(\s*['"]?#/.test(attr.value))
      }
      const external = [...xml.querySelectorAll('*')].some((node) => [...node.attributes].some(unsafeAttribute))
      if (xml.querySelector('script, foreignObject') || /@import/i.test(xml.documentElement.textContent) || external) {
        throw new Error('Use um SVG independente, sem scripts, conteúdo HTML ou recursos externos. Exporte esses recursos dentro do arquivo.')
      }
    }
    return bitmapSource(file, extension === 'svg' ? 'svg' : extension === 'webp' ? 'webp' : extension === 'png' ? 'png' : 'jpeg')
  }
  const bytes = new Uint8Array(await file.arrayBuffer())
  let document
  try {
    document = await pdfjs.getDocument({ data: bytes.slice(),
      cMapUrl: `${base}pdfjs/cmaps/`, cMapPacked: true,
      standardFontDataUrl: `${base}pdfjs/standard_fonts/`, wasmUrl: `${base}pdfjs/wasm/`,
      isEvalSupported: false }).promise
  } catch (error) {
    throw new Error(error.name === 'PasswordException' ? 'Este PDF exige senha. Importe uma cópia sem proteção.' : 'Não foi possível abrir o PDF. Verifique se o arquivo está íntegro.', { cause: error })
  }
  return { kind: 'pdf-document', file, bytes, document, name: file.name, pages: document.numPages,
    dispose: () => document.destroy() }
}
export async function selectPdfPage(documentSource, pageNumber) {
  const page = await documentSource.document.getPage(pageNumber)
  const original = page.getViewport({ scale: 1 })
  const scale = Math.min(2, MAX_PREVIEW_EDGE / Math.max(original.width, original.height))
  const viewport = page.getViewport({ scale })
  const canvas = document.createElement('canvas')
  canvas.width = Math.ceil(viewport.width); canvas.height = Math.ceil(viewport.height)
  await page.render({ canvasContext: canvas.getContext('2d'), viewport, background: 'rgba(0,0,0,0)', annotationMode: pdfjs.AnnotationMode.DISABLE }).promise
  const url = URL.createObjectURL(await canvasBlob(canvas))
  try {
    const image = await loadImage(url)
    return { kind: 'pdf', file: documentSource.file, bytes: documentSource.bytes, name: documentSource.name,
      pageNumber, image, url, width: original.width, height: original.height, dispose: () => URL.revokeObjectURL(url) }
  } finally { canvas.width = 0; canvas.height = 0; page.cleanup() }
}

