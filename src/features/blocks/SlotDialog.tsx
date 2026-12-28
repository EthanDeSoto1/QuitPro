import { useState } from 'react'
import type { BlockSlot, Fabric } from '../../domain/types'
import { Button } from '../../ui/Button'
import { ColorPicker } from '../../ui/ColorPicker'
import { Dialog } from '../../ui/Dialog'
import { TextField } from '../../ui/TextField'

type SlotDialogProps = {
  slot: BlockSlot
  fabrics: Fabric[]
  onSave: (slot: BlockSlot) => void
  onRemove: (() => void) | null
  onClose: () => void
}

export function SlotDialog({ slot, fabrics, onSave, onRemove, onClose }: SlotDialogProps) {
  const [draft, setDraft] = useState(slot)

  return (
    <Dialog title={`Fabric ${slot.id}`} onClose={onClose}>
      <TextField
        label="Name"
        value={draft.label}
        maxLength={40}
        onChange={(event) => setDraft({ ...draft, label: event.target.value })}
      />

      {fabrics.length > 0 && (
        <section className="mt-5">
          <h3 className="text-2xl">From your fabrics</h3>
          <div className="mt-2 flex flex-wrap gap-2">
            {fabrics.map((fabric) => (
              <Button
                key={fabric.id}
                isSelected={draft.defaultFabricId === fabric.id}
                onClick={() =>
                  setDraft({ ...draft, defaultFabricId: fabric.id, color: fabric.color })
                }
              >
                <span
                  className="size-6 rounded border border-ink/30"
                  style={{ backgroundColor: fabric.color }}
                />
                {fabric.name}
              </Button>
            ))}
          </div>
        </section>
      )}

      <section className="mt-5">
        <h3 className="mb-2 text-2xl">Any color</h3>
        <ColorPicker
          value={draft.color}
          onChange={(color) => setDraft({ ...draft, color, defaultFabricId: null })}
        />
      </section>

      <div className="mt-6 flex flex-wrap justify-between gap-3">
        <Button tone="danger" disabled={!onRemove} onClick={() => onRemove?.()}>
          {onRemove ? 'Remove fabric' : 'Fabric is in use'}
        </Button>
        <Button tone="confirm" onClick={() => onSave(draft)}>
          Done
        </Button>
      </div>
    </Dialog>
  )
}
