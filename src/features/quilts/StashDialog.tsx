import type { StashChange } from '../../domain/quiltYardage'
import type { Fabric } from '../../domain/types'
import { Button } from '../../ui/Button'
import { Dialog } from '../../ui/Dialog'
import { Fractions } from '../../ui/Fractions'
import { FabricSwatch } from '../fabric/FabricSwatch'
import { yardsText } from './yardageText'

type StashDialogProps = {
  changes: StashChange[]
  fabrics: ReadonlyMap<string, Fabric>
  onTake: () => void
  onClose: () => void
}

export function StashDialog({ changes, fabrics, onTake, onClose }: StashDialogProps) {
  return (
    <Dialog title="Take this off the fabric you own?" onClose={onClose}>
      <p>You are cutting this quilt, so these fabrics will get shorter.</p>
      <ul className="mt-3 grid gap-2">
        {changes.map(({ fabricId, before, after }) => {
          const fabric = fabrics.get(fabricId)
          return (
            <li key={fabricId} className="flex items-center gap-3">
              <FabricSwatch color={fabric?.color} fabricId={fabricId} />
              <span className="min-w-0 flex-1 break-words">{fabric?.name}</span>
              <span className="font-semibold">
                <Fractions>
                  {`${yardsText(Math.round(before * 8))} becomes ${yardsText(Math.round(after * 8))}`}
                </Fractions>
              </span>
            </li>
          )
        })}
      </ul>
      <div className="mt-6 flex flex-wrap justify-end gap-3">
        <Button onClick={onClose}>Leave them as they are</Button>
        <Button tone="confirm" onClick={onTake}>
          Take it off
        </Button>
      </div>
    </Dialog>
  )
}
