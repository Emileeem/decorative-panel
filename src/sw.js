import { clientsClaim } from 'workbox-core'
import { cleanupOutdatedCaches, PrecacheController, PrecacheRoute } from 'workbox-precaching'
import { registerRoute, NavigationRoute } from 'workbox-routing'
import { PWA_MESSAGES, requestReply } from './utils/pwaProtocol.js'
import { coordinateUpdate } from './services/updateGate.js'
import { verifyUpdateDocument } from './services/verifyUpdateDocument.js'

// Installation completes only after this whole manifest has been cached successfully.
const precache = new PrecacheController()
precache.addToCacheList(self.__WB_MANIFEST)
self.addEventListener('install', (event) => event.waitUntil((async () => {
  await precache.install(event)
  await verifyUpdateDocument(precache, __PAINELE_VERSION__)
})()))
self.addEventListener('activate', (event) => precache.activate(event))
registerRoute(new PrecacheRoute(precache))
cleanupOutdatedCaches()
registerRoute(new NavigationRoute(precache.createHandlerBoundToURL('index.html'), { denylist: [/\/pdfjs\//] }))
clientsClaim()

let activation = null
const listClients = async () => (await self.clients.matchAll({ type: 'window', includeUncontrolled: true }))
  .filter((client) => client.url.startsWith(self.registration.scope))
const notify = async (client, message) => { try { client.postMessage(message) } catch { /* Closed during preparation. */ } }

self.addEventListener('message', (event) => {
  if (!event.source?.url?.startsWith(self.registration.scope)) return
  const reply = (message) => event.ports[0]?.postMessage(message)
  if (event.data?.type === PWA_MESSAGES.version) { reply({ version: __PAINELE_VERSION__ }); return }
  if (event.data?.type !== PWA_MESSAGES.apply) return
  event.waitUntil((async () => {
    if (!activation) {
      activation = coordinateUpdate({
        version: __PAINELE_VERSION__, requestId: event.data.requestId, listClients,
        ask: (client, message) => requestReply(client, message, 3000), notify,
        activate: () => self.skipWaiting(),
      }).finally(() => { activation = null })
    }
    try { reply(await activation) } catch { reply({ status: 'error', version: __PAINELE_VERSION__ }) }
  })())
})
