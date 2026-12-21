import { useRef, useState } from 'react'
import { Button, CircularProgress } from '@mui/material'
import Icon from './Icon.jsx'
import { formatNumber } from '../utils/units.js'

export default function ImportPanel({ source, busy, onImport, onExample }) {
  const input = useRef(null)
  const [over, setOver] = useState(false)
  return <section className="settings-section import-section">
    <div className="section-heading"><span className="section-number">01</span><h2>Escolha a sua arte</h2></div>
    <p className="section-caption">A sua criatividade é o ponto de partida.</p>
    <input ref={input} type="file" accept=".png,.jpg,.jpeg,.webp,.svg,.pdf" hidden onChange={(e) => { if (e.target.files[0]) onImport(e.target.files[0]); e.target.value = '' }} />
    <button className={`upload-zone ${over ? 'drag-over' : ''}`} disabled={busy} onClick={() => input.current.click()}
      onDragOver={(e) => { e.preventDefault(); setOver(true) }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); if (!busy && e.dataTransfer.files[0]) onImport(e.dataTransfer.files[0]) }}>
      <span className="upload-icon">{busy ? <CircularProgress size={24} /> : <Icon name="upload" size={25} />}</span>
      <strong>{busy ? 'Abrindo sua arte…' : source ? 'Trocar imagem' : 'Selecione uma imagem'}</strong>
      <span>ou arraste o arquivo até aqui</span><small>PNG, JPG, WEBP, SVG ou PDF</small>
    </button>
    {source ? <div className="source-info"><img src={source.url} alt="Miniatura da arte selecionada" /><div><strong title={source.name}>{source.name}</strong><span>{source.kind === 'pdf' ? `PDF · página ${source.pageNumber} · fonte original` : source.kind === 'svg' ? 'SVG · fonte vetorial' : `${formatNumber(source.width, 0)} × ${formatNumber(source.height, 0)} px`}</span></div><Icon name="check" size={17} /></div> : <Button size="small" className="example-button" onClick={onExample} startIcon={<Icon name="sparkle" size={16} />}>Experimentar com uma arte de exemplo</Button>}
    <p className="privacy-note"><Icon name="lock" size={13} />Seu arquivo fica só neste dispositivo.</p>
  </section>
}
