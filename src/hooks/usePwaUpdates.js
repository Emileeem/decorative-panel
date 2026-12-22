import { useLayoutEffect, useSyncExternalStore } from 'react'
import { pwaUpdates } from '../services/pwaUpdates.js'
import { hasUnsavedPanel } from '../utils/editingSession.js'

export function usePwaUpdates(session) {
  const state = useSyncExternalStore(pwaUpdates.subscribe, pwaUpdates.getSnapshot)
  useLayoutEffect(() => {
    pwaUpdates.setActivity({ editing: hasUnsavedPanel(session), busy: session.importing || session.generating, revision: session })
    return () => pwaUpdates.suspendActivity()
  }, [session])
  return { ...state, dismiss: pwaUpdates.dismiss, apply: pwaUpdates.approveAndApply }
}
