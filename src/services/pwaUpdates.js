import { createPwaUpdateManager } from './pwaUpdateManager.js'

export const pwaUpdates = createPwaUpdateManager({
  version: __PAINELE_VERSION__, scope: new URL(import.meta.env.BASE_URL, window.location.href).href,
  win: window, doc: document, nav: navigator, enabled: import.meta.env.PROD,
})
