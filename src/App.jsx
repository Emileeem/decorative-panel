import { CssBaseline, ThemeProvider, createTheme } from '@mui/material'
import PanelStudio from './pages/PanelStudio.jsx'
import './App.css'

const theme = createTheme({
  palette: { mode: 'light', primary: { main: '#8260ad', dark: '#64448d', light: '#eee6f6' }, background: { default: '#f8f7fa', paper: '#ffffff' }, text: { primary: '#302b3a', secondary: '#817b8a' }, success: { main: '#557863' } },
  typography: { fontFamily: "'Segoe UI', -apple-system, BlinkMacSystemFont, sans-serif", fontSize: 14, body1: { fontSize: 16 }, body2: { fontSize: 14 }, button: { textTransform: 'none', fontWeight: 600 } },
  shape: { borderRadius: 10 },
  components: {
    MuiButton: { defaultProps: { disableElevation: true }, styleOverrides: { root: { borderRadius: 9 }, containedPrimary: { backgroundColor: '#8260ad', '&:hover': { backgroundColor: '#6c4b97' } } } },
    MuiOutlinedInput: { styleOverrides: { root: { fontSize: 14, background: '#fff', '& .MuiOutlinedInput-notchedOutline': { borderColor: '#e3dfe9' } } } },
    MuiInputLabel: { styleOverrides: { root: { fontSize: 14 } } },
    MuiTab: { styleOverrides: { root: { minHeight: 63, textTransform: 'none', fontWeight: 600, fontSize: 14 } } },
    MuiDialog: { styleOverrides: { paper: { borderRadius: 18 } } },
    MuiAlert: { styleOverrides: { root: { borderRadius: 10, marginBottom: 14 } } },
  },
})
export default function App() { return <ThemeProvider theme={theme}><CssBaseline /><PanelStudio /></ThemeProvider> }
