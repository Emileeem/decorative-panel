import { Accordion, AccordionSummary, AccordionDetails, Switch, FormControlLabel, MenuItem, TextField } from '@mui/material'
import NumberField from './NumberField.jsx'
import Icon from './Icon.jsx'

export default function PrintSettings({ settings, onChange, layout }) {
  return <section className="settings-section print-settings">
    <div className="section-heading"><span className="section-number">03</span><h2>Prepare a impressão</h2></div>
    <p className="section-caption">Seu painel, folha por folha.</p>
    <div className="field-row">
      <TextField select label="Papel" size="small" value={settings.paper} onChange={(e) => onChange({ paper: e.target.value })} fullWidth>{['A4', 'A3', 'A5'].map((p) => <MenuItem key={p} value={p}>{p}</MenuItem>)}<MenuItem value="custom">Personalizado</MenuItem></TextField>
      <TextField select label="Orientação" size="small" value={settings.orientation} onChange={(e) => onChange({ orientation: e.target.value })} fullWidth><MenuItem value="auto">Automática</MenuItem><MenuItem value="portrait">Retrato</MenuItem><MenuItem value="landscape">Paisagem</MenuItem></TextField>
    </div>
    {settings.paper === 'custom' && <div className="field-row"><NumberField label="Largura do papel" value={settings.customWidth} unit="mm" min={20} max={2000} onChange={(customWidth) => onChange({ customWidth })} /><NumberField label="Altura do papel" value={settings.customHeight} unit="mm" min={20} max={2000} onChange={(customHeight) => onChange({ customHeight })} /></div>}
    <div className="field-row"><NumberField label="Margens" value={settings.margin} unit="mm" max={500} onChange={(margin) => onChange({ margin })} /><NumberField label="Sobreposição" value={settings.overlap} unit="mm" max={500} onChange={(overlap) => onChange({ overlap })} /></div>
    <FormControlLabel sx={{ mt: 1.5, mr: 0, '& .MuiFormControlLabel-label': { fontSize: 14 } }} control={<Switch size="small" checked={settings.centerGrid !== false} onChange={(e) => onChange({ centerGrid: e.target.checked })} />} label="Centralizar distribuição das folhas" />
    <p className="microcopy">Divide igualmente a sobra de papel nas extremidades do painel.</p>
    {layout && settings.orientation === 'auto' && <p className="auto-hint"><Icon name="leaf" size={14} />{layout.orientation === 'portrait' ? 'Retrato' : 'Paisagem'} selecionado para economizar papel</p>}
    <Accordion disableGutters elevation={0} className="advanced-settings"><AccordionSummary expandIcon={<span className="chevron">⌄</span>}>Opções de acabamento</AccordionSummary><AccordionDetails>
      {[['cropMarks', 'Marcações: corte aqui e cole aqui'], ['numbers', 'Numeração das folhas'], ['outline', 'Contorno do painel'], ['guide', 'Incluir guia de montagem']].map(([key, label]) => <FormControlLabel key={key} control={<Switch size="small" checked={settings[key]} onChange={(e) => onChange({ [key]: e.target.checked })} />} label={label} />)}
      {settings.margin < 1 && <p className="microcopy">Com margens menores que 1 mm, marcas e números são omitidos para proteger a arte.</p>}
    </AccordionDetails></Accordion>
  </section>
}
