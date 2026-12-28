import type { Library } from '../../data/database'
import { newId } from '../../data/records'
import { changePlacement, newPlacement } from '../../domain/applique'
import { placementUses } from '../../domain/quiltEditing'
import { quiltSize } from '../../domain/quiltLayout'
import type { Quilt } from '../../domain/types'
import { EIGHTHS_PER_INCH } from '../../domain/units'
import { PlacementPanel } from '../applique/PlacementPanel'
import type { usePlacements } from '../applique/usePlacements'
import { FabricField } from '../fabric/FabricField'

type QuiltAppliquePanelProps = {
  quilt: Quilt
  library: Library
  placements: ReturnType<typeof usePlacements<Quilt>>
  change: (edit: (quilt: Quilt) => Quilt) => void
  onLeave: () => Promise<void>
}

export function QuiltAppliquePanel(props: QuiltAppliquePanelProps) {
  const { quilt, library, placements, change, onLeave } = props
  const { chosen, choose } = placements
  const { width, height } = quiltSize(quilt)
  const middle = { x: width / 2 / EIGHTHS_PER_INCH, y: height / 2 / EIGHTHS_PER_INCH }
  const room = Math.min(width, height) / EIGHTHS_PER_INCH

  return (
    <PlacementPanel<Quilt>
      designs={library.designs}
      chosen={chosen}
      middle={middle}
      change={change}
      onLeave={onLeave}
      onAdd={(design) => {
        const placement = newPlacement(design, middle, room, {}, newId())
        change((current) => ({ ...current, applique: [...current.applique, placement] }))
        choose(placement.id)
      }}
      fabricFields={
        chosen && (
          <div className="grid grid-cols-2 gap-3">
            {placementUses(chosen, library.fabrics, library.designs).map(({ slotId, slotName, use }) => (
              <FabricField
                key={slotId}
                label={slotName}
                fabricId={use.fabricId}
                ownColor={use.color}
                allFabrics={library.fabrics}
                onChange={(fabricId) =>
                  change((current) =>
                    changePlacement(current, chosen.id, {
                      slotFabrics: { ...chosen.slotFabrics, [slotId]: fabricId },
                    }),
                  )
                }
              />
            ))}
          </div>
        )
      }
    />
  )
}
