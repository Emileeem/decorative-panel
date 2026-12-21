import { useEffect, useState } from 'react'

export function usePwa() {
  const [prompt, setPrompt] = useState(null)
  const [offline, setOffline] = useState(!navigator.onLine)
  useEffect(() => {
    const before = (event) => { event.preventDefault(); setPrompt(event) }
    const online = () => setOffline(false), off = () => setOffline(true), installed = () => setPrompt(null)
    window.addEventListener('beforeinstallprompt', before)
    window.addEventListener('online', online); window.addEventListener('offline', off)
    window.addEventListener('appinstalled', installed)
    return () => { window.removeEventListener('beforeinstallprompt', before); window.removeEventListener('online', online); window.removeEventListener('offline', off); window.removeEventListener('appinstalled', installed) }
  }, [])
  return { canInstall: Boolean(prompt), offline, install: async () => { await prompt?.prompt(); setPrompt(null) } }
}
