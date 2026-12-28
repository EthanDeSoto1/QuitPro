import type { ReactNode } from 'react'
import { useNavigate } from 'react-router'
import {
  changePlacement,
  type Designs,
  type HasApplique,
  movePlacementLayer,
  removePlacement,
} from '../../domain/applique'
import type { Point } from '../../domain/pieces'
import type { AppliqueDesign, AppliquePlacement } from '../../domain/types'
import { Button } from '../../ui/Button'
import { InchesField } from '../../ui/InchesField'
import { FlipIcon } from '../../ui/icons'
import { DesignPicture } from './DesignPicture'

type PlacementPanelProps<T extends HasApplique> = {
  designs: Designs
  chosen: AppliquePlacement | null
  middle: Point
  change: (edit: (parent: T) => T) => void
  onAdd: (design: AppliqueDesign) => void
  onLeave: () => Promise<void>
  fabricFields: ReactNode
}

const turns = [-15, -1, 1, 15]

export function PlacementPanel<T extends HasApplique>(props: PlacementPanelProps<T>) {
  const { designs, chosen, middle, change, onAdd, onLeave, fabricFields } = props
  const navigate = useNavigate()
  const choices = [...designs.values()]
    .filter((design) => design.deletedAt === null && design.pieces.length > 0)
    .sort((a, b) => a.name.localeCompare(b.name))
  const design = chosen && designs.get(chosen.designId)

  const openPrint = async () => {
    if (!chosen) return
    await onLeave()
    const flipped = chosen.flipped ? '&flipped=yes' : ''
    await navigate(`/applique/${chosen.designId}/print?scale=${chosen.scale}${flipped}`)
  }

  return (
    <div className="flex flex-col gap-4">
      {chosen && design ? (
        <section aria-label="Selected appliqué" className="flex flex-col gap-3">
          <h2 className="text-2xl">{design.name || 'Unnamed design'}</h2>
          <InchesField
            label="Design width"
            value={design.width * chosen.scale}
            min={0.5}
            max={200}
            onChange={(width) =>
              change((parent) => changePlacement(parent, chosen.id, { scale: width / design.width }))
            }
          />
          <div role="group" aria-label="Turn" className="grid grid-cols-4 gap-1.5">
            {turns.map((degrees) => (
              <Button
                key={degrees}
                className="px-1"
                aria-label={`Turn ${Math.abs(degrees)}° ${degrees < 0 ? 'left' : 'right'}`}
                onClick={() =>
                  change((parent) =>
                    changePlacement(parent, chosen.id, {
                      rotation: (chosen.rotation + degrees + 360) % 360,
                    }),
                  )
                }
              >
                {degrees > 0 ? `+${degrees}°` : `−${-degrees}°`}
              </Button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            <Button
              className="px-2"
              onClick={() =>
                change((parent) =>
                  changePlacement(parent, chosen.id, { flipped: !chosen.flipped }),
                )
              }
            >
              <FlipIcon />
              Mirror
            </Button>
            <Button
              className="px-2"
              onClick={() => change((parent) => changePlacement(parent, chosen.id, middle))}
            >
              Center it
            </Button>
            <Button
              className="px-2"
              onClick={() => change((parent) => movePlacementLayer(parent, chosen.id, 1))}
            >
              Up
            </Button>
            <Button
              className="px-2"
              onClick={() => change((parent) => movePlacementLayer(parent, chosen.id, -1))}
            >
              Down
            </Button>
            <Button className="px-2" onClick={() => void openPrint()}>
              Print templates
            </Button>
            <Button
              className="px-2"
              tone="danger"
              onClick={() => change((parent) => removePlacement(parent, chosen.id))}
            >
              Remove
            </Button>
          </div>
          {fabricFields}
        </section>
      ) : (
        <p className="text-sm">
          Add a design below, then drag it into place. Tap one that is already there to change it.
        </p>
      )}

      <section>
        <h2 className="text-2xl">Add a design</h2>
        {choices.length === 0 && (
          <p className="text-sm">Draw one in the Appliqué tab first, and it will show here.</p>
        )}
        <div
          role="group"
          aria-label="Designs to add"
          className="mt-2 grid grid-cols-[repeat(auto-fill,minmax(5.5rem,1fr))] gap-2"
        >
          {choices.map((choice) => (
            <button
              key={choice.id}
              type="button"
              className="flex flex-col rounded-xl border border-ink/30 bg-white p-1.5 text-left text-sm font-semibold"
              onClick={() => onAdd(choice)}
            >
              <DesignPicture design={choice} />
              <span className="mt-1 line-clamp-2 break-words">
                {choice.name || 'Unnamed design'}
              </span>
            </button>
          ))}
        </div>
      </section>
    </div>
  )
}
