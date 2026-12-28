import { type ChangeEvent, useRef, useState } from 'react'
import { type AppData, type Backup, countRestore, readBackup } from '../../data/backup'
import { mergeBackup, readAllData, replaceWithBackup } from '../../data/restore'
import { Button } from '../../ui/Button'
import { Dialog } from '../../ui/Dialog'
import { showToast } from '../../ui/toasts'

const failureMessages = {
  notABackup: 'This is not a QuiltPro backup. Nothing was changed.',
  madeByNewerApp:
    'This backup was made by a newer version of QuiltPro. Update the app, then try again.',
  damaged: 'Part of this backup is damaged, so none of it was restored. Nothing was changed.',
}

type Preview = { backup: Backup; current: AppData }

export function RestorePicker({ describeDate }: { describeDate: (date: string) => string }) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [preview, setPreview] = useState<Preview | null>(null)
  const [failure, setFailure] = useState<string | null>(null)

  const openFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    try {
      const reading = readBackup(new Uint8Array(await file.arrayBuffer()))
      if (reading.status === 'failed') setFailure(failureMessages[reading.reason])
      else setPreview({ backup: reading.backup, current: await readAllData() })
    } catch {
      setFailure('The file could not be opened. Nothing was changed.')
    }
  }

  const restore = async (action: (backup: Backup) => Promise<void>) => {
    if (!preview) return
    try {
      await action(preview.backup)
      showToast('Backup restored')
    } catch {
      setFailure('The backup could not be restored. Nothing was changed.')
    }
    setPreview(null)
  }

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept=".zip,application/zip"
        aria-label="Backup file"
        className="hidden"
        onChange={(event) => void openFile(event)}
      />
      <Button onClick={() => inputRef.current?.click()}>Restore a backup</Button>

      {preview && (
        <RestoreDialog
          {...preview}
          describeDate={describeDate}
          onMerge={() => void restore(mergeBackup)}
          onReplace={() => void restore(replaceWithBackup)}
          onClose={() => setPreview(null)}
        />
      )}
      {failure && (
        <Dialog title="Backup not restored" onClose={() => setFailure(null)}>
          <p className="text-lg">{failure}</p>
        </Dialog>
      )}
    </>
  )
}

type RestoreDialogProps = Preview & {
  describeDate: (date: string) => string
  onMerge: () => void
  onReplace: () => void
  onClose: () => void
}

function RestoreDialog(props: RestoreDialogProps) {
  const { backup, current, describeDate, onMerge, onReplace, onClose } = props
  const [isConfirming, setIsConfirming] = useState(false)
  const rows = [
    {
      name: 'Blocks',
      counts: countRestore(current.blocks, backup.blocks),
      here: countVisible(current.blocks),
    },
    {
      name: 'Appliqué designs',
      counts: countRestore(current.designs, backup.designs),
      here: countVisible(current.designs),
    },
    {
      name: 'Quilts',
      counts: countRestore(current.quilts, backup.quilts),
      here: countVisible(current.quilts),
    },
    {
      name: 'Fabrics',
      counts: countRestore(current.fabrics, backup.fabrics),
      here: countVisible(current.fabrics),
    },
  ]

  return (
    <Dialog title="Restore a backup" onClose={onClose}>
      <p className="text-lg">Made {describeDate(backup.createdAt)}.</p>
      <table className="mt-4 w-full text-left text-lg">
        <thead>
          <tr className="border-b border-ink/20">
            <th className="py-2">In the file</th>
            <th>Total</th>
            <th>New here</th>
            <th>Newer than here</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ name, counts }) => (
            <tr key={name} className="border-b border-ink/10">
              <th className="py-2 font-semibold">{name}</th>
              <td>{counts.total}</td>
              <td>{counts.added}</td>
              <td>{counts.updated}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {isConfirming ? (
        <section className="mt-6 rounded-xl border border-rose bg-white p-4">
          <p className="text-lg">
            This removes everything on this device now:{' '}
            {rows.map(({ name, here }) => `${here} ${name.toLowerCase()}`).join(', ')}. It cannot
            be undone.
          </p>
          <div className="mt-3 flex flex-wrap gap-3">
            <Button onClick={() => setIsConfirming(false)}>Go back</Button>
            <Button tone="danger" onClick={onReplace}>
              Remove and replace
            </Button>
          </div>
        </section>
      ) : (
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          <div>
            <Button tone="confirm" className="w-full" onClick={onMerge}>
              Merge
            </Button>
            <p className="mt-2">
              Keeps what is here and adds the file. If both have the same design, the newest edit
              wins.
            </p>
          </div>
          <div>
            <Button tone="danger" className="w-full" onClick={() => setIsConfirming(true)}>
              Replace everything
            </Button>
            <p className="mt-2">Makes this device match the file exactly.</p>
          </div>
        </div>
      )}
    </Dialog>
  )
}

function countVisible(records: { deletedAt: string | null }[]): number {
  return records.filter((record) => record.deletedAt === null).length
}
