import test from 'node:test'
import assert from 'node:assert/strict'
import { cmToMm, mmToCm, mmToPt, ptToMm } from '../src/utils/units.js'
import { paginate } from '../src/utils/pagination.js'
import { intersectsPanel } from '../src/utils/geometry.js'
import { imagePlacement, effectiveDpi, pdfImageMatrix, dpiQuality } from '../src/utils/transform.js'
import { DEFAULT_PANEL, DEFAULT_PRINT, DEFAULT_TRANSFORM } from '../src/constants/settings.js'

const close = (actual, expected, tolerance = 1e-8) => assert.ok(Math.abs(actual - expected) < tolerance, `${actual} ≠ ${expected}`)
const panel = (shape, width, height = width) => ({ ...DEFAULT_PANEL, shape, width, height })

test('conversões exatas entre centímetros, milímetros, polegadas e pontos', () => {
  assert.equal(cmToMm(50), 500); assert.equal(mmToCm(800), 80)
  close(mmToPt(25.4), 72); close(ptToMm(72), 25.4)
  for (const mm of [0, 5, 210, 297, 500, 1500]) close(ptToMm(mmToPt(mm)), mm)
})
test('A4 desconta margens dos dois lados e repete 5 mm reais entre vizinhos', () => {
  const result = paginate(panel('square', 500), { ...DEFAULT_PRINT, orientation: 'portrait' })
  assert.equal(result.width, 200); assert.equal(result.height, 287)
  assert.equal(result.stepX, 195); assert.equal(result.stepY, 282)
  assert.equal(result.columns, 3); assert.equal(result.rows, 2)
  close(result.tiles[0].x + result.tiles[0].width - result.tiles[1].x, 5)
  close(result.tiles[0].y + result.tiles[0].height - result.tiles[3].y, 5)
})
test('sem sobreposição, folhas adjacentes encostam sem espaço', () => {
  const result = paginate(panel('square', 500), { ...DEFAULT_PRINT, orientation: 'portrait', overlap: 0 })
  assert.equal(result.stepX, 200); assert.equal(result.stepY, 287)
  close(result.tiles[0].x + result.tiles[0].width, result.tiles[1].x)
  assert.equal(paginate(panel('rectangle', 400, 574), { ...DEFAULT_PRINT, overlap: 0, orientation: 'portrait' }).tiles.length, 4)
})
for (const [shape, width, height, expected] of [['circle', 500, 500, 6], ['circle', 800, 800, 14], ['square', 1000, 1000, 24], ['roman', 600, 1000, 16]]) {
  test(`${shape} ${width / 10} × ${height / 10} cm em A4: escala e cobertura`, () => {
    const p = panel(shape, width, height), result = paginate(p, DEFAULT_PRINT)
    assert.equal(result.tiles.length, expected)
    assert.ok((result.columns - 1) * result.stepX + result.width >= width)
    assert.ok((result.rows - 1) * result.stepY + result.height >= height)
    // Every point on a dense interior grid belongs to at least one retained sheet.
    for (let x = 2; x < width; x += 13) for (let y = 2; y < height; y += 13) {
      if (!intersectsPanel(p, { x, y, width: 0.01, height: 0.01 })) continue
      assert.ok(result.tiles.some((t) => x >= t.x && x <= t.x + t.width && y >= t.y && y <= t.y + t.height), `${x},${y} sem cobertura`)
    }
    close(ptToMm(mmToPt(width)), width)
  })
}
test('automática compara folhas efetivas e escolhe paisagem quando economiza', () => {
  const p = panel('rectangle', 550, 190)
  const portrait = paginate(p, { ...DEFAULT_PRINT, orientation: 'portrait' })
  const landscape = paginate(p, { ...DEFAULT_PRINT, orientation: 'landscape' })
  const auto = paginate(p, DEFAULT_PRINT)
  assert.equal(portrait.tiles.length, 3); assert.equal(landscape.tiles.length, 2)
  assert.equal(auto.orientation, 'landscape'); assert.equal(auto.tiles.length, 2)
})
test('formas curvas eliminam cantos vazios, mas preservam faixas estreitas', () => {
  const circle = panel('circle', 800)
  assert.equal(intersectsPanel(circle, { x: 780, y: 564, width: 200, height: 287 }), false)
  assert.equal(intersectsPanel(circle, { x: 780, y: 282, width: 200, height: 287 }), true)
  const roman = panel('roman', 600, 1000)
  assert.equal(intersectsPanel(roman, { x: 0, y: 0, width: 30, height: 30 }), false)
  assert.equal(intersectsPanel(roman, { x: 0, y: 900, width: 30, height: 30 }), true)
  assert.equal(intersectsPanel(circle, { x: 800, y: 300, width: 200, height: 200 }), false)
})
test('margens, papel personalizado e limites são validados', () => {
  assert.throws(() => paginate(DEFAULT_PANEL, { ...DEFAULT_PRINT, margin: 110 }))
  assert.throws(() => paginate(DEFAULT_PANEL, { ...DEFAULT_PRINT, overlap: 200 }))
  assert.throws(() => paginate(DEFAULT_PANEL, { ...DEFAULT_PRINT, overlap: -1 }))
  assert.throws(() => paginate(panel('circle', NaN), DEFAULT_PRINT))
  assert.throws(() => paginate(panel('square', 10000), { ...DEFAULT_PRINT, overlap: 199.9 }))
  const custom = paginate(DEFAULT_PANEL, { ...DEFAULT_PRINT, paper: 'custom', customWidth: 250, customHeight: 350, orientation: 'landscape', margin: 10 })
  assert.equal(custom.paperWidth, 350); assert.equal(custom.paperHeight, 250)
  assert.equal(custom.width, 330); assert.equal(custom.height, 230)
})
test('proporção preservada para imagens horizontais e verticais, com giros e espelhos', () => {
  for (const source of [{ width: 4000, height: 2000 }, { width: 2000, height: 4000 }]) {
    for (const rotation of [0, 37, 90, 180, 270]) for (const flipX of [false, true]) for (const flipY of [false, true]) {
      const t = { ...DEFAULT_TRANSFORM, rotation, flipX, flipY, zoom: 1.3 }
      const p = imagePlacement(source, DEFAULT_PANEL, t)
      close(p.width / p.height, source.width / source.height)
      close(Math.hypot(p.a, p.b), Math.hypot(p.c, p.d))
      close(p.a * p.c + p.b * p.d, 0)
      // PDF's top left must map to the exact same editor point, including mirrors.
      const [a, b, c, d, e, f] = pdfImageMatrix(source, p)
      close(e + c, p.x - p.a * source.width / 2 - p.c * source.height / 2)
      close(f + d, p.y - p.b * source.width / 2 - p.d * source.height / 2)
      close(a, p.a * source.width); close(b, p.b * source.width)
    }
  }
})
test('preencher cobre os cantos do painel inclusive em rotação arbitrária', () => {
  const source = { width: 1500, height: 700 }, p = panel('rectangle', 600, 1000)
  for (const rotation of [0, 25, 45, 90, 137]) {
    const placement = imagePlacement(source, p, { ...DEFAULT_TRANSFORM, rotation })
    const { a, b, c, d, x, y } = placement, determinant = a * d - b * c
    for (const [px, py] of [[0, 0], [600, 0], [600, 1000], [0, 1000]]) {
      const u = (d * (px - x) - c * (py - y)) / determinant
      const v = (-b * (px - x) + a * (py - y)) / determinant
      assert.ok(Math.abs(u) <= source.width / 2 + 1e-8)
      assert.ok(Math.abs(v) <= source.height / 2 + 1e-8)
    }
  }
})
test('imagem inteira cabe no painel e mantém sua proporção', () => {
  const result = imagePlacement({ width: 4000, height: 2000 }, DEFAULT_PANEL, { ...DEFAULT_TRANSFORM, fit: 'contain' })
  assert.equal(result.width, 500); assert.equal(result.height, 250)
})
test('DPI efetivo usa a fonte original, a medida física e o zoom', () => {
  const p = panel('square', 254)
  close(effectiveDpi({ width: 3000, height: 3000, kind: 'png' }, p, DEFAULT_TRANSFORM), 300)
  close(effectiveDpi({ width: 3000, height: 3000, kind: 'png' }, p, { ...DEFAULT_TRANSFORM, zoom: 2 }), 150)
  assert.equal(dpiQuality(effectiveDpi({ width: 100, height: 100 }, p, DEFAULT_TRANSFORM)).level, 'low')
  assert.equal(dpiQuality(100).level, 'fair'); assert.equal(dpiQuality(150).level, 'good'); assert.equal(dpiQuality(300).level, 'excellent')
  assert.equal(effectiveDpi({ kind: 'pdf' }, p, DEFAULT_TRANSFORM), null)
})
