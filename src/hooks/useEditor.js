import { useReducer } from 'react'
import { DEFAULT_PANEL, DEFAULT_PRINT, DEFAULT_TRANSFORM } from '../constants/settings.js'

function reducer(state, action) {
  if (action.type === 'panel') {
    const panel = { ...state.panel, ...action.value }
    if (['circle', 'square'].includes(panel.shape)) panel.height = panel.width
    return { ...state, panel }
  }
  if (action.type === 'print') return { ...state, print: { ...state.print, ...action.value } }
  if (action.type === 'transform') return { ...state, transform: { ...state.transform, ...action.value } }
  if (action.type === 'reset') return { ...state, transform: { ...DEFAULT_TRANSFORM } }
  return state
}
export function useEditor() {
  const [state, dispatch] = useReducer(reducer, { panel: { ...DEFAULT_PANEL }, print: { ...DEFAULT_PRINT }, transform: { ...DEFAULT_TRANSFORM } })
  return { ...state, setPanel: (value) => dispatch({ type: 'panel', value }),
    setPrint: (value) => dispatch({ type: 'print', value }), setTransform: (value) => dispatch({ type: 'transform', value }),
    reset: () => dispatch({ type: 'reset' }) }
}
