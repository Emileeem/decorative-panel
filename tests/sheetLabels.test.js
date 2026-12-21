import test from 'node:test'
import assert from 'node:assert/strict'
import { sheetAssemblyLabels } from '../src/utils/sheetLabels.js'
import { paginate } from '../src/utils/pagination.js'
import { DEFAULT_PANEL, DEFAULT_PRINT } from '../src/constants/settings.js'

test('rótulos reservam abas de colagem somente onde há uma próxima folha', () => {
  const layout = paginate(DEFAULT_PANEL, DEFAULT_PRINT)
  const first = sheetAssemblyLabels(layout.tiles[0], layout, DEFAULT_PRINT)
  assert.deepEqual(first.map(({ edge, text }) => [edge, text]), [
    ['top', 'Corte aqui'], ['left', 'Corte aqui'], ['right', 'Cole aqui'], ['bottom', 'Cole aqui'],
  ])
  assert.ok(sheetAssemblyLabels(layout.tiles.at(-1), layout, DEFAULT_PRINT).every((label) => label.text === 'Corte aqui'))
  const round = paginate({ ...DEFAULT_PANEL, width: 1500, height: 1500 }, DEFAULT_PRINT)
  const aboveMissingCorner = round.tiles.find((t) => t.row === round.rows - 2 && t.column === round.columns - 1)
  assert.equal(sheetAssemblyLabels(aboveMissingCorner, round, DEFAULT_PRINT).find((label) => label.edge === 'bottom').text, 'Corte aqui')
})

test('marcações ficam nas margens, sem colagem quando não há sobreposição', () => {
  for (const orientation of ['portrait', 'landscape']) {
    const settings = { ...DEFAULT_PRINT, orientation }
    const layout = paginate(DEFAULT_PANEL, settings)
    for (const tile of layout.tiles) for (const label of sheetAssemblyLabels(tile, layout, settings)) {
      assert.ok(label.x < settings.margin || label.x > layout.paperWidth - settings.margin || label.y < settings.margin || label.y > layout.paperHeight - settings.margin)
      assert.ok(label.fontSize < settings.margin)
    }
    const noOverlap = { ...settings, overlap: 0 }
    const without = paginate(DEFAULT_PANEL, noOverlap)
    assert.ok(sheetAssemblyLabels(without.tiles[0], without, noOverlap).every((label) => label.text === 'Corte aqui'))
    assert.deepEqual(sheetAssemblyLabels(layout.tiles[0], layout, { ...settings, cropMarks: false }), [])
    assert.deepEqual(sheetAssemblyLabels(layout.tiles[0], layout, { ...settings, margin: 0 }), [])
  }
})
