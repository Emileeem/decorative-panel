import { DEFAULT_PANEL, DEFAULT_PRINT, DEFAULT_TRANSFORM } from '../constants/settings.js'

export function hasUnsavedPanel(session) {
  return Boolean(session.source || session.pending || session.importing || session.generating
    || JSON.stringify(session.panel) !== JSON.stringify(DEFAULT_PANEL)
    || JSON.stringify(session.print) !== JSON.stringify(DEFAULT_PRINT)
    || JSON.stringify(session.transform) !== JSON.stringify(DEFAULT_TRANSFORM))
}
