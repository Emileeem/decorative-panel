import { useMemo, useState } from 'react'
import { Alert, Button, Chip, LinearProgress, Tabs, Tab, IconButton, Tooltip, Dialog, DialogTitle, DialogContent, DialogActions, Slider } from '@mui/material'
import { useEditor } from '../hooks/useEditor.js'
import { useArtwork } from '../hooks/useArtwork.js'
import { usePwa } from '../hooks/usePwa.js'
import { paginate } from '../utils/pagination.js'
import { effectiveDpi, dpiQuality } from '../utils/transform.js'
import { formatNumber } from '../utils/units.js'
import { generatePdf, downloadPdf } from '../services/pdf.js'
import Icon from '../components/Icon.jsx'
import ImportPanel from '../components/ImportPanel.jsx'
import PanelSettings from '../components/PanelSettings.jsx'
import PrintSettings from '../components/PrintSettings.jsx'
import CanvasEditor from '../components/CanvasEditor.jsx'
import EditorToolbar from '../components/EditorToolbar.jsx'
import PrintPreview from '../components/PrintPreview.jsx'
import PdfPageDialog from '../components/PdfPageDialog.jsx'
import HelpDialog from '../components/HelpDialog.jsx'
import PwaUpdateNotice from '../components/PwaUpdateNotice.jsx'
import { usePwaUpdates } from '../hooks/usePwaUpdates.js'

export default function PanelStudio() {
  const editor = useEditor(), artwork = useArtwork(editor.reset), pwa = usePwa()
  const { source } = artwork, { panel, transform, print } = editor
  const [tab, setTab] = useState(0), [help, setHelp] = useState(false)
  const [generating, setGenerating] = useState(false), [progress, setProgress] = useState(0)
  const [exportError, setExportError] = useState(''), [success, setSuccess] = useState(false), [confirm, setConfirm] = useState(false)
  const result = useMemo(() => { try { return { layout: paginate(panel, print) } } catch (error) { return { error: error.message } } }, [panel, print])
  const { layout } = result
  const dpi = effectiveDpi(source, panel, transform), quality = dpiQuality(dpi)
  const session = useMemo(() => ({ source, pending: artwork.pending, importing: artwork.busy, generating, panel, print, transform }), [source, artwork.pending, artwork.busy, generating, panel, print, transform])
  const update = usePwaUpdates(session)
  const blocked = generating || artwork.busy || update.applying
  async function exportPdf() {
    if (!source || !layout) return
    setConfirm(false); setGenerating(true); setProgress(0); setExportError(''); setSuccess(false)
    try {
      const bytes = await generatePdf({ source, panel, transform, settings: print, layout, onProgress: setProgress })
      downloadPdf(bytes, `painele-${panel.width / 10}x${panel.height / 10}cm.pdf`)
      setSuccess(true)
    } catch (error) { setExportError(`Não foi possível gerar o PDF. ${error.message || 'Tente uma imagem menor ou outro arquivo.'}`) }
    finally { setGenerating(false) }
  }
  return <>
    <header className="app-header"><div className="header-inner"><a href="#" className="brand" aria-label="Painelê, início"><span className="brand-icon"><Icon name="sparkle" size={26} /></span>painelê<span className="brand-period">.</span></a><div className="header-nav"><span className="nav-active">Estúdio de painéis</span><Button color="inherit" onClick={() => setHelp(true)}>Como funciona</Button></div><div className="header-actions">{pwa.canInstall && <Button size="small" startIcon={<Icon name="download" size={16} />} onClick={pwa.install}>Instalar</Button>}<span className="local-status"><Icon name={pwa.offline ? 'check' : 'lock'} size={14} />{pwa.offline ? 'Modo offline' : '100% no seu dispositivo'}</span><Tooltip title="Ajuda"><IconButton aria-label="Abrir ajuda" onClick={() => setHelp(true)}><Icon name="help" /></IconButton></Tooltip></div></div></header>
    <main className="studio-main">
      <div className="page-intro"><div><p className="eyebrow"><span />UM POUCO DE ARTE. UM MONTÃO DE FESTA.</p><h1>Grandes ideias ganham forma<span>.</span></h1><p>Crie, enquadre e imprima o seu painel. Uma folha de cada vez.</p></div><span className="intro-stamp"><Icon name="sparkle" size={18} />Feito para celebrar</span></div>
      {artwork.error && <Alert severity="error" onClose={artwork.clearError}>{artwork.error}</Alert>}
      {exportError && <Alert severity="error" onClose={() => setExportError('')}>{exportError}</Alert>}
      {success && <Alert severity="success" onClose={() => setSuccess(false)}>PDF pronto! O download foi iniciado. Ao imprimir, escolha escala de 100%, sem ajustar ao papel.</Alert>}
      <div className="studio-grid">
        <aside className="settings-card" aria-label="Configurações do painel"><fieldset className="settings-fieldset" disabled={blocked}>
          <ImportPanel source={source} busy={artwork.busy} onImport={artwork.open} onExample={artwork.example} />
          <PanelSettings panel={panel} onChange={editor.setPanel} />
          <PrintSettings settings={print} onChange={editor.setPrint} layout={layout} />
        </fieldset></aside>
        <section className="workspace-column" aria-label="Área de criação">
          <div className="workspace-card"><div className="workspace-header"><Tabs value={tab} onChange={(_, value) => setTab(value)} aria-label="Modo de visualização"><Tab label="Enquadramento" icon={<Icon name="expand" size={17} />} iconPosition="start" /><Tab label="Prévia de impressão" icon={<Icon name="grid" size={17} />} iconPosition="start" /></Tabs><Chip className="preview-scale" label="Prévia em escala" size="small" variant="outlined" /></div>
            <div className="workspace-meta"><span><span className="small-dot" />{tab === 0 ? 'SEU ESPAÇO DE CRIAÇÃO' : 'TUDO PRONTO PARA MONTAR'}</span><span>{panel.width / 10} × {panel.height / 10} cm</span></div>
            {tab === 0 ? <><CanvasEditor source={source} panel={panel} transform={transform} onChange={editor.setTransform} disabled={blocked} onImport={() => document.querySelector('input[type="file"]')?.click()} /><EditorToolbar transform={transform} onChange={editor.setTransform} onReset={editor.reset} disabled={!source || blocked} /><div className="rotation-setting"><span>Rotação</span><Slider aria-label="Ângulo de rotação" min={0} max={359} step={1} value={transform.rotation} disabled={!source || blocked} onChange={(_, rotation) => editor.setTransform({ rotation })} /><span>{transform.rotation}°</span></div></> : layout ? <PrintPreview source={source} panel={panel} transform={transform} layout={layout} settings={print} /> : <Alert severity="error" sx={{ m: 3 }}>{result.error}</Alert>}
            <div className={`quality-bar ${source && quality.level === 'low' ? 'low' : ''}`}><span className="quality-icon"><Icon name={source ? quality.level === 'low' ? 'info' : 'check' : 'image'} size={17} /></span><div><strong>{source ? quality.label : 'Tudo pronto para a sua primeira arte'}</strong><span>{source ? dpi === null ? source.kind === 'svg' ? 'SVG exportado a 300 DPI por folha.' : 'Conteúdo original preservado. Imagens internas podem ter baixa resolução.' : `${Math.round(dpi)} DPI efetivos · ${quality.level === 'low' ? 'Pode apresentar pixels visíveis. Você ainda pode imprimir.' : 'Avaliação indicativa para o tamanho e o zoom atuais.'}` : 'Importe sua imagem ou experimente com a arte de exemplo.'}</span></div>{source && dpi !== null && <span className="dpi-badge">{Math.round(dpi)} DPI</span>}</div>
          </div>
          <div className="export-card"><div className="summary-top"><div><p className="eyebrow">DA TELA PARA A FESTA</p><h2>Seu painel, pronto para acontecer.</h2></div><span className="summary-icon"><Icon name="layers" size={26} /></span></div>
            {result.error ? <Alert severity="error">{result.error}</Alert> : <div className="print-summary"><div><span>Tamanho final</span><strong>{formatNumber(panel.width / 10)} × {formatNumber(panel.height / 10)} <small>cm</small></strong></div><div><span>Folhas de arte</span><strong>{layout.tiles.length} <small>{print.paper === 'custom' ? 'personalizadas' : print.paper}</small></strong></div><div><span>Disposição</span><strong>{layout.columns} × {layout.rows} <small>{layout.orientation === 'portrait' ? 'retrato' : 'paisagem'}</small></strong></div>{print.guide && <p className="guide-note">+ 1 folha de guia de montagem</p>}</div>}
            <div className="export-bottom"><p><Icon name="print" size={19} /><span>Na hora de imprimir:<br /><strong>escala de 100%, sem ajustar ao papel.</strong></span></p><Button variant="contained" size="large" disabled={!source || !layout || blocked} startIcon={<Icon name="download" size={18} />} onClick={() => setConfirm(true)}>{generating ? `Gerando… ${progress}%` : 'Gerar e baixar PDF'}</Button></div>
            {generating && <div className="export-progress" role="status" aria-live="polite"><LinearProgress variant="determinate" value={progress} /><p>Preparando as folhas com a qualidade do arquivo original… {progress}%</p></div>}
          </div>
          <div className="little-note"><Icon name="leaf" size={17} /><p>Feito por você. Impresso em casa. Celebrado em grande.</p></div>
        </section>
      </div>
      <footer className="app-footer"><span className="footer-brand">painelê.</span><p>Pequenas folhas, grandes celebrações.</p><span><Icon name="lock" size={13} />Sem uploads. Sem complicação.</span></footer>
    </main>
    <PdfPageDialog key={artwork.pending?.name || 'no-pdf'} pending={artwork.pending} busy={artwork.busy} onSelect={artwork.selectPage} onCancel={artwork.cancelPdf} />
    <HelpDialog open={help} onClose={() => setHelp(false)} />
    <PwaUpdateNotice update={update} />
    <Dialog open={confirm} onClose={() => setConfirm(false)} fullWidth maxWidth="xs"><DialogTitle>Vamos dar vida ao seu painel?</DialogTitle><DialogContent><p className="sheet-info">{layout?.tiles.length} folhas de arte{print.guide ? ' + 1 guia de montagem' : ''} · {panel.width / 10} × {panel.height / 10} cm</p><Alert severity="info">Ao imprimir o PDF, use <strong>tamanho real (100%)</strong> e desative o ajuste ao papel. Selecione {layout?.paperWidth} × {layout?.paperHeight} mm, em {layout?.orientation === 'portrait' ? 'retrato' : 'paisagem'}.</Alert>{source && dpi !== null && dpi < 100 && <Alert severity="warning" sx={{ mt: 2 }}>A resolução atual é {Math.round(dpi)} DPI. A impressão pode apresentar pixels visíveis.</Alert>}<p className="microcopy" style={{ marginTop: 16 }}>O PDF será criado neste dispositivo. Seu arquivo original será preservado.</p></DialogContent><DialogActions><Button onClick={() => setConfirm(false)}>Voltar</Button><Button variant="contained" onClick={exportPdf}>Baixar PDF</Button></DialogActions></Dialog>
  </>
}
