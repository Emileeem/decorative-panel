import { ptToMm } from './units.js'

// Retain right/bottom white tabs under the following sheet; trim its left/top margin.
// Positions and type size use millimetres and a top-left origin in both PDF and SVG.
export function sheetAssemblyLabels(tile, layout, settings) {
  const m = settings.margin
  if (!settings.cropMarks || m < 1) return []
  const w = layout.paperWidth, h = layout.paperHeight
  const hasNext = (row, column) => settings.overlap > 0
    && layout.tiles.some((other) => other.row === row && other.column === column)
  const fontSize = Math.min(ptToMm(7), m * 0.55, Math.min(layout.width, layout.height) * 0.06)
  const labels = [
    { edge: 'top', text: 'Corte aqui', x: w / 2, y: m / 2, rotation: 0 },
    { edge: 'left', text: 'Corte aqui', x: m / 2, y: h / 2, rotation: -90 },
    { edge: 'right', text: hasNext(tile.row, tile.column + 1) ? 'Cole aqui' : 'Corte aqui', x: w - m / 2, y: h / 2, rotation: 90 },
    { edge: 'bottom', text: hasNext(tile.row + 1, tile.column) ? 'Cole aqui' : 'Corte aqui', x: w / 2, y: h - m / 2, rotation: 0 },
  ]
  // On miniature custom paper, leave the bottom margin available for the page number.
  return labels.filter((label) => label.edge !== 'bottom' || !settings.numbers || w >= 60)
    .map((label) => ({ ...label, fontSize }))
}
