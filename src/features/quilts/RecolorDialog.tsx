import { useState } from 'react'
import type { Library } from '../../data/database'
import { slotsInUse, slotUse } from '../../domain/quiltEditing'
import type { Block, FabricId, QuiltCell, SlotId } from '../../domain/types'
import { Button } from '../../ui/Button'
import { Dialog } from '../../ui/Dialog'
import { BlockPicture } from '../blocks/BlockPicture'
import { pickableFabrics } from '../fabric/FabricField'
import { FabricPicker } from '../fabric/FabricPicker'
import { FabricSwatch } from '../fabric/FabricSwatch'

type SlotFabrics = Record<SlotId, FabricId>

type RecolorDialogProps = {
  cell: QuiltCell
  block: Block
  library: Library
  onApply: (slotFabrics: SlotFabrics, isEveryBlock: boolean) => void
  onClose: () => void
}

export function RecolorDialog({ cell, block, library, onApply, onClose }: RecolorDialogProps) {
  const [slotFabrics, setSlotFabrics] = useState<SlotFabrics>(cell.slotFabrics)
  const [editedSlot, setEditedSlot] = useState<SlotId | null>(null)
  const name = block.name || 'Unnamed block'
  const uses = block.slots.map((slot) => ({
    slot,
    use: slotUse({ slotFabrics }, block, slot.id, library.fabrics),
  }))
  const colored = {
    ...block,
    slots: uses.map(({ slot, use }) => ({
      ...slot,
      color: use.color,
      defaultFabricId: use.fabricId,
    })),
  }
  const usedSlots = slotsInUse(block)

  return (
    <Dialog title={`Fabrics in ${name}`} onClose={onClose}>
      <div className="flex flex-wrap items-start gap-5">
        <div className="w-44">
          <BlockPicture
            block={colored}
            designs={library.designs}
            label={`${name} with these fabrics`}
          />
        </div>
        <div className="grid min-w-60 flex-1 gap-2">
          {uses
            .filter(({ slot }) => usedSlots.includes(slot.id))
            .map(({ slot, use }) => (
              <Button
                key={slot.id}
                className="!justify-start px-2"
                onClick={() => setEditedSlot(slot.id)}
              >
                <FabricSwatch color={use.color} fabricId={use.fabricId} />
                <span>
                  {slot.label || slot.id}
                  {use.fabricId && <span className="font-normal">: {use.name}</span>}
                </span>
              </Button>
            ))}
          {Object.keys(slotFabrics).length > 0 && (
            <Button onClick={() => setSlotFabrics({})}>Back to the block’s own colors</Button>
          )}
        </div>
      </div>
      <div className="mt-6 flex flex-wrap justify-end gap-3">
        <Button onClick={() => onApply(slotFabrics, false)}>Change this one</Button>
        <Button tone="confirm" onClick={() => onApply(slotFabrics, true)}>
          Change every {name}
        </Button>
      </div>

      {editedSlot && (
        <FabricPicker
          title="Choose a fabric"
          fabrics={pickableFabrics(library.fabrics)}
          chosenId={slotFabrics[editedSlot]}
          onPick={(fabricId) => {
            setSlotFabrics({ ...slotFabrics, [editedSlot]: fabricId })
            setEditedSlot(null)
          }}
          onClose={() => setEditedSlot(null)}
        />
      )}
    </Dialog>
  )
}
