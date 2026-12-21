import { Button, Chip } from '@mui/material'
import { PRESETS, SHAPES } from '../constants/settings.js'
import NumberField from './NumberField.jsx'
import Icon from './Icon.jsx'

export default function PanelSettings({ panel, onChange }) {
  const uniform = ['circle', 'square'].includes(panel.shape)
  return <section className="settings-section panel-settings">
    <div className="section-heading"><span className="section-number">02</span><h2>Formato e tamanho</h2></div>
    <p className="section-caption">A forma perfeita para a sua ideia.</p>
    <div className="shape-options">
      {SHAPES.map(({ id, label }) => <button key={id} className={`shape-option ${panel.shape === id ? 'selected' : ''}`} aria-pressed={panel.shape === id} onClick={() => onChange({ shape: id })}>
        <span className={`shape-symbol ${id}`} />{label}{panel.shape === id && <span className="shape-check"><Icon name="check" size={10} /></span>}
      </button>)}
    </div>
    <label className="field-label">Tamanhos prontos</label>
    <div className="presets">{PRESETS.map((size) => <Chip key={size} label={`${size} cm`} clickable variant={panel.width === size * 10 ? 'filled' : 'outlined'} color={panel.width === size * 10 ? 'primary' : 'default'} onClick={() => onChange({ width: size * 10, height: uniform ? size * 10 : Math.round(size * 10 * panel.height / panel.width) })} />)}</div>
    <div className={`field-row ${uniform ? 'single' : ''}`}>
      <NumberField label={panel.shape === 'circle' ? 'Diâmetro' : panel.shape === 'square' ? 'Lado' : 'Largura'} value={panel.width / 10} min={1} max={1000} unit="cm" onChange={(width) => onChange({ width: width * 10 })} />
      {!uniform && <NumberField label="Altura" value={panel.height / 10} min={1} max={1000} unit="cm" onChange={(height) => onChange({ height: height * 10 })} />}
    </div>
    <div className="background-picker"><label htmlFor="panel-color">Cor de fundo</label><div className="color-swatches">{['#ffffff', '#f3eafa', '#f9e5e4', '#e6eee5'].map((background) => <button key={background} aria-label={`Fundo ${background}`} aria-pressed={panel.background === background} style={{ background }} className={`swatch ${panel.background === background ? 'active' : ''}`} onClick={() => onChange({ background })} />)}<label className="custom-color" title="Escolher outra cor"><input id="panel-color" type="color" value={panel.background} onChange={(e) => onChange({ background: e.target.value })} /><Icon name="plus" size={15} /></label></div></div>
    <Button className="custom-size-note" size="small" startIcon={<Icon name="info" size={15} />} onClick={() => document.querySelector('input[aria-label="Diâmetro"], input[aria-label="Lado"], input[aria-label="Largura"]')?.focus()}>Você também pode digitar qualquer tamanho</Button>
  </section>
}
