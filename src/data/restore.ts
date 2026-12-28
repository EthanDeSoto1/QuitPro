import { type AppData, type Backup, recordsToMerge } from './backup'
import { changeSettings, database, readSettings } from './database'

const { blocks, fabrics, quilts, designs, photos, settings } = database
const recordTables = [blocks, fabrics, quilts, designs, photos]
const tables = [...recordTables, settings]

export async function readAllData(): Promise<AppData> {
  return database.transaction('r', tables, async () => ({
    blocks: await blocks.toArray(),
    fabrics: await fabrics.toArray(),
    quilts: await quilts.toArray(),
    designs: await designs.toArray(),
    photos: await photos.toArray(),
    settings: await readSettings(),
  }))
}

export async function mergeBackup(backup: Backup): Promise<void> {
  await database.transaction('rw', tables, async () => {
    const current = await readAllData()
    await blocks.bulkPut(recordsToMerge(current.blocks, backup.blocks))
    await fabrics.bulkPut(recordsToMerge(current.fabrics, backup.fabrics))
    await quilts.bulkPut(recordsToMerge(current.quilts, backup.quilts))
    await designs.bulkPut(recordsToMerge(current.designs, backup.designs))
    await photos.bulkPut(recordsToMerge(current.photos, backup.photos))
  })
}

export async function replaceWithBackup(backup: Backup): Promise<void> {
  await database.transaction('rw', tables, async () => {
    for (const table of recordTables) await table.clear()
    await blocks.bulkPut(backup.blocks)
    await fabrics.bulkPut(backup.fabrics)
    await quilts.bulkPut(backup.quilts)
    await designs.bulkPut(backup.designs)
    await photos.bulkPut(backup.photos)
    await changeSettings({ ...backup.settings, lastBackupAt: backup.createdAt })
  })
}
