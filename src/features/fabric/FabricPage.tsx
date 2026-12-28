import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import {
  listFabrics,
  listFabricUses,
  savePhotoFabric,
  setFabricDeleted,
} from '../../data/database'
import { newSolidFabric } from '../../data/records'
import type { Fabric, Photo } from '../../domain/types'
import { formatEighths } from '../../domain/units'
import { Button } from '../../ui/Button'
import { DeleteUsedDialog } from '../../ui/DeleteUsedDialog'
import { Page } from '../../ui/Page'
import { PhotoButton } from '../../ui/PhotoButton'
import { usePhoto } from '../../ui/photos'
import { showToast } from '../../ui/toasts'
import { FabricDialog, type OpenedFabric } from './FabricDialog'
import { FabricSwatch } from './FabricSwatch'
import { PhotoFabricDialog, type PreparedPhoto, usePhotoUrl } from './PhotoFabricDialog'

export function FabricPage() {
  const fabrics = useLiveQuery(listFabrics)
  const [takenPhoto, setTakenPhoto] = useState<Photo | null>(null)
  const [croppedPhoto, setCroppedPhoto] = useState<Photo | null>(null)
  const [opened, setOpened] = useState<OpenedFabric | null>(null)
  const [inUse, setInUse] = useState<{ fabric: Fabric; uses: string[] } | null>(null)
  const savedPhoto = usePhoto(opened?.kind === 'saved' ? opened.fabric.photoId : null)
  const newPhoto = usePhotoUrl(croppedPhoto)

  const close = () => {
    setOpened(null)
    setCroppedPhoto(null)
  }

  const describePrint = ({ photo, color, pixelsPerInch }: PreparedPhoto) => {
    const base = newSolidFabric({ name: '', color, yardsOwned: 0, directional: false })
    setTakenPhoto(null)
    setCroppedPhoto(photo)
    setOpened({ kind: 'newPrint', fabric: { ...base, photoId: photo.id, pixelsPerInch } })
  }

  const save = async (fabric: Fabric) => {
    try {
      await savePhotoFabric(fabric, croppedPhoto)
      close()
    } catch {
      showToast('The fabric could not be saved on this device')
    }
  }

  const askToRemove = async (fabric: Fabric) => {
    const uses = await listFabricUses(fabric.id)
    close()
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
      <div className="flex flex-wrap gap-3">
        <PhotoButton tone="confirm" label="Photo of the fabric" onPhoto={setTakenPhoto}>
          Add a photo
        </PhotoButton>
        <Button onClick={() => setOpened({ kind: 'newSolid' })}>Add a solid color</Button>
      </div>
      <p className="mt-3">
        For a photo, lay the fabric flat in even light with a ruler beside it.
      </p>

      {fabrics?.length === 0 && (
        <p className="mt-8">
          No fabrics yet. Add the ones you own, then use them in your blocks and quilts.
        </p>
      )}

      <ul className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3">
        {fabrics?.map((fabric) => (
          <li key={fabric.id}>
            <button
              type="button"
              onClick={() => setOpened({ kind: 'saved', fabric })}
              className="w-full rounded-xl border border-ink/15 bg-white p-3 text-left"
            >
              <FabricSwatch color={fabric.color} fabricId={fabric.id} className="h-24 w-full" />
              <span className="mt-2 block font-semibold break-words">{fabric.name}</span>
              <span className="block text-sm">
                {formatEighths(Math.round(fabric.yardsOwned * 8))} yd owned
              </span>
              {fabric.photoId && !fabric.pixelsPerInch && (
                <span className="mt-1 inline-block rounded-full bg-rose-deep px-2.5 py-0.5 text-sm font-semibold text-white">
                  Size not set
                </span>
              )}
            </button>
          </li>
        ))}
      </ul>

      {takenPhoto && (
        <PhotoFabricDialog
          photo={takenPhoto}
          onReady={describePrint}
          onClose={() => setTakenPhoto(null)}
        />
      )}
      {opened && (
        <FabricDialog
          key={opened.kind === 'newSolid' ? 'new' : opened.fabric.id}
          opened={opened}
          photo={opened.kind === 'newPrint' ? newPhoto : savedPhoto}
          onSave={(fabric) => void save(fabric)}
          onDelete={(fabric) => void askToRemove(fabric)}
          onClose={close}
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
