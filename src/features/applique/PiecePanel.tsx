import { newId } from '../../data/records'
import {
  changePieces,
  duplicatePieces,
  piecesBounds,
  removePieces,
  transformInPlace,
} from '../../domain/applique'
import { boundsSize, rotateBy, scaleBy, type Transform } from '../../domain/paths'
import type { AppliqueDesign, AppliquePiece } from '../../domain/types'
import { Button } from '../../ui/Button'
import { InchesField } from '../../ui/InchesField'
import { FlipIcon } from '../../ui/icons'
import { TextField } from '../../ui/TextField'

type PiecePanelProps = {
  pieces: AppliquePiece[]
  change: (edit: (design: AppliqueDesign) => AppliqueDesign) => void
  design: AppliqueDesign
  onSelect: (ids: string[]) => void
}

const turns = [-15, -1, 1, 15]

export function PiecePanel({ pieces, change, design, onSelect }: PiecePanelProps) {
  const ids = pieces.map((piece) => piece.id)
  const single = pieces.length === 1 ? pieces[0]! : null
  const { width, height } = boundsSize(piecesBounds(pieces))
  const isGrouped =
    pieces.length > 1 &&
    pieces.every((piece) => piece.groupId && piece.groupId === pieces[0]!.groupId)

  const transform = (step: Transform) => change((current) => transformInPlace(current, ids, step))

  const duplicate = () => {
    const copy = duplicatePieces(design, ids, newId)
    change(() => copy.design)
    onSelect(copy.ids)
  }

  return (
    <section aria-label="Selected piece" className="flex flex-col gap-3">
      {single ? (
        <TextField
          label="Name"
          value={single.name}
          maxLength={40}
          onChange={(event) => {
            const name = event.target.value
            change((current) => changePieces(current, ids, { name }))
          }}
        />
      ) : (
        <p className="font-semibold">{pieces.length} pieces selected</p>
      )}
      <div className="grid grid-cols-2 gap-3">
        <InchesField
          label="Width"
          value={width}
          min={0.25}
          max={120}
          onChange={(wanted) => transform(scaleBy(wanted / width))}
        />
        <InchesField
          label="Height"
          value={height}
          min={0.25}
          max={120}
          onChange={(wanted) => transform(scaleBy(wanted / height))}
        />
      </div>
      <div role="group" aria-label="Turn" className="grid grid-cols-4 gap-1.5">
        {turns.map((degrees) => (
          <Button
            key={degrees}
            className="px-1"
            aria-label={`Turn ${Math.abs(degrees)}° ${degrees < 0 ? 'left' : 'right'}`}
            onClick={() => transform(rotateBy(degrees))}
          >
            {degrees > 0 ? `+${degrees}°` : `−${-degrees}°`}
          </Button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-1.5">
        <Button className="px-2" onClick={() => transform(scaleBy(-1, 1))}>
          <FlipIcon />
          Mirror
        </Button>
        <Button className="px-2" onClick={duplicate}>
          Duplicate
        </Button>
        {pieces.length > 1 && (
          <Button
            className="px-2"
            onClick={() =>
              change((current) =>
                changePieces(current, ids, { groupId: isGrouped ? null : newId() }),
              )
            }
          >
            {isGrouped ? 'Ungroup' : 'Group'}
          </Button>
        )}
        {single && single.holes.length > 0 && (
          <Button
            className="px-2"
            onClick={() => change((current) => changePieces(current, ids, { holes: [] }))}
          >
            Fill holes
          </Button>
        )}
        <Button
          className="px-2"
          tone="danger"
          onClick={() => change((current) => removePieces(current, ids))}
        >
          Delete
        </Button>
      </div>
    </section>
  )
}
