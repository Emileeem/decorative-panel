import { useState } from 'react'
import { Button, Dialog, DialogContent, DialogTitle, DialogActions, IconButton } from '@mui/material'
import ArtworkSvg from './ArtworkSvg.jsx'
import Icon from './Icon.jsx'

export default function PrintPreview({ source, panel, transform, layout, settings }) {
  const [selectedNumber, setSelectedNumber] = useState(null)
  const selected = layout.tiles.find((t) => t.number === selectedNumber)
  return <div className="print-preview">
    <div className="preview-art"><ArtworkSvg source={source} panel={panel} transform={transform} layout={layout} settings={settings} grid onTile={(t) => setSelectedNumber(t.number)} /></div>
    <div className="preview-legend"><span><i className="line-legend" />Divisão das folhas</span><span><i className="overlap-legend" />Sobreposição de {settings.overlap} mm</span></div>
    <p className="preview-instruction">Toque em uma folha para ver os detalhes.</p>
    <div className="page-thumbnails">{layout.tiles.map((tile) => <button key={tile.number} onClick={() => setSelectedNumber(tile.number)} aria-label={`Visualizar folha ${tile.number}`}><ArtworkSvg source={source} panel={panel} transform={transform} layout={layout} settings={settings} tile={tile} /><span>Folha {tile.number}</span></button>)}</div>
    <Dialog open={Boolean(selected)} onClose={() => setSelectedNumber(null)} fullWidth maxWidth="sm"><DialogTitle className="dialog-title">Folha {selected?.number} de {layout.tiles.length}<IconButton aria-label="Fechar prévia" onClick={() => setSelectedNumber(null)}><Icon name="close" /></IconButton></DialogTitle><DialogContent>{selected && <><p className="sheet-info">Linha {selected.row + 1} · coluna {selected.column + 1} · {layout.paperWidth} × {layout.paperHeight} mm</p><div className="single-sheet"><ArtworkSvg source={source} panel={panel} transform={transform} layout={layout} settings={settings} tile={selected} /></div><p className="microcopy">As margens brancas representam a área reservada da impressora. A imagem repetida na sobreposição ajuda a alinhar as folhas.{settings.cropMarks && settings.margin >= 1 && ' Recorte as bordas “Corte aqui” e mantenha as abas “Cole aqui” para fixar a próxima folha.'}</p></>}</DialogContent><DialogActions><Button disabled={!selected || selected.number === 1} onClick={() => setSelectedNumber(selected.number - 1)}>Anterior</Button><Button disabled={!selected || selected.number === layout.tiles.length} onClick={() => setSelectedNumber(selected.number + 1)}>Próxima</Button></DialogActions></Dialog>
  </div>
}
