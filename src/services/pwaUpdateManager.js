import { PWA_MESSAGES, requestReply } from '../utils/pwaProtocol.js'

export function createPwaUpdateManager({ version, scope, win, doc, nav, enabled = true, request = requestReply, reload = () => win.location.reload() }) {
  const listeners = new Set(), observedWorkers = new WeakSet()
  let snapshot = { available: false, dismissed: false, applying: false, blocked: false, error: '', editing: false, busy: false, online: nav.onLine !== false }
  let registration, waiting, waitingVersion, initialized = false, revision, approvedRevision, approvedVersion
  let started = false, registerPromise, checkPromise, applyPromise, interval, lockId, authorizedReload = false, reloading = false, activeNewVersion, sequence = 0
  const sw = nav.serviceWorker
  const publish = (change) => {
    if (!Object.entries(change).some(([key, value]) => snapshot[key] !== value)) return
    snapshot = { ...snapshot, ...change }; listeners.forEach((listener) => listener())
  }
  const consented = (target) => approvedVersion === target && approvedRevision === revision
  const safe = (target) => initialized && !snapshot.busy && (!snapshot.editing || consented(target))
  const announce = (target) => {
    const changed = waitingVersion !== target
    waitingVersion = target
    publish({ available: true, ...(changed ? { dismissed: false, blocked: false, error: '' } : {}) })
  }
  const beforeUnload = (event) => {
    if (!snapshot.editing || authorizedReload) return
    event.preventDefault(); event.returnValue = ''
  }
  function reloadOnce(target) {
    if (reloading) return
    const key = `painele-update:${scope}`
    try {
      if (win.sessionStorage.getItem(key) === target) {
        publish({ applying: false, error: 'A nova versão ainda está sendo sincronizada. Feche e reabra o Painelê para tentar novamente.' })
        return
      }
      win.sessionStorage.setItem(key, target)
    } catch { /* Some private browsing modes disable sessionStorage; the in-memory guard still applies. */ }
    authorizedReload = true; reloading = true
    reload()
  }
  async function controllerChanged() {
    if (!sw.controller) return
    const answer = await request(sw.controller, { type: PWA_MESSAGES.version })
    if (!answer?.version) return
    if (answer.version === version) {
      if (registration?.waiting || registration?.installing) return
      lockId = null; waiting = null; activeNewVersion = null
      publish({ available: false, applying: false, blocked: false })
      return
    }
    activeNewVersion = answer.version
    if (authorizedReload || safe(answer.version)) reloadOnce(answer.version)
    else { announce(answer.version); publish({ applying: false }) }
  }
  function workerMessage(event) {
    const message = event.data, port = event.ports?.[0]
    if (!Object.values(PWA_MESSAGES).includes(message?.type)) return
    if (message.type === PWA_MESSAGES.prepare) {
      announce(message.version)
      const ready = safe(message.version)
      if (ready) { lockId = message.requestId; publish({ applying: true, error: '', blocked: false }) }
      port?.postMessage({ ready })
    } else if (message.type === PWA_MESSAGES.abort) {
      if (lockId === message.requestId) { lockId = null; authorizedReload = false }
      publish({ applying: false, blocked: true })
    } else if (message.type === PWA_MESSAGES.commit && lockId === message.requestId) {
      authorizedReload = true
      publish({ applying: true })
    }
  }
  async function apply() {
    if (applyPromise || !waitingVersion || !safe(waitingVersion) || nav.onLine === false) return applyPromise
    if (activeNewVersion) { reloadOnce(activeNewVersion); return }
    if (!registration?.waiting) return
    publish({ applying: true, blocked: false, error: '' })
    const target = registration.waiting
    applyPromise = (async () => {
      const answer = await request(target, { type: PWA_MESSAGES.apply, requestId: `${version}:${++sequence}:${Date.now()}` }, 10000)
      if (reloading) return
      if (answer?.status === 'blocked') publish({ applying: false, blocked: true })
      else if (answer?.status !== 'activating') {
        lockId = null; authorizedReload = false
        publish({ applying: false, error: 'Não foi possível concluir a atualização. Sua edição foi mantida. Tente novamente quando estiver conectado.' })
      }
    })().finally(() => { applyPromise = null })
    return applyPromise
  }
  async function discoverWaiting() {
    const worker = registration?.waiting
    if (!worker) return
    if (worker !== waiting || !waitingVersion) {
      waiting = worker
      const answer = await request(worker, { type: PWA_MESSAGES.version })
      if (worker !== registration?.waiting || !answer?.version) return
      announce(answer.version)
    }
    await apply()
  }
  function observeInstalling() {
    const worker = registration?.installing
    if (!worker || observedWorkers.has(worker)) return
    observedWorkers.add(worker)
    worker.addEventListener('statechange', () => {
      if (worker.state === 'installed') win.setTimeout(() => { void discoverWaiting() }, 0)
    })
  }
  async function registerWorker() {
    if (registration) return registration
    if (registerPromise) return registerPromise
    registerPromise = sw.register(new URL('sw.js', scope).href, { scope, updateViaCache: 'none' }).then((result) => {
      registration = result
      registration.addEventListener('updatefound', observeInstalling)
      observeInstalling()
      return result
    }).finally(() => { registerPromise = null })
    return registerPromise
  }
  async function check() {
    if (!enabled || !started || nav.onLine === false || doc.visibilityState === 'hidden') return
    if (checkPromise) return checkPromise
    checkPromise = (async () => {
      try { await registerWorker(); await registration.update() } catch { /* Keep using the complete offline version if the network fails. */ }
      observeInstalling()
      await discoverWaiting()
    })().finally(() => { checkPromise = null })
    return checkPromise
  }
  const resume = () => {
    if (doc.visibilityState === 'hidden') return
    publish({ online: nav.onLine !== false, dismissed: false })
    void check().then(() => {
      if (!snapshot.applying && !registration?.waiting && !registration?.installing) void controllerChanged()
    })
  }
  const offline = () => publish({ online: false })
  const manager = {
    getSnapshot: () => snapshot,
    subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener) },
    setActivity(activity) {
      if (revision !== activity.revision) { approvedRevision = undefined; approvedVersion = undefined }
      revision = activity.revision; initialized = true
      publish({ editing: activity.editing, busy: activity.busy })
      if (started && activity.editing) win.addEventListener('beforeunload', beforeUnload)
      else win.removeEventListener('beforeunload', beforeUnload)
      void apply()
    },
    suspendActivity() { initialized = false },
    dismiss() { publish({ dismissed: true }) },
    approveAndApply() {
      approvedRevision = revision; approvedVersion = waitingVersion
      return apply()
    },
    check,
    async start() {
      if (started || !enabled || !sw) return
      started = true
      sw.addEventListener('message', workerMessage); sw.addEventListener('controllerchange', controllerChanged)
      if (snapshot.editing) win.addEventListener('beforeunload', beforeUnload)
      win.addEventListener('online', resume); win.addEventListener('offline', offline)
      win.addEventListener('focus', resume); win.addEventListener('pageshow', resume)
      doc.addEventListener('visibilitychange', resume)
      interval = win.setInterval(() => { void check() }, 5 * 60 * 1000)
      try {
        await check()
        // Covers a restored old document whose controller changed while the page was suspended.
        if (!snapshot.applying && !registration?.waiting && !registration?.installing) await controllerChanged()
      } catch { /* Registration can be unavailable on a first visit without internet. */ }
    },
    stop() {
      started = false; win.clearInterval(interval)
      sw?.removeEventListener('message', workerMessage); sw?.removeEventListener('controllerchange', controllerChanged)
      win.removeEventListener('beforeunload', beforeUnload)
      win.removeEventListener('online', resume); win.removeEventListener('offline', offline)
      win.removeEventListener('focus', resume); win.removeEventListener('pageshow', resume)
      doc.removeEventListener('visibilitychange', resume)
      registration?.removeEventListener('updatefound', observeInstalling)
    },
  }
  return manager
}
