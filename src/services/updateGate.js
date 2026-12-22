import { PWA_MESSAGES } from '../utils/pwaProtocol.js'

// Two phases: every open client must consent and freeze before activation can proceed.
// No response (for example, a suspended mobile tab) is treated as unsaved work.
export async function coordinateUpdate({ version, requestId, listClients, ask, notify, activate }) {
  const clients = await listClients()
  const message = { version, requestId }
  const abort = async () => {
    await Promise.all(clients.map((client) => notify(client, { ...message, type: PWA_MESSAGES.abort })))
    return { status: 'blocked', version }
  }
  try {
    const answers = await Promise.all(clients.map((client) => ask(client, { ...message, type: PWA_MESSAGES.prepare })))
    const currentClients = await listClients()
    const originalIds = new Set(clients.map((client) => client.id))
    const currentIds = new Set(currentClients.map((client) => client.id))
    if (currentClients.some((client) => !originalIds.has(client.id))
      || clients.some((client, index) => currentIds.has(client.id) && answers[index]?.ready !== true)) return abort()
    await Promise.all(currentClients.map((client) => notify(client, { ...message, type: PWA_MESSAGES.commit })))
    await activate()
    return { status: 'activating', version }
  } catch (error) {
    await abort()
    throw error
  }
}
