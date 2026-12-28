import { moveLayers, withGroups } from '../../domain/applique'
import type { AppliqueDesign } from '../../domain/types'
import { Button } from '../../ui/Button'
import { FabricSwatch } from '../fabric/FabricSwatch'

type LayerListProps = {
  design: AppliqueDesign
  selectedIds: string[]
  onSelect: (ids: string[]) => void
  change: (edit: (design: AppliqueDesign) => AppliqueDesign) => void
}

export function LayerList({ design, selectedIds, onSelect, change }: LayerListProps) {
  const topFirst = [...design.pieces].reverse()
  const colors = new Map(design.slots.map((slot) => [slot.id, slot.color]))
  const move = (direction: 'up' | 'down') =>
    change((current) => moveLayers(current, selectedIds, direction))

  return (
    <section>
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-2xl">Layers</h2>
        <div className="flex gap-1.5">
          <Button disabled={selectedIds.length === 0} onClick={() => move('up')}>
            Up
          </Button>
          <Button disabled={selectedIds.length === 0} onClick={() => move('down')}>
            Down
          </Button>
        </div>
      </div>
      <p className="text-sm">The top of the list is the top of the design.</p>
      <ul aria-label="Layers" className="mt-2 grid gap-1.5">
        {topFirst.map((piece) => (
          <li key={piece.id}>
            <Button
              isSelected={selectedIds.includes(piece.id)}
              className="w-full !justify-start px-2"
              onClick={() => onSelect(withGroups(design.pieces, [piece.id]))}
            >
              <FabricSwatch color={colors.get(piece.slotId)} />
              <span className="truncate">{piece.name || 'Unnamed piece'}</span>
            </Button>
          </li>
        ))}
      </ul>
    </section>
  )
}
