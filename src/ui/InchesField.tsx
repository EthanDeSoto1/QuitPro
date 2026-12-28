import { useState } from 'react'
import { formatDecimalInches, readInches } from '../domain/units'
import { TextField } from './TextField'

type InchesFieldProps = {
  label: string
  value: number | null
  placeholder?: string
  min: number
  max: number
  onChange: (value: number) => void
}

export function InchesField({ label, value, placeholder, min, max, onChange }: InchesFieldProps) {
  const [typed, setTyped] = useState<string | null>(null)

  const finish = () => {
    const size = typed === null ? null : readInches(typed)
    setTyped(null)
    if (size === null) return
    const allowed = Math.min(max, Math.max(min, size))
    if (value === null || Math.abs(allowed - value) > 0.001) onChange(allowed)
  }

  return (
    <TextField
      label={label}
      inputMode="decimal"
      placeholder={placeholder}
      value={typed ?? (value === null ? '' : formatDecimalInches(value))}
      onFocus={(event) => event.target.select()}
      onChange={(event) => setTyped(event.target.value)}
      onBlur={finish}
      onKeyDown={(event) => {
        if (event.key === 'Enter') event.currentTarget.blur()
      }}
    />
  )
}
