import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { listFabrics, listFabricUses, saveFabric, setFabricDeleted } from '../../data/database'
import type { Fabric } from '../../domain/types'
import { formatEighths } from '../../domain/units'
import { Button } from '../../ui/Button'
import { DeleteUsedDialog } from '../../ui/DeleteUsedDialog'
import { Page } from '../../ui/Page'
import { showToast } from '../../ui/toasts'
import { FabricDialog } from './FabricDialog'

export function FabricPage() {
  const fabrics = useLiveQuery(listFabrics)
  const [opened, setOpened] = useState<Fabric | 'new' | null>(null)
  const [inUse, setInUse] = useState<{ fabric: Fabric; uses: string[] } | null>(null)

  const save = async (fabric: Fabric) => {
    try {
      await saveFabric(fabric)
      setOpened(null)
    } catch {
      showToast('The fabric could not be saved on this device')
    }
  }

  const askToRemove = async (fabric: Fabric) => {
    const uses = await listFabricUses(fabric.id)
    setOpened(null)
    if (uses.length > 0) setInUse({ fabric, uses })
    else await remove(fabric)
  }

  const remove = async (fabric: Fabric) => {
    await setFabricDeleted(fabric.id, true)
    setInUse(null)
    showToast(`${fabric.name} deleted`, {
      label: 'Undo',
      run: () => void setFabricDeleted(fabric.id, false),
    })
  }

  return (
    <Page title="Fabric">
      <Button tone="confirm" onClick={() => setOpened('new')}>
        Add a solid color
      </Button>

      {fabrics?.length === 0 && (
        <p className="mt-8">
          No fabrics yet. Add the solid colors you own, then use them in your blocks and
          quilts. Photos of printed fabric come later.
        </p>
      )}

      <ul className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3">
        {fabrics?.map((fabric) => (
          <li key={fabric.id}>
            <button
              type="button"
              onClick={() => setOpened(fabric)}
              className="w-full rounded-xl border border-ink/15 bg-white p-3 text-left"
            >
              <span
                className="block h-24 rounded-lg border border-ink/20"
                style={{ backgroundColor: fabric.color }}
              />
              <span className="mt-2 block font-semibold break-words">{fabric.name}</span>
              <span className="text-sm">{formatEighths(fabric.yardsOwned * 8)} yd owned</span>
            </button>
          </li>
        ))}
      </ul>

      {opened && (
        <FabricDialog
          fabric={opened === 'new' ? null : opened}
          onSave={(fabric) => void save(fabric)}
          onDelete={(fabric) => void askToRemove(fabric)}
          onClose={() => setOpened(null)}
        />
      )}
      {inUse && (
        <DeleteUsedDialog
          name={inUse.fabric.name}
          uses={inUse.uses}
          onDelete={() => void remove(inUse.fabric)}
          onClose={() => setInUse(null)}
        />
      )}
    </Page>
  )
}
