import { useState } from 'react'
import { Alert, Button, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, Snackbar } from '@mui/material'

export default function PwaUpdateNotice({ update }) {
  const [confirm, setConfirm] = useState(false)
  function updateNow() {
    if (update.editing) setConfirm(true)
    else void update.apply()
  }
  return <>
    <Snackbar open={update.available && !update.dismissed && !update.applying} anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }} sx={{ maxWidth: 'calc(100% - 32px)' }}>
      <Alert severity="info" variant="filled" sx={{ mb: 0, maxWidth: 580 }}>
        <strong>Uma nova versão do Painelê está disponível</strong>
        {update.blocked && <p style={{ marginTop: 8 }}>Há outra janela do Painelê em edição ou que ainda não respondeu. Conclua a edição ou feche essa janela para atualizar com segurança.</p>}
        {update.error && <p style={{ marginTop: 8 }}>{update.error}</p>}
        {!update.online && <p style={{ marginTop: 8 }}>Conecte-se à internet para concluir a atualização.</p>}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
          <Button color="inherit" variant="outlined" disabled={update.busy || !update.online} onClick={updateNow}>Atualizar agora</Button>
          <Button color="inherit" onClick={update.dismiss}>Depois</Button>
        </div>
      </Alert>
    </Snackbar>
    <Dialog open={confirm} onClose={() => setConfirm(false)} fullWidth maxWidth="xs">
      <DialogTitle>Atualizar e recarregar o Painelê?</DialogTitle>
      <DialogContent><p>Existe trabalho não salvo. A atualização recarrega o aplicativo e descarta a imagem e os ajustes desta sessão. Se precisar, volte e baixe o PDF antes de atualizar.</p></DialogContent>
      <DialogActions sx={{ flexWrap: 'wrap', gap: 1 }}><Button onClick={() => setConfirm(false)}>Continuar editando</Button><Button variant="contained" onClick={() => { setConfirm(false); void update.apply() }}>Atualizar e recarregar</Button></DialogActions>
    </Dialog>
    <Dialog open={update.applying} fullWidth maxWidth="xs" disableEscapeKeyDown>
      <DialogContent sx={{ display: 'flex', alignItems: 'center', gap: 2, py: 4 }} role="status"><CircularProgress size={24} /><p>Atualizando o Painelê…</p></DialogContent>
    </Dialog>
  </>
}
