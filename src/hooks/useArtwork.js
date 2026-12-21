import { useEffect, useRef, useState } from 'react'
import { importFile, selectPdfPage } from '../services/images.js'
import exampleUrl from '../assets/example.svg?url'

export function useArtwork(onNewSource) {
  const [source, setSource] = useState(null), [pending, setPending] = useState(null)
  const [busy, setBusy] = useState(false), [error, setError] = useState('')
  const owned = useRef({ source: null, pending: null }), request = useRef(0)
  useEffect(() => () => { request.current++; owned.current.source?.dispose(); owned.current.pending?.dispose() }, [])
  function replaceSource(next) {
    owned.current.source?.dispose(); owned.current.source = next
    setSource(next); onNewSource()
  }
  async function open(file) {
    const id = ++request.current
    setBusy(true); setError('')
    try {
      const next = await importFile(file)
      if (id !== request.current) { next.dispose(); return }
      if (next.kind === 'pdf-document') {
        if (next.pages === 1) {
          try { replaceSource(await selectPdfPage(next, 1)) } finally { next.dispose() }
        } else { owned.current.pending = next; setPending(next) }
      } else replaceSource(next)
    } catch (error) { if (id === request.current) setError(error.message || 'Não foi possível importar o arquivo.') }
    finally { if (id === request.current) setBusy(false) }
  }
  async function selectPage(number) {
    if (!owned.current.pending) return
    setBusy(true); setError('')
    try {
      replaceSource(await selectPdfPage(owned.current.pending, number))
      owned.current.pending.dispose(); owned.current.pending = null; setPending(null)
    } catch (error) { setError(error.message || 'Não foi possível abrir esta página.') }
    finally { setBusy(false) }
  }
  function cancelPdf() { owned.current.pending?.dispose(); owned.current.pending = null; setPending(null) }
  async function example() {
    setError('')
    try {
      const response = await fetch(exampleUrl)
      if (!response.ok) throw new Error('Não foi possível carregar a arte de exemplo.')
      await open(new File([await response.blob()], 'arte-de-exemplo.svg', { type: 'image/svg+xml' }))
    } catch (error) { setError(error.message) }
  }
  return { source, pending, busy, error, clearError: () => setError(''), open, selectPage, cancelPdf, example }
}
