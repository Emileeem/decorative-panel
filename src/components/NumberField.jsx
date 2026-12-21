import { useState } from 'react'
import { TextField, InputAdornment } from '@mui/material'

export default function NumberField({ label, value, onChange, min = 0, max = 10000, unit, ...props }) {
  const [draft, setDraft] = useState(null)
  const parsed = Number(String(draft ?? value).replace(',', '.'))
  const valid = String(draft ?? value).trim() !== '' && Number.isFinite(parsed) && parsed >= min && parsed <= max
  return <TextField {...props} label={label} size="small" fullWidth value={draft ?? String(value).replace('.', ',')}
    error={!valid} helperText={!valid ? `Informe de ${min} a ${max} ${unit || ''}.` : undefined}
    onChange={(event) => {
      const text = event.target.value
      setDraft(text)
      const number = Number(text.replace(',', '.'))
      if (text.trim() && Number.isFinite(number) && number >= min && number <= max) onChange(number)
    }}
    onBlur={() => setDraft(null)}
    slotProps={{ htmlInput: { inputMode: 'decimal', 'aria-label': label }, input: { endAdornment: unit ? <InputAdornment position="end">{unit}</InputAdornment> : undefined } }} />
}
