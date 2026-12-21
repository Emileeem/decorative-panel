import { useState } from 'react'
import { Dialog, DialogTitle, DialogContent, DialogActions, Button, TextField, Alert } from '@mui/material'

export default function PdfPageDialog({ pending, busy, onSelect, onCancel }) {
  const [page, setPage] = useState('1')
  const number = Number(page), valid = Number.isInteger(number) && number >= 1 && number <= (pending?.pages || 1)
  return <Dialog open={Boolean(pending)} onClose={busy ? undefined : onCancel} fullWidth maxWidth="xs"><DialogTitle>Escolha a página do PDF</DialogTitle><DialogContent><p className="sheet-info">{pending?.name} · {pending?.pages} páginas</p><TextField autoFocus fullWidth label="Página para usar" type="number" value={page} error={!valid} helperText={`Escolha de 1 a ${pending?.pages || 1}.`} onChange={(e) => setPage(e.target.value)} slotProps={{ htmlInput: { min: 1, max: pending?.pages || 1, inputMode: 'numeric' } }} /><Alert severity="info" sx={{ mt: 2 }}>A imagem exibida será uma prévia. O PDF final usará a página original.</Alert></DialogContent><DialogActions><Button disabled={busy} onClick={onCancel}>Cancelar</Button><Button variant="contained" disabled={busy || !valid} onClick={() => onSelect(number)}>{busy ? 'Abrindo…' : 'Usar esta página'}</Button></DialogActions></Dialog>
}
