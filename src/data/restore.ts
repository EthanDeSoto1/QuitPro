import { type AppData, type Backup, recordsToMerge } from './backup'
import { changeSettings, database, readSettings } from './database'

const tables = [database.blocks, database.fabrics, database.quilts, database.settings]

export async function readAllData(): Promise<AppData> {
  return database.transaction('r', tables, async () => ({
    blocks: await database.blocks.toArray(),
    fabrics: await database.fabrics.toArray(),
    quilts: await database.quilts.toArray(),
    settings: await readSettings(),
  }))
}

export async function mergeBackup(backup: Backup): Promise<void> {
  await database.transaction('rw', tables, async () => {
    const { blocks, fabrics, quilts } = await readAllData()
    await database.blocks.bulkPut(recordsToMerge(blocks, backup.blocks))
    await database.fabrics.bulkPut(recordsToMerge(fabrics, backup.fabrics))
    await database.quilts.bulkPut(recordsToMerge(quilts, backup.quilts))
  })
}

export async function replaceWithBackup(backup: Backup): Promise<void> {
  await database.transaction('rw', tables, async () => {
    await database.blocks.clear()
    await database.fabrics.clear()
    await database.quilts.clear()
    await database.blocks.bulkPut(backup.blocks)
    await database.fabrics.bulkPut(backup.fabrics)
    await database.quilts.bulkPut(backup.quilts)
    await changeSettings({ ...backup.settings, lastBackupAt: backup.createdAt })
  })
}
