import Dexie, { type EntityTable, type Table } from 'dexie'
import type { Block, Fabric, Settings } from '../domain/types'
import { defaultSettings, now } from './records'

type Database = Dexie & {
  blocks: EntityTable<Block, 'id'>
  fabrics: EntityTable<Fabric, 'id'>
  settings: Table<Settings, string>
}

const SETTINGS_KEY = 'settings'

export const database = new Dexie('quiltpro') as Database

database.version(1).stores({
  blocks: 'id, updatedAt',
  fabrics: 'id, updatedAt',
  settings: '',
})

function newestFirst<T extends { updatedAt: string }>(records: T[]): T[] {
  return records.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
}

export async function listBlocks(): Promise<Block[]> {
  const blocks = await database.blocks.filter((block) => block.deletedAt === null).toArray()
  return newestFirst(blocks)
}

export async function findBlock(id: string): Promise<Block | null> {
  const block = await database.blocks.get(id)
  return block && block.deletedAt === null ? block : null
}

export async function saveBlock(block: Block): Promise<void> {
  await database.blocks.put({ ...block, updatedAt: now() })
}

export async function setBlockDeleted(id: string, isDeleted: boolean): Promise<void> {
  const changedAt = now()
  await database.blocks.update(id, {
    deletedAt: isDeleted ? changedAt : null,
    updatedAt: changedAt,
  })
}

export async function listFabrics(): Promise<Fabric[]> {
  const fabrics = await database.fabrics.filter((fabric) => fabric.deletedAt === null).toArray()
  return fabrics.sort((a, b) => a.name.localeCompare(b.name))
}

export async function saveFabric(fabric: Fabric): Promise<void> {
  await database.fabrics.put({ ...fabric, updatedAt: now() })
}

export async function setFabricDeleted(id: string, isDeleted: boolean): Promise<void> {
  const changedAt = now()
  await database.fabrics.update(id, {
    deletedAt: isDeleted ? changedAt : null,
    updatedAt: changedAt,
  })
}

export async function readSettings(): Promise<Settings> {
  return { ...defaultSettings, ...(await database.settings.get(SETTINGS_KEY)) }
}

export async function changeSettings(changes: Partial<Settings>): Promise<void> {
  await database.transaction('rw', database.settings, async () => {
    await database.settings.put({ ...(await readSettings()), ...changes }, SETTINGS_KEY)
  })
}
