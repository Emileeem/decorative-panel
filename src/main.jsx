import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import { registerSW } from 'virtual:pwa-register'

// Do not force a reload during an unsaved editing session. Updates activate after closing tabs.
registerSW({
  onOfflineReady() { window.dispatchEvent(new Event('painele-offline-ready')) },
  onRegisterError(error) { console.error('Não foi possível preparar o modo offline:', error) },
})

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
