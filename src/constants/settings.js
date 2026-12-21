export const PRESETS = [30, 50, 60, 80, 100, 120, 150]
export const SHAPES = [
  { id: 'circle', label: 'Redondo' },
  { id: 'square', label: 'Quadrado' },
  { id: 'rectangle', label: 'Retangular' },
  { id: 'roman', label: 'Romano' },
]
export const PAPERS = { A4: [210, 297], A3: [297, 420], A5: [148, 210] }
export const DEFAULT_PANEL = { shape: 'circle', width: 500, height: 500, background: '#ffffff' }
export const DEFAULT_PRINT = {
  paper: 'A4', customWidth: 210, customHeight: 297, orientation: 'auto',
  margin: 5, overlap: 5, centerGrid: true, cropMarks: true, numbers: true, outline: true, guide: false,
}
export const DEFAULT_TRANSFORM = { x: 0.5, y: 0.5, zoom: 1, rotation: 0, flipX: false, flipY: false, fit: 'cover' }
export const MAX_PAGES = 600
export const SVG_EXPORT_DPI = 300
