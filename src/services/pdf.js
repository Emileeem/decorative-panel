import {
  PDFDocument, StandardFonts, rgb, degrees, pushGraphicsState, popGraphicsState,
  concatTransformationMatrix, rectangle, clip, endPath, moveTo, lineTo,
  appendBezierCurve, closePath, setFillingRgbColor, fill, setStrokingRgbColor, setLineWidth, stroke,
} from 'pdf-lib'
import { shapePath, traceShape, tileContentBounds } from '../utils/geometry.js'
import { imagePlacement, pdfImageMatrix } from '../utils/transform.js'
import { mmToPt } from '../utils/units.js'
import { SVG_EXPORT_DPI } from '../constants/settings.js'
import { jpegOrientation, exifMatrix } from '../utils/jpegOrientation.js'
import { rasterBytes, canvasBlob } from './raster.js'
import { sheetAssemblyLabels } from '../utils/sheetLabels.js'

const pathOperators = (panel) => shapePath(panel).map(([cmd, ...v]) => {
  if (cmd === 'M') return moveTo(...v)
  if (cmd === 'L') return lineTo(...v)
  if (cmd === 'C') return appendBezierCurve(...v)
  return closePath()
})
const color = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
const pause = () => new Promise((resolve) => setTimeout(resolve, 0))

async function embedSource(document, source) {
  if (source.kind === 'pdf') {
    const original = await PDFDocument.load(source.bytes)
    const page = original.getPage(source.pageNumber - 1)
    const crop = page.getCropBox(), media = page.getMediaBox()
    const left = Math.max(crop.x, media.x), bottom = Math.max(crop.y, media.y)
    const right = Math.min(crop.x + crop.width, media.x + media.width), top = Math.min(crop.y + crop.height, media.y + media.height)
    const box = right > left && top > bottom ? { x: left, y: bottom, width: right - left, height: top - bottom } : media
    const rotation = ((page.getRotation().angle % 360) + 360) % 360
    // Normalize CropBox and /Rotate so the embedded form matches PDF.js's viewport.
    const normalized = await PDFDocument.create()
    const embedded = await normalized.embedPage(page, { left: box.x, bottom: box.y, right: box.x + box.width, top: box.y + box.height })
    const swap = rotation === 90 || rotation === 270
    const output = normalized.addPage(swap ? [box.height, box.width] : [box.width, box.height])
    const offsets = { 0: [0, 0], 90: [0, box.width], 180: [box.width, box.height], 270: [box.height, 0] }
    const [x, y] = offsets[rotation] || offsets[0]
    output.drawPage(embedded, { x, y, width: box.width, height: box.height, rotate: degrees(-rotation) })
    const [form] = await document.embedPdf(await normalized.save(), [0])
    return { object: form, type: 'page' }
  }
  if (source.kind === 'svg') return null // Rasterize original SVG per sheet at print DPI, with bounded memory.
  let bytes = source.bytes
  if (!bytes) bytes = await rasterBytes(source)
  const image = source.kind === 'jpeg' ? await document.embedJpg(bytes) : await document.embedPng(bytes)
  return { object: image, type: 'image', orientation: source.kind === 'jpeg' ? jpegOrientation(bytes) : 1 }
}

async function drawSvgSheet(document, page, source, panel, transform, tile, settings, layout) {
  // A print-resolution tile is independent from both screen size and the preview canvas.
  const pixelsPerMm = SVG_EXPORT_DPI / 25.4
  const bounds = tileContentBounds(panel, tile)
  const width = bounds.width, height = bounds.height
  const canvasWidth = Math.ceil(width * pixelsPerMm), canvasHeight = Math.ceil(height * pixelsPerMm)
  if (canvasWidth * canvasHeight > 24_000_000) throw new Error('Papel personalizado muito grande para exportar SVG neste dispositivo. Use A3 ou menor.')
  const canvas = globalThis.document.createElement('canvas')
  canvas.width = canvasWidth; canvas.height = canvasHeight
  try {
    const ctx = canvas.getContext('2d')
    ctx.setTransform(pixelsPerMm, 0, 0, pixelsPerMm, -bounds.x * pixelsPerMm, -bounds.y * pixelsPerMm)
    traceShape(ctx, panel); ctx.clip()
    const p = imagePlacement(source, panel, transform)
    ctx.transform(p.a, p.b, p.c, p.d, p.x, p.y)
    ctx.drawImage(source.image, -source.width / 2, -source.height / 2, source.width, source.height)
    const image = await document.embedPng(await (await canvasBlob(canvas)).arrayBuffer())
    const physicalWidth = canvas.width / pixelsPerMm, physicalHeight = canvas.height / pixelsPerMm
    page.pushOperators(pushGraphicsState(), rectangle(mmToPt(settings.margin), mmToPt(settings.margin), mmToPt(layout.width), mmToPt(layout.height)), clip(), endPath())
    page.drawImage(image, { x: mmToPt(settings.margin + bounds.x - tile.x), y: mmToPt(layout.paperHeight - settings.margin - (bounds.y - tile.y) - physicalHeight), width: mmToPt(physicalWidth), height: mmToPt(physicalHeight) })
    page.pushOperators(popGraphicsState())
  } finally { canvas.width = 0; canvas.height = 0 }
}

function sheetMarks(page, tile, layout, settings, font) {
  const k = mmToPt(1), m = settings.margin, w = layout.paperWidth, h = layout.paperHeight
  // Marks and labels live exclusively in printer margins, outside the artwork.
  if (settings.cropMarks && m >= 1) {
    const gap = Math.min(0.6, m / 4), length = Math.max(0.1, m - gap - 0.25)
    for (const x of [m, w - m]) for (const y of [m, h - m]) {
      const dx = x === m ? -1 : 1, dy = y === m ? -1 : 1
      page.drawLine({ start: { x: (x + dx * gap) * k, y: y * k }, end: { x: (x + dx * (gap + length)) * k, y: y * k }, thickness: 0.3, color: rgb(0.4, 0.4, 0.4) })
      page.drawLine({ start: { x: x * k, y: (y + dy * gap) * k }, end: { x: x * k, y: (y + dy * (gap + length)) * k }, thickness: 0.3, color: rgb(0.4, 0.4, 0.4) })
    }
  }
  for (const label of sheetAssemblyLabels(tile, layout, settings)) {
    const angle = label.rotation * Math.PI / 180
    const size = label.fontSize * k, textWidth = font.widthOfTextAtSize(label.text, size)
    const baseline = size * 0.35
    page.drawText(label.text, {
      x: label.x * k - Math.cos(angle) * textWidth / 2 - Math.sin(angle) * baseline,
      y: (h - label.y) * k + Math.sin(angle) * textWidth / 2 - Math.cos(angle) * baseline,
      size, font, rotate: degrees(-label.rotation), color: rgb(0.35, 0.32, 0.4),
    })
  }
  if (settings.numbers && m >= 1) {
    const size = Math.min(7, m * k * 0.65)
    page.drawText(`${tile.number} | L${tile.row + 1} C${tile.column + 1}`, { x: (m + 3) * k, y: Math.max(0.25, m * k * 0.25), size, font, color: rgb(0.35, 0.32, 0.4) })
  }
}

function addGuide(document, panel, layout, font) {
  const page = document.addPage([mmToPt(layout.paperWidth), mmToPt(layout.paperHeight)])
  const k = mmToPt(1), pw = layout.paperWidth, ph = layout.paperHeight
  const padding = Math.min(10, pw * 0.05, ph * 0.05), header = Math.min(35, ph * 0.2), footer = Math.min(20, ph * 0.12)
  const drawFittingText = (text, y, size) => page.drawText(text, { x: padding * k, y: y * k, font,
    size: Math.min(size, (pw - 2 * padding) * k / font.widthOfTextAtSize(text, 1)) })
  drawFittingText('Guia de montagem', ph - padding - header * 0.35, Math.min(16, ph * k * 0.04))
  drawFittingText(`Painel ${panel.width / 10} x ${panel.height / 10} cm | ${layout.tiles.length} folhas`, ph - padding - header * 0.7, Math.min(9, ph * k * 0.025))
  const scale = Math.min((pw - 2 * padding) / panel.width, (ph - header - footer - 2 * padding) / panel.height)
  const ox = (pw - panel.width * scale) / 2, oy = padding + footer
  for (const tile of layout.tiles) {
    const bounds = tileContentBounds(panel, tile)
    const tw = bounds.width, th = bounds.height
    const x = (ox + bounds.x * scale) * k, y = (oy + (panel.height - bounds.y - th) * scale) * k
    page.drawRectangle({ x, y, width: tw * scale * k, height: th * scale * k, borderColor: rgb(0.55, 0.45, 0.7), borderWidth: 0.5, color: rgb(0.97, 0.95, 1) })
    page.drawText(String(tile.number), { x: x + 1.5 * k, y: y + 1.5 * k, size: Math.max(2, Math.min(10, th * scale * k / 3)), font })
  }
  drawFittingText('Imprima as folhas da arte em 100%, sem ajustar ao papel.', padding, 7)
}

export async function generatePdf({ source, panel, transform, settings, layout, onProgress = () => {} }) {
  const document = await PDFDocument.create()
  document.setTitle(`Painel ${panel.width / 10} x ${panel.height / 10} cm`)
  document.setCreator('Painelê — editor local de painéis')
  onProgress(2)
  const resource = await embedSource(document, source)
  const font = await document.embedFont(StandardFonts.Helvetica)
  const placement = imagePlacement(source, panel, transform)
  const k = mmToPt(1), [r, g, b] = color(panel.background)
  for (let index = 0; index < layout.tiles.length; index++) {
    const tile = layout.tiles[index]
    const page = document.addPage([mmToPt(layout.paperWidth), mmToPt(layout.paperHeight)])
    const m = settings.margin
    page.pushOperators(pushGraphicsState(),
      rectangle(mmToPt(m), mmToPt(m), mmToPt(layout.width), mmToPt(layout.height)), clip(), endPath(),
      concatTransformationMatrix(k, 0, 0, -k, k * (m - tile.x), k * (layout.paperHeight - m + tile.y)),
      ...pathOperators(panel), clip(), endPath(),
      setFillingRgbColor(r, g, b), rectangle(0, 0, panel.width, panel.height), fill())
    if (resource) {
      page.pushOperators(pushGraphicsState(), concatTransformationMatrix(...pdfImageMatrix(source, placement)))
      if (resource.type === 'page') page.drawPage(resource.object, { x: 0, y: 0, width: 1, height: 1 })
      else {
        if (resource.orientation !== 1) page.pushOperators(concatTransformationMatrix(...exifMatrix(resource.orientation)))
        page.drawImage(resource.object, { x: 0, y: 0, width: 1, height: 1 })
      }
      page.pushOperators(popGraphicsState())
    }
    page.pushOperators(popGraphicsState())
    if (!resource) await drawSvgSheet(document, page, source, panel, transform, tile, settings, layout)
    if (settings.outline) {
      page.pushOperators(pushGraphicsState(), rectangle(k * m, k * m, k * layout.width, k * layout.height), clip(), endPath(),
        concatTransformationMatrix(k, 0, 0, -k, k * (m - tile.x), k * (layout.paperHeight - m + tile.y)),
        ...pathOperators(panel), setLineWidth(0.2), setStrokingRgbColor(0.45, 0.42, 0.5), stroke(), popGraphicsState())
    }
    sheetMarks(page, tile, layout, settings, font)
    onProgress(Math.round(5 + (index + 1) / layout.tiles.length * 90))
    await pause()
  }
  if (settings.guide) addGuide(document, panel, layout, font)
  const bytes = await document.save()
  onProgress(100)
  return bytes
}
export function downloadPdf(bytes, filename) {
  const url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }))
  const link = document.createElement('a')
  link.href = url; link.download = filename
  document.body.appendChild(link); link.click(); link.remove()
  // Safari may start consuming the Blob after the click handler has returned.
  setTimeout(() => URL.revokeObjectURL(url), 120_000)
}
