import { Button, IconButton, Slider, Tooltip } from '@mui/material'
import Icon from './Icon.jsx'

export default function EditorToolbar({ transform, onChange, onReset, disabled }) {
  const tools = [
    ['rotate', 'Girar 90°', () => onChange({ rotation: (transform.rotation + 90) % 360 })],
    ['flipX', 'Espelhar na horizontal', () => onChange({ flipX: !transform.flipX })],
    ['flipY', 'Espelhar na vertical', () => onChange({ flipY: !transform.flipY })],
    ['center', 'Centralizar imagem', () => onChange({ x: 0.5, y: 0.5 })],
    ['reset', 'Restaurar enquadramento', onReset],
  ]
  return <div className="editor-tools">
    <div className="zoom-tools"><IconButton disabled={disabled || transform.zoom <= 0.1} aria-label="Diminuir zoom" onClick={() => onChange({ zoom: Math.max(0.1, transform.zoom - 0.1) })}><Icon name="minus" size={17} /></IconButton><Slider disabled={disabled} min={0.1} max={5} step={0.01} value={Math.min(5, transform.zoom)} aria-label="Zoom da imagem" onChange={(_, zoom) => onChange({ zoom })} /><IconButton disabled={disabled || transform.zoom >= 5} aria-label="Aumentar zoom" onClick={() => onChange({ zoom: Math.min(5, transform.zoom + 0.1) })}><Icon name="plus" size={17} /></IconButton><span>{Math.round(transform.zoom * 100)}%</span></div>
    <div className="tool-divider" />
    <div className="icon-tools">{tools.map(([icon, label, handler]) => <Tooltip key={icon} title={label}><span><IconButton disabled={disabled} aria-label={label} onClick={handler}><Icon name={icon} size={18} /></IconButton></span></Tooltip>)}</div>
    <div className="fit-tools"><Button size="small" disabled={disabled} variant={transform.fit === 'cover' ? 'contained' : 'text'} onClick={() => onChange({ fit: 'cover', zoom: 1, x: 0.5, y: 0.5 })}>Preencher</Button><Button size="small" disabled={disabled} variant={transform.fit === 'contain' ? 'contained' : 'text'} onClick={() => onChange({ fit: 'contain', zoom: 1, x: 0.5, y: 0.5 })}>Imagem inteira</Button></div>
  </div>
}
