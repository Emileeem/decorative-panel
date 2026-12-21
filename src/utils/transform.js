export function imagePlacement(source, panel, transform) {
  const angle = transform.rotation * Math.PI / 180
  const cos = Math.cos(angle), sin = Math.sin(angle)
  // Cover uses inverse rotated panel extents; no transparent corners at arbitrary angles.
  const rotatedPanelWidth = Math.abs(panel.width * cos) + Math.abs(panel.height * sin)
  const rotatedPanelHeight = Math.abs(panel.width * sin) + Math.abs(panel.height * cos)
  const rotatedImageWidth = Math.abs(source.width * cos) + Math.abs(source.height * sin)
  const rotatedImageHeight = Math.abs(source.width * sin) + Math.abs(source.height * cos)
  const base = transform.fit === 'contain'
    ? Math.min(panel.width / rotatedImageWidth, panel.height / rotatedImageHeight)
    : Math.max(rotatedPanelWidth / source.width, rotatedPanelHeight / source.height)
  const scale = base * transform.zoom
  const sx = transform.flipX ? -scale : scale, sy = transform.flipY ? -scale : scale
  return { scale, x: panel.width * transform.x, y: panel.height * transform.y,
    a: cos * sx, b: sin * sx, c: -sin * sy, d: cos * sy,
    width: source.width * scale, height: source.height * scale }
}
export function pdfImageMatrix(source, placement) {
  const { a, b, c, d, x, y } = placement
  return [a * source.width, b * source.width, -c * source.height, -d * source.height,
    x - a * source.width / 2 + c * source.height / 2,
    y - b * source.width / 2 + d * source.height / 2]
}
export function effectiveDpi(source, panel, transform) {
  if (!source || source.kind === 'pdf' || source.kind === 'svg') return null
  return 25.4 / imagePlacement(source, panel, transform).scale
}
export function dpiQuality(dpi) {
  if (dpi === null) return { label: 'Fonte vetorial', level: 'vector' }
  if (dpi < 100) return { label: 'Resolução baixa', level: 'low' }
  if (dpi < 150) return { label: 'Aceitável à distância', level: 'fair' }
  if (dpi < 300) return { label: 'Boa qualidade', level: 'good' }
  return { label: 'Excelente resolução', level: 'excellent' }
}
