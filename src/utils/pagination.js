import { MAX_PAGES, PAPERS } from '../constants/settings.js'
import { intersectsPanel } from './geometry.js'

function layout(panel, settings, orientation) {
  const original = settings.paper === 'custom' ? [settings.customWidth, settings.customHeight] : PAPERS[settings.paper]
  if (!original || original.some((v) => !Number.isFinite(v) || v < 20 || v > 2000)) throw new Error('O papel deve medir entre 20 e 2.000 mm em cada lado.')
  const [short, long] = [...original].sort((a, b) => a - b)
  const [paperWidth, paperHeight] = orientation === 'portrait' ? [short, long] : [long, short]
  const { margin, overlap } = settings
  const width = paperWidth - 2 * margin, height = paperHeight - 2 * margin
  if (!Number.isFinite(margin) || margin < 0 || width <= 0 || height <= 0) throw new Error('As margens precisam deixar uma área de impressão positiva.')
  if (!Number.isFinite(overlap) || overlap < 0 || overlap >= Math.min(width, height)) throw new Error('A sobreposição deve ser menor que os dois lados da área útil.')
  const stepX = width - overlap, stepY = height - overlap
  const columns = Math.max(1, Math.ceil((panel.width - overlap - 1e-9) / stepX))
  const rows = Math.max(1, Math.ceil((panel.height - overlap - 1e-9) / stepY))
  if (rows * columns > MAX_PAGES) throw new Error(`Esta configuração ultrapassa ${MAX_PAGES} folhas. Aumente o papel ou reduza o painel/sobreposição.`)
  // Keep the minimum grid and translate only the sheet windows, never the artwork.
  const coverageWidth = width + (columns - 1) * stepX
  const coverageHeight = height + (rows - 1) * stepY
  const centerGrid = settings.centerGrid !== false
  const originX = centerGrid ? -Math.max(0, coverageWidth - panel.width) / 2 : 0
  const originY = centerGrid ? -Math.max(0, coverageHeight - panel.height) / 2 : 0
  const tiles = []
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const tile = { x: originX + column * stepX, y: originY + row * stepY, width, height, row, column }
      if (intersectsPanel(panel, tile)) tiles.push({ ...tile, number: tiles.length + 1 })
    }
  }
  return { tiles, rows, columns, paperWidth, paperHeight, width, height, stepX, stepY, orientation,
    coverageWidth, coverageHeight, originX, originY, centerGrid }
}
export function paginate(panel, settings) {
  if (![panel.width, panel.height].every((v) => Number.isFinite(v) && v >= 10 && v <= 10000)) throw new Error('O painel deve medir entre 1 e 1.000 cm em cada lado.')
  if (settings.orientation !== 'auto') return layout(panel, settings, settings.orientation)
  const candidates = ['portrait', 'landscape'].map((direction) => {
    try { return { result: layout(panel, settings, direction) } } catch (error) { return { error } }
  })
  const valid = candidates.filter((c) => c.result).map((c) => c.result)
  if (!valid.length) throw candidates[0].error
  return valid.sort((a, b) => a.tiles.length - b.tiles.length || a.rows * a.columns - b.rows * b.columns)[0]
}
