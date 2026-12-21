// The same path, in physical millimetres with a top-left origin, is used everywhere.
const K = 0.5522847498307936
export function shapePath({ shape, width: w, height: h }) {
  if (shape === 'circle') {
    const x = w / 2, y = h / 2
    return [['M', x, 0], ['C', x + K * x, 0, w, y - K * y, w, y],
      ['C', w, y + K * y, x + K * x, h, x, h],
      ['C', x - K * x, h, 0, y + K * y, 0, y],
      ['C', 0, y - K * y, x - K * x, 0, x, 0], ['Z']]
  }
  if (shape === 'roman') {
    const rx = w / 2, ry = Math.min(rx, h)
    return [['M', 0, h], ['L', 0, ry], ['C', 0, ry - K * ry, rx - K * rx, 0, rx, 0],
      ['C', rx + K * rx, 0, w, ry - K * ry, w, ry], ['L', w, h], ['Z']]
  }
  return [['M', 0, 0], ['L', w, 0], ['L', w, h], ['L', 0, h], ['Z']]
}
export function traceShape(ctx, panel) {
  ctx.beginPath()
  for (const [cmd, ...args] of shapePath(panel)) {
    if (cmd === 'M') ctx.moveTo(...args)
    if (cmd === 'L') ctx.lineTo(...args)
    if (cmd === 'C') ctx.bezierCurveTo(...args)
    if (cmd === 'Z') ctx.closePath()
  }
}
export const svgPath = (panel) => shapePath(panel).map((command) => command.join(' ')).join(' ')

export function tileContentBounds(panel, tile) {
  const x = Math.max(0, tile.x), y = Math.max(0, tile.y)
  return { x, y, width: Math.max(0, Math.min(panel.width, tile.x + tile.width) - x),
    height: Math.max(0, Math.min(panel.height, tile.y + tile.height) - y) }
}

export function tileLabelPoint(panel, tile) {
  const bounds = tileContentBounds(panel, tile)
  const center = { x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2 }
  if (intersectsPanel(panel, { ...center, width: 0.001, height: 0.001 })) return center
  // For curved corners, choose a point in the retained slice rather than outside the mask.
  const curveY = panel.shape === 'roman' ? Math.min(panel.width / 2, panel.height) : panel.height / 2
  return { x: Math.max(bounds.x, Math.min(panel.width / 2, bounds.x + bounds.width)),
    y: Math.max(bounds.y, Math.min(curveY, bounds.y + bounds.height)) }
}

export function intersectsPanel(panel, tile) {
  const left = Math.max(0, tile.x), top = Math.max(0, tile.y)
  const right = Math.min(panel.width, tile.x + tile.width)
  const bottom = Math.min(panel.height, tile.y + tile.height)
  if (right <= left || bottom <= top) return false
  if (!['circle', 'roman'].includes(panel.shape)) return true
  const rx = panel.width / 2
  const ry = panel.shape === 'circle' ? panel.height / 2 : Math.min(rx, panel.height)
  if (panel.shape === 'roman' && bottom > ry) return true
  const x = Math.max(left, Math.min(rx, right))
  const y = Math.max(top, Math.min(ry, bottom))
  return ((x - rx) / rx) ** 2 + ((y - ry) / ry) ** 2 < 1 - 1e-12
}
