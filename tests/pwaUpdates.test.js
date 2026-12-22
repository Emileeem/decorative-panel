import test from 'node:test'
import assert from 'node:assert/strict'
import { coordinateUpdate } from '../src/services/updateGate.js'
import { createPwaUpdateManager } from '../src/services/pwaUpdateManager.js'
import { hasUnsavedPanel } from '../src/utils/editingSession.js'
import { verifyUpdateDocument } from '../src/services/verifyUpdateDocument.js'
import { PWA_MESSAGES } from '../src/utils/pwaProtocol.js'
import { DEFAULT_PANEL, DEFAULT_PRINT, DEFAULT_TRANSFORM } from '../src/constants/settings.js'

test('trabalho não salvo inclui arquivo, importação, exportação e ajustes sem imagem', () => {
  const empty = { panel: DEFAULT_PANEL, print: DEFAULT_PRINT, transform: DEFAULT_TRANSFORM }
  assert.equal(hasUnsavedPanel(empty), false)
  for (const extra of [{ source: {} }, { pending: {} }, { importing: true }, { generating: true },
    { panel: { ...DEFAULT_PANEL, width: 800 } }, { print: { ...DEFAULT_PRINT, margin: 10 } }, { transform: { ...DEFAULT_TRANSFORM, zoom: 2 } }]) {
    assert.equal(hasUnsavedPanel({ ...empty, ...extra }), true)
  }
})

test('HTML de outra versão é rejeitado sem remover o documento offline ativo', async () => {
  const keys = new Set(['index-v1', 'index-v2'])
  const cacheStorage = { open: async () => ({ delete: async (key) => keys.delete(key) }) }
  const precache = { strategy: { cacheName: 'app' }, getCacheKeyForURL: () => 'index-v2',
    matchPrecache: async () => new Response('<meta name="application-version" content="v1">') }
  await assert.rejects(verifyUpdateDocument(precache, 'v2', cacheStorage), /mesma versão/)
  assert.deepEqual([...keys], ['index-v1'])
  precache.matchPrecache = async () => new Response('<meta content="v2" name="application-version">')
  await verifyUpdateDocument(precache, 'v2', cacheStorage)
})

async function gateScenario(answers, secondIds = answers.map((_, i) => String(i))) {
  let listCalls = 0, activated = 0
  const messages = []
  const result = await coordinateUpdate({ version: 'v2', requestId: 'request',
    listClients: async () => (++listCalls === 1 ? answers.map((_, i) => String(i)) : secondIds).map((id) => ({ id })),
    ask: async (client) => answers[Number(client.id)],
    notify: async (client, message) => { messages.push([client.id, message.type]) },
    activate: async () => { activated++; assert.ok(messages.every(([, type]) => type === PWA_MESSAGES.commit)) },
  })
  return { result, activated, messages }
}
test('worker só ativa depois de todas as janelas confirmarem e bloquearem a edição', async () => {
  const result = await gateScenario([{ ready: true }, { ready: true }])
  assert.equal(result.result.status, 'activating'); assert.equal(result.activated, 1)
  assert.deepEqual(result.messages, [['0', PWA_MESSAGES.commit], ['1', PWA_MESSAGES.commit]])
})
test('janela em edição ou sem resposta impede ativação e libera as demais', async () => {
  for (const blocked of [{ ready: false }, null]) {
    const result = await gateScenario([{ ready: true }, blocked])
    assert.equal(result.result.status, 'blocked'); assert.equal(result.activated, 0)
    assert.deepEqual(result.messages, [['0', PWA_MESSAGES.abort], ['1', PWA_MESSAGES.abort]])
  }
})
test('janela nova durante preparação bloqueia; janela fechada deixa de bloquear', async () => {
  assert.equal((await gateScenario([{ ready: true }], ['0', 'new'])).result.status, 'blocked')
  assert.equal((await gateScenario([{ ready: true }, null], ['0'])).result.status, 'activating')
})
test('falha de ativação libera todas as interfaces preparadas', async () => {
  const messages = []
  await assert.rejects(coordinateUpdate({ version: 'v2', requestId: 'request',
    listClients: async () => [{ id: '0' }], ask: async () => ({ ready: true }),
    notify: async (_, message) => { messages.push(message.type) }, activate: async () => { throw new Error('Falha') },
  }))
  assert.deepEqual(messages, [PWA_MESSAGES.commit, PWA_MESSAGES.abort])
})

function fixture({ editing = false, busy = false, waiting = true } = {}) {
  const win = new EventTarget(), doc = Object.assign(new EventTarget(), { visibilityState: 'visible' })
  const sw = new EventTarget(), registration = new EventTarget(), entries = new Map(), revision = {}
  const calls = { checks: 0, registrations: 0, applies: 0, reloads: 0 }
  const oldWorker = { version: 'v1' }, nextWorker = { version: 'v2' }
  let registerFails = false
  Object.assign(win, { setInterval: () => 1, clearInterval() {}, setTimeout,
    sessionStorage: { getItem: (key) => entries.get(key), setItem: (key, value) => entries.set(key, value) } })
  Object.assign(registration, { waiting: waiting ? nextWorker : null, update: async () => { calls.checks++ } })
  Object.assign(sw, { controller: oldWorker, register: async (url, options) => {
    calls.registrations++; assert.equal(url, 'https://test.invalid/painel/sw.js'); assert.equal(options.updateViaCache, 'none')
    if (registerFails) throw new Error('Sem rede')
    return registration
  } })
  const nav = { onLine: true, serviceWorker: sw }
  const message = (data) => {
    let answer
    const event = new Event('message')
    Object.assign(event, { data, ports: [{ postMessage: (value) => { answer = value } }] })
    sw.dispatchEvent(event)
    return answer
  }
  const options = { version: 'v1', scope: 'https://test.invalid/painel/', win, doc, nav,
    reload: () => { calls.reloads++ }, request: async (worker, data) => {
      if (data.type === PWA_MESSAGES.version) return { version: worker.version }
      calls.applies++
      const protocol = { version: worker.version, requestId: data.requestId }
      const answer = message({ ...protocol, type: PWA_MESSAGES.prepare })
      if (!answer?.ready) { message({ ...protocol, type: PWA_MESSAGES.abort }); return { status: 'blocked' } }
      message({ ...protocol, type: PWA_MESSAGES.commit })
      registration.waiting = null; sw.controller = nextWorker
      sw.dispatchEvent(new Event('controllerchange'))
      return { status: 'activating' }
    } }
  const manager = createPwaUpdateManager(options)
  const activity = (extra = {}) => manager.setActivity({ editing, busy, revision, ...extra })
  activity()
  return { manager, calls, win, doc, nav, registration, sw, options, activity, message, setRegisterFails(value) { registerFails = value } }
}
const flush = () => new Promise((resolve) => setImmediate(resolve))

test('atualiza automaticamente sem edição, com um único recarregamento e caminho de subpasta', async () => {
  const f = fixture()
  try {
    await f.manager.start(); await flush()
    assert.equal(f.calls.applies, 1); assert.equal(f.calls.reloads, 1)
    f.sw.dispatchEvent(new Event('controllerchange')); await flush()
    assert.equal(f.calls.reloads, 1)
    f.manager.stop()
    const stalePage = createPwaUpdateManager(f.options)
    stalePage.setActivity({ editing: false, busy: false, revision: {} })
    await stalePage.start(); await flush()
    assert.equal(f.calls.reloads, 1)
    assert.match(stalePage.getSnapshot().error, /sincronizada/)
    stalePage.stop()
  } finally { f.manager.stop() }
})
test('edição mantém a versão atual; Depois adia e só consentimento permite atualizar', async () => {
  const f = fixture({ editing: true })
  try {
    await f.manager.start()
    assert.equal(f.manager.getSnapshot().available, true)
    assert.equal(f.calls.applies, 0); assert.equal(f.calls.reloads, 0)
    f.manager.dismiss(); assert.equal(f.manager.getSnapshot().dismissed, true)
    f.win.dispatchEvent(new Event('focus')); await flush()
    assert.equal(f.manager.getSnapshot().dismissed, false)
    await f.manager.approveAndApply(); await flush()
    assert.equal(f.calls.reloads, 1)
  } finally { f.manager.stop() }
})
test('confirmação não interrompe uma exportação e perde validade ao editar novamente', async () => {
  const f = fixture({ editing: true, busy: true })
  try {
    await f.manager.start(); await f.manager.approveAndApply()
    assert.equal(f.calls.applies, 0)
    f.activity({ busy: false, revision: {} }); await flush()
    assert.equal(f.calls.applies, 0)
    await f.manager.approveAndApply(); await flush()
    assert.equal(f.calls.reloads, 1)
  } finally { f.manager.stop() }
})
test('verifica ao abrir, retornar ao primeiro plano e reconectar; não faz rede offline/oculto', async () => {
  const f = fixture({ waiting: false })
  try {
    await f.manager.start(); assert.equal(f.calls.checks, 1)
    for (const type of ['focus', 'pageshow', 'online']) { f.win.dispatchEvent(new Event(type)); await flush() }
    f.doc.dispatchEvent(new Event('visibilitychange')); await flush()
    assert.equal(f.calls.checks, 5)
    f.doc.visibilityState = 'hidden'; f.doc.dispatchEvent(new Event('visibilitychange')); await flush()
    f.nav.onLine = false; f.doc.visibilityState = 'visible'; f.win.dispatchEvent(new Event('online')); await flush()
    assert.equal(f.calls.checks, 5)
    f.nav.onLine = true; f.win.dispatchEvent(new Event('online')); await flush()
    assert.equal(f.calls.checks, 6)
  } finally { f.manager.stop() }
})
test('falha temporária no registro é recuperada ao reconectar', async () => {
  const f = fixture({ waiting: false })
  try {
    f.setRegisterFails(true); await f.manager.start()
    assert.equal(f.calls.registrations, 1)
    f.setRegisterFails(false); f.win.dispatchEvent(new Event('online')); await flush()
    assert.equal(f.calls.registrations, 2); assert.equal(f.calls.checks, 1)
  } finally { f.manager.stop() }
})
test('avisa antes de sair com trabalho não salvo e não avisa numa sessão vazia', async () => {
  const f = fixture({ editing: true, waiting: false })
  try {
    await f.manager.start()
    const dirty = new Event('beforeunload', { cancelable: true })
    Object.defineProperty(dirty, 'returnValue', { value: '', writable: true })
    f.win.dispatchEvent(dirty); assert.equal(dirty.defaultPrevented, true)
    f.activity({ editing: false, revision: {} })
    const clean = new Event('beforeunload', { cancelable: true })
    f.win.dispatchEvent(clean); assert.equal(clean.defaultPrevented, false)
  } finally { f.manager.stop() }
})
