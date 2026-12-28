import { useState } from 'react'
import { piecePath, piecesBounds } from '../../domain/applique'
import { makeLetters, MOST_LETTERS } from '../../domain/appliqueShapes'
import { hasLetter, type LetterStyle, letterStyles } from '../../domain/letterStyles'
import { boundsSize } from '../../domain/paths'
import { formatInches } from '../../domain/units'
import { Button } from '../../ui/Button'
import { Dialog } from '../../ui/Dialog'
import { InchesField } from '../../ui/InchesField'
import { TextField } from '../../ui/TextField'

type LettersDialogProps = {
  startStyle: LetterStyle
  onAdd: (text: string, style: LetterStyle, height: number) => void
  onClose: () => void
}

const SAMPLE = 'Abc'

function StylePreview({ text, style }: { text: string; style: LetterStyle }) {
  const pieces = makeLetters(text, style, 1, { x: 0, y: 0 }, 'A', () => 'preview')
  const { left, top, ...edges } = piecesBounds(pieces)
  const { width, height } = boundsSize({ left, top, ...edges })
  return (
    <svg
      viewBox={`${left} ${top} ${width} ${height}`}
      aria-hidden="true"
      className="block h-12 w-full"
    >
      {pieces.map((piece, index) => (
        <path key={index} d={piecePath(piece)} fillRule="evenodd" fill="currentColor" />
      ))}
    </svg>
  )
}

export function LettersDialog({ startStyle, onAdd, onClose }: LettersDialogProps) {
  const [text, setText] = useState('')
  const [height, setHeight] = useState(3)
  const [style, setStyle] = useState(startStyle)
  const missing = [...new Set([...text].filter((letter) => !hasLetter(letter)))]
  const hasLetters = [...text].some((letter) => letter !== ' ' && hasLetter(letter))
  const smallest = formatInches(style.smallestHeight * 8)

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
      <div
        role="group"
        aria-label="Font"
        className="mt-5 grid grid-cols-[repeat(auto-fill,minmax(6.5rem,1fr))] gap-2"
      >
        {letterStyles.map((option) => {
          const isChosen = option.name === style.name
          return (
            <button
              key={option.name}
              type="button"
              aria-pressed={isChosen}
              className={`rounded-xl border p-3 text-center font-semibold ${
                isChosen ? 'border-rose bg-[#f6e3e0] ring-2 ring-rose' : 'border-ink/30 bg-white'
              }`}
              onClick={() => setStyle(option)}
            >
              <StylePreview text={hasLetters ? text : SAMPLE} style={option} />
              <span className="mt-2 block">{option.name}</span>
            </button>
          )
        })}
      </div>
      <p className="mt-3" role="status">
        {height < style.smallestHeight
          ? `${style.name} has thin parts at this size. ${smallest} or taller is easier to cut and sew.`
          : ''}
      </p>
      <div className="mt-4 flex justify-end">
        <Button
          tone="confirm"
          disabled={!hasLetters}
          onClick={() => onAdd(text, style, height)}
        >
          Add letters
        </Button>
      </div>
    </Dialog>
  )
}
