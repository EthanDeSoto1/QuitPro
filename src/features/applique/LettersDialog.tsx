import { useState } from 'react'
import { hasLetter, MOST_LETTERS } from '../../domain/appliqueShapes'
import { Button } from '../../ui/Button'
import { Dialog } from '../../ui/Dialog'
import { InchesField } from '../../ui/InchesField'
import { TextField } from '../../ui/TextField'

type LettersDialogProps = {
  onAdd: (text: string, height: number) => void
  onClose: () => void
}

export function LettersDialog({ onAdd, onClose }: LettersDialogProps) {
  const [text, setText] = useState('')
  const [height, setHeight] = useState(3)
  const missing = [...new Set([...text].filter((letter) => !hasLetter(letter)))]

  return (
    <Dialog title="Add letters" onClose={onClose}>
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          label="Letters and numbers"
          value={text}
          maxLength={MOST_LETTERS}
          autoCapitalize="words"
          onChange={(event) => setText(event.target.value)}
        />
        <InchesField
          label="Height of a capital"
          value={height}
          min={0.5}
          max={24}
          onChange={setHeight}
        />
      </div>
      {missing.length > 0 && (
        <p className="mt-3">There is no shape for {missing.join(' ')}, so it will be left out.</p>
      )}
      <div className="mt-6 flex justify-end">
        <Button
          tone="confirm"
          disabled={![...text].some((letter) => letter !== ' ' && hasLetter(letter))}
          onClick={() => onAdd(text, height)}
        >
          Add letters
        </Button>
      </div>
    </Dialog>
  )
}
