import { newId } from '../../data/records'
import {
  addDesignToBlock,
  changePlacement,
  type Designs,
  isSlotInDesign,
} from '../../domain/applique'
import type { Block } from '../../domain/types'
import { EIGHTHS_PER_INCH } from '../../domain/units'
import { SelectField } from '../../ui/SelectField'
import { PlacementPanel } from '../applique/PlacementPanel'
import type { usePlacements } from '../applique/usePlacements'
import { nextSlot } from './blockSlots'

type BlockAppliquePanelProps = {
  block: Block
  designs: Designs
  placements: ReturnType<typeof usePlacements<Block>>
  change: (edit: (block: Block) => Block) => void
  onLeave: () => Promise<void>
}

const ROOM = 0.8

export function BlockAppliquePanel(props: BlockAppliquePanelProps) {
  const { block, designs, placements, change, onLeave } = props
  const { chosen, choose } = placements
  const size = (block.gridSize * block.cell) / EIGHTHS_PER_INCH
  const design = chosen && designs.get(chosen.designId)
  const slotOptions = block.slots.map((slot) => ({
    value: slot.id,
    label: slot.label || `Fabric ${slot.id}`,
  }))

  return (
    <PlacementPanel<Block>
      designs={designs}
      chosen={chosen}
      middle={{ x: size / 2, y: size / 2 }}
      change={change}
      onLeave={onLeave}
      onAdd={(added) => {
        const id = newId()
        change((current) => addDesignToBlock(current, added, size * ROOM, id, nextSlot))
        choose(id)
      }}
      fabricFields={
        chosen &&
        design && (
          <div className="grid grid-cols-2 gap-3">
            {design.slots
              .filter((slot) => isSlotInDesign(design, slot.id))
              .map((slot) => (
                <SelectField
                  key={slot.id}
                  label={slot.label || `Fabric ${slot.id}`}
                  value={chosen.slotFabrics[slot.id] ?? block.slots[0]!.id}
                  options={slotOptions}
                  onChange={(slotId) =>
                    change((current) =>
                      changePlacement(current, chosen.id, {
                        slotFabrics: { ...chosen.slotFabrics, [slot.id]: slotId },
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
