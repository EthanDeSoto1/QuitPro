import { useState } from 'react'
import { Stepper } from '../../ui/Stepper'
import { TextField } from '../../ui/TextField'
import { MAX_BLOCKS } from './useBlockGuide'

type QuantityFieldProps = { quantity: number; onChange: (quantity: number) => void }

export function QuantityField({ quantity, onChange }: QuantityFieldProps) {
  const [typed, setTyped] = useState<string | null>(null)

  const finishTyping = () => {
    const amount = Math.round(Number(typed))
    if (typed && amount >= 1) onChange(Math.min(amount, MAX_BLOCKS))
    setTyped(null)
  }

  return (
    <div className="flex flex-wrap items-end gap-4">
      <Stepper
        label="Blocks to make"
        value={String(quantity)}
        onLess={quantity > 1 ? () => onChange(quantity - 1) : null}
        onMore={quantity < MAX_BLOCKS ? () => onChange(quantity + 1) : null}
      />
      <TextField
        label="Or type a number"
        className="w-40 text-sm"
        inputMode="numeric"
        value={typed ?? ''}
        placeholder={String(quantity)}
        onChange={(event) => setTyped(event.target.value.replace(/\D/g, ''))}
        onBlur={finishTyping}
        onKeyDown={(event) => {
          if (event.key === 'Enter') event.currentTarget.blur()
        }}
      />
    </div>
  )
}
