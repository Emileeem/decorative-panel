import test from 'node:test'
import assert from 'node:assert/strict'
import { PDFDocument, degrees, rgb } from 'pdf-lib'
import { generatePdf } from '../src/services/pdf.js'
import { paginate } from '../src/utils/pagination.js'
import { ptToMm } from '../src/utils/units.js'
import { DEFAULT_PANEL, DEFAULT_PRINT, DEFAULT_TRANSFORM } from '../src/constants/settings.js'

const png = Uint8Array.from(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aImsAAAAASUVORK5CYII=', 'base64'))
const source = { kind: 'png', bytes: png, width: 1, height: 1 }
for (const paper of ['A4', 'A3', 'A5', 'custom']) for (const orientation of ['portrait', 'landscape']) {
  test(`PDF ${paper} ${orientation}: dimensões físicas de todas as páginas`, async () => {
    const settings = { ...DEFAULT_PRINT, paper, orientation, customWidth: 220, customHeight: 330 }
    const layout = paginate(DEFAULT_PANEL, settings), progress = []
    const result = await generatePdf({ source, panel: DEFAULT_PANEL, transform: DEFAULT_TRANSFORM, settings, layout, onProgress: (v) => progress.push(v) })
    const document = await PDFDocument.load(result)
    assert.equal(document.getPageCount(), layout.tiles.length)
    for (const page of document.getPages()) {
      assert.ok(Math.abs(ptToMm(page.getWidth()) - layout.paperWidth) < 1e-8)
      assert.ok(Math.abs(ptToMm(page.getHeight()) - layout.paperHeight) < 1e-8)
    }
    assert.equal(progress.at(-1), 100)
    assert.ok(progress.every((value, i) => !i || value >= progress[i - 1]))
  })
}
test('guia adiciona apenas uma folha; sem marcas nem margens também exporta', async () => {
  const settings = { ...DEFAULT_PRINT, guide: true, margin: 0, overlap: 0, cropMarks: false, outline: false, numbers: false }
  const layout = paginate(DEFAULT_PANEL, settings)
  const bytes = await generatePdf({ source, panel: DEFAULT_PANEL, transform: DEFAULT_TRANSFORM, settings, layout })
  const document = await PDFDocument.load(bytes)
  assert.equal(document.getPageCount(), layout.tiles.length + 1)
})
test('PDF vetorial com CropBox e rotação é aceito sem rasterização', async () => {
  const original = await PDFDocument.create()
  const page = original.addPage([400, 600])
  page.drawRectangle({ x: 50, y: 100, width: 200, height: 300, color: rgb(1, 0, 0) })
  page.setCropBox(50, 100, 200, 300); page.setRotation(degrees(90))
  const pdfSource = { kind: 'pdf', pageNumber: 1, bytes: await original.save(), width: 300, height: 200 }
  const layout = paginate(DEFAULT_PANEL, DEFAULT_PRINT)
  const bytes = await generatePdf({ source: pdfSource, panel: DEFAULT_PANEL, transform: DEFAULT_TRANSFORM, settings: DEFAULT_PRINT, layout })
  const result = await PDFDocument.load(bytes)
  assert.equal(result.getPageCount(), layout.tiles.length)
  // Vector-only input must not produce any image XObjects.
  assert.equal(new TextDecoder('latin1').decode(bytes).includes('/Subtype /Image'), false)
})

test('guia de montagem respeita também um papel personalizado pequeno', async () => {
  const panel = { ...DEFAULT_PANEL, shape: 'square', width: 10, height: 10 }
  const settings = { ...DEFAULT_PRINT, paper: 'custom', customWidth: 30, customHeight: 20, margin: 1, overlap: 0, guide: true }
  const layout = paginate(panel, settings)
  const bytes = await generatePdf({ source, panel, transform: DEFAULT_TRANSFORM, settings, layout })
  const document = await PDFDocument.load(bytes)
  assert.equal(document.getPageCount(), 2)
  for (const p of document.getPages()) assert.ok(Math.abs(ptToMm(p.getWidth()) - layout.paperWidth) < 1e-8)
})
