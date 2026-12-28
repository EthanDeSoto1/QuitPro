import { useState } from 'react'
import { saveFabric } from '../../data/database'
import { newSolidFabric } from '../../data/records'
import type { Fabric, FabricId } from '../../domain/types'
import { Button } from '../../ui/Button'
import { ColorPicker } from '../../ui/ColorPicker'
import { Dialog } from '../../ui/Dialog'
import { solidColors } from '../../ui/solidColors'
import { showToast } from '../../ui/toasts'
import { FabricSwatch } from './FabricSwatch'

type FabricPickerProps = {
  title: string
  fabrics: Fabric[]
  chosenId?: FabricId | null
  onPick: (fabricId: FabricId) => void
  onClose: () => void
}

const firstColor = solidColors[0]!

export function FabricPicker({ title, fabrics, chosenId, onPick, onClose }: FabricPickerProps) {
  const [draft, setDraft] = useState<{ color: string; name: string }>(firstColor)

  const useColor = async () => {
    const existing = fabrics.find((fabric) => !fabric.photoId && fabric.color === draft.color)
    if (existing) {
      onPick(existing.id)
      return
    }
    const fabric = newSolidFabric({ ...draft, yardsOwned: 0, directional: false })
    try {
      await saveFabric(fabric)
      onPick(fabric.id)
    } catch {
      showToast('The fabric could not be saved on this device')
    }
  }

  return (
    <Dialog title={title} onClose={onClose}>
      {fabrics.length > 0 && (
        <section className="mb-6">
          <h3 className="text-2xl">From your fabrics</h3>
          <div className="mt-2 flex flex-wrap gap-2">
            {fabrics.map((fabric) => (
              <Button
                key={fabric.id}
                isSelected={fabric.id === chosenId}
                onClick={() => onPick(fabric.id)}
              >
                <FabricSwatch color={fabric.color} fabricId={fabric.id} />
                {fabric.name}
              </Button>
            ))}
          </div>
        </section>
      )}
      <section>
        <h3 className="mb-2 text-2xl">A new solid color</h3>
        <ColorPicker
          value={draft.color}
          onChange={(color, name) => setDraft({ color, name: name ?? 'My color' })}
        />
        <div className="mt-4 flex justify-end">
          <Button tone="confirm" onClick={() => void useColor()}>
            <FabricSwatch color={draft.color} />
            Use {draft.name}
          </Button>
        </div>
      </section>
    </Dialog>
  )
}
