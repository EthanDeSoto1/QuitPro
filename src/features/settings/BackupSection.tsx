import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { packBackup } from '../../data/backup'
import { changeSettings, readSettings } from '../../data/database'
import { now } from '../../data/records'
import { readAllData } from '../../data/restore'
import { Button } from '../../ui/Button'
import { shareFile } from '../../ui/shareFile'
import { showToast } from '../../ui/toasts'
import { RestorePicker } from './RestorePicker'

async function prepareBackup() {
  const createdAt = now()
  const data = await readAllData()
  const name = `QuiltPro backup ${createdAt.slice(0, 16).replace('T', ' ').replace(':', '-')}.zip`
  const file = new File([packBackup(data, createdAt)], name, { type: 'application/zip' })
  return { file, createdAt }
}

function describeDate(date: string): string {
  return new Date(date).toLocaleString(undefined, { dateStyle: 'long', timeStyle: 'short' })
}

export function BackupSection() {
  const prepared = useLiveQuery(prepareBackup)
  const settings = useLiveQuery(readSettings)
  const [isSaving, setIsSaving] = useState(false)

  const saveBackup = async () => {
    if (!prepared) return
    setIsSaving(true)
    try {
      const result = await shareFile(prepared.file)
      if (result === 'cancelled') return
      await changeSettings({ lastBackupAt: prepared.createdAt })
      showToast(result === 'shared' ? 'Backup saved' : 'Backup is in your downloads')
    } catch {
      showToast('The backup could not be saved')
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <section className="rounded-xl border border-ink/15 bg-white p-5">
      <h2 className="text-2xl">Backup</h2>
      <p className="mt-1">
        A backup is one file with all your blocks, appliqué, quilts and fabrics. Save it to Files or
        iCloud Drive, not only on this device.
      </p>
      <p className="mt-2 font-semibold">
        {settings?.lastBackupAt
          ? `Last backup: ${describeDate(settings.lastBackupAt)}`
          : 'No backup yet'}
      </p>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <Button tone="confirm" disabled={!prepared || isSaving} onClick={() => void saveBackup()}>
          Back up now
        </Button>
        <RestorePicker describeDate={describeDate} />
      </div>
    </section>
  )
}
