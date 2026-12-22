export const PWA_MESSAGES = {
  version: 'PAINELE_GET_VERSION',
  apply: 'PAINELE_APPLY_UPDATE',
  prepare: 'PAINELE_PREPARE_UPDATE',
  abort: 'PAINELE_ABORT_UPDATE',
  commit: 'PAINELE_COMMIT_UPDATE',
}

export function requestReply(target, message, timeoutMs = 5000) {
  return new Promise((resolve) => {
    const channel = new MessageChannel()
    const finish = (answer) => {
      clearTimeout(timer)
      channel.port1.close(); channel.port2.close()
      resolve(answer)
    }
    const timer = setTimeout(() => finish(null), timeoutMs)
    channel.port1.onmessage = (event) => finish(event.data)
    channel.port1.onmessageerror = () => finish(null)
    try { target.postMessage(message, [channel.port2]) } catch { finish(null) }
  })
}
