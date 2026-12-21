import test from 'node:test'
import assert from 'node:assert/strict'
import { DEFAULT_PANEL, DEFAULT_PRINT, DEFAULT_TRANSFORM } from '../src/constants/settings.js'
import { paginate } from '../src/utils/pagination.js'
import { tileContentBounds, tileLabelPoint, intersectsPanel } from '../src/utils/geometry.js'
import { imagePlacement, pdfImageMatrix, effectiveDpi } from '../src/utils/transform.js'
import { sheetAssemblyLabels } from '../src/utils/sheetLabels.js'
import { mmToPt, ptToMm } from '../src/utils/units.js'

const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-8, `${a} ≠ ${b}`)
const cases = [
  ['circle', 500, 500], ['circle', 800, 800], ['circle', 1500, 1500],
  ['square', 1000, 1000], ['rectangle', 550, 190], ['roman', 600, 1000],
  ['rectangle', 80, 60],
]

test('centralização vem ativada e reparte os excedentes sem adicionar linhas ou colunas', () => {
  assert.equal(DEFAULT_PRINT.centerGrid, true)
  const layout = paginate(DEFAULT_PANEL, DEFAULT_PRINT)
  assert.equal(layout.coverageWidth, 590); assert.equal(layout.coverageHeight, 569)
  assert.equal(layout.originX, -45); assert.equal(layout.originY, -34.5)
  const first = tileContentBounds(DEFAULT_PANEL, layout.tiles[0])
  const last = tileContentBounds(DEFAULT_PANEL, layout.tiles.at(-1))
  assert.equal(first.width, 155); assert.equal(first.height, 252.5)
  assert.equal(last.width, first.width); assert.equal(last.height, first.height)
  // Reconstruct the assembled 500 mm from the printed spans and their repeated strips.
  close(first.width + layout.width + last.width - 2 * DEFAULT_PRINT.overlap, 500)
  close(first.height + last.height - DEFAULT_PRINT.overlap, 500)
})

test('simetria, cobertura e sobreposição em todos os formatos, papéis e orientações', () => {
  for (const [shape, width, height] of cases) for (const paper of ['A4', 'A3', 'A5', 'custom']) {
    for (const orientation of ['portrait', 'landscape']) for (const overlap of [0, 5, 17]) {
      const panel = { ...DEFAULT_PANEL, shape, width, height }
      const settings = { ...DEFAULT_PRINT, paper, orientation, overlap, customWidth: 247, customHeight: 353 }
      const centered = paginate(panel, settings), old = paginate(panel, { ...settings, centerGrid: false })
      assert.equal(centered.columns, old.columns); assert.equal(centered.rows, old.rows)
      assert.equal(centered.width, old.width); assert.equal(centered.height, old.height)
      close(-centered.originX, centered.originX + centered.coverageWidth - width)
      close(-centered.originY, centered.originY + centered.coverageHeight - height)
      close(centered.width + (centered.columns - 1) * (centered.width - overlap), centered.coverageWidth)
      close(centered.height + (centered.rows - 1) * (centered.height - overlap), centered.coverageHeight)
      for (const tile of centered.tiles) {
        const mirrored = centered.tiles.find((t) => t.row === tile.row && t.column === centered.columns - 1 - tile.column)
        assert.ok(mirrored, `${shape}: falta a folha simétrica horizontal`)
        close(tile.x + mirrored.x + tile.width, width)
        if (shape !== 'roman') {
          const vertical = centered.tiles.find((t) => t.column === tile.column && t.row === centered.rows - 1 - tile.row)
          assert.ok(vertical, `${shape}: falta a folha simétrica vertical`)
          close(tile.y + vertical.y + tile.height, height)
        }
        const right = centered.tiles.find((t) => t.row === tile.row && t.column === tile.column + 1)
        if (right) close(tile.x + tile.width - right.x, overlap)
        const below = centered.tiles.find((t) => t.column === tile.column && t.row === tile.row + 1)
        if (below) close(tile.y + tile.height - below.y, overlap)
        const label = tileLabelPoint(panel, tile)
        assert.ok(label.x >= 0 && label.y >= 0 && label.x <= width && label.y <= height)
      }
      // Every interior sample must still be covered after discarding empty curved corners.
      for (let x = width / 40; x < width; x += width / 20) for (let y = height / 40; y < height; y += height / 20) {
        if (!intersectsPanel(panel, { x, y, width: 0.001, height: 0.001 })) continue
        assert.ok(centered.tiles.some((t) => x >= t.x && x <= t.x + t.width && y >= t.y && y <= t.y + t.height))
      }
    }
  }
})

test('uma única folha centraliza; dimensões que encaixam exatamente não recebem deslocamento', () => {
  const small = { ...DEFAULT_PANEL, shape: 'rectangle', width: 80, height: 60 }
  const one = paginate(small, { ...DEFAULT_PRINT, orientation: 'portrait' })
  assert.equal(one.tiles.length, 1); close(one.originX, -60); close(one.originY, -113.5)
  const exact = paginate({ ...small, width: 400, height: 574 }, { ...DEFAULT_PRINT, overlap: 0, orientation: 'portrait' })
  assert.equal(exact.tiles.length, 4); close(exact.originX, 0); close(exact.originY, 0)
})

test('desativar restaura a origem e a paginação antiga; automática continua escolhendo a menor quantidade', () => {
  const panel = { ...DEFAULT_PANEL, width: 800, height: 800 }
  const old = paginate(panel, { ...DEFAULT_PRINT, centerGrid: false })
  assert.equal(old.tiles.length, 14); assert.equal(old.originX, 0); assert.equal(old.originY, 0)
  for (const tile of old.tiles) { close(tile.x, tile.column * old.stepX); close(tile.y, tile.row * old.stepY) }
  const centered = paginate(panel, DEFAULT_PRINT)
  // Symmetric corners in this minimum 5×3 grid all contain art. No extra row or column is added.
  assert.equal(centered.tiles.length, 15)
  for (const [shape, width, height] of cases) {
    const p = { ...DEFAULT_PANEL, shape, width, height }
    const candidates = ['portrait', 'landscape'].map((orientation) => paginate(p, { ...DEFAULT_PRINT, orientation }))
    assert.equal(paginate(p, DEFAULT_PRINT).tiles.length, Math.min(...candidates.map((c) => c.tiles.length)))
  }
})

test('a distribuição move apenas as janelas: escala, enquadramento e indicações de montagem são preservados', () => {
  const panel = Object.freeze({ ...DEFAULT_PANEL, shape: 'square' })
  const source = Object.freeze({ kind: 'png', width: 4000, height: 2000 })
  const transform = Object.freeze({ ...DEFAULT_TRANSFORM, zoom: 1.8, rotation: 37, flipX: true, flipY: true, x: 0.63, y: 0.41 })
  const placement = imagePlacement(source, panel, transform)
  const matrix = pdfImageMatrix(source, placement), dpi = effectiveDpi(source, panel, transform)
  const centered = paginate(panel, DEFAULT_PRINT), old = paginate(panel, { ...DEFAULT_PRINT, centerGrid: false })
  assert.deepEqual(imagePlacement(source, panel, transform), placement)
  assert.deepEqual(pdfImageMatrix(source, placement), matrix)
  assert.equal(effectiveDpi(source, panel, transform), dpi)
  for (const tile of centered.tiles) {
    const previous = old.tiles.find((t) => t.row === tile.row && t.column === tile.column)
    assert.deepEqual(sheetAssemblyLabels(tile, centered, DEFAULT_PRINT), sheetAssemblyLabels(previous, old, DEFAULT_PRINT))
    for (const [u, v] of [[0, 0], [1000, 800], [4000, 2000]]) {
      const globalX = placement.x + placement.a * (u - source.width / 2) + placement.c * (v - source.height / 2)
      const globalY = placement.y + placement.b * (u - source.width / 2) + placement.d * (v - source.height / 2)
      const sheetX = mmToPt(DEFAULT_PRINT.margin + globalX - tile.x)
      const sheetY = mmToPt(centered.paperHeight - DEFAULT_PRINT.margin - globalY + tile.y)
      close(ptToMm(sheetX) - DEFAULT_PRINT.margin + tile.x, globalX)
      close(centered.paperHeight - DEFAULT_PRINT.margin + tile.y - ptToMm(sheetY), globalY)
    }
  }
})
