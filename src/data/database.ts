import Dexie, { type EntityTable, type Table } from 'dexie'
import { quiltUsesBlock, quiltUsesFabric } from '../domain/quiltEditing'
import type { AppliqueDesign, Block, Fabric, Photo, Quilt, Settings } from '../domain/types'
import { defaultSettings, now } from './records'

type Database = Dexie & {
  blocks: EntityTable<Block, 'id'>
  fabrics: EntityTable<Fabric, 'id'>
  quilts: EntityTable<Quilt, 'id'>
  designs: EntityTable<AppliqueDesign, 'id'>
  photos: EntityTable<Photo, 'id'>
  settings: Table<Settings, string>
}

const SETTINGS_KEY = 'settings'

export const database = new Dexie('quiltpro') as Database

database.version(1).stores({
  blocks: 'id, updatedAt',
  fabrics: 'id, updatedAt',
  settings: '',
})

database.version(2).stores({ quilts: 'id, updatedAt' })

database.version(3).stores({ designs: 'id, updatedAt', photos: 'id, updatedAt' })

database
  .version(4)
  .stores({})
  .upgrade((transaction) =>
    transaction.table<Fabric>('fabrics').toCollection().modify({ mirrorTiles: false }),
  )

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

export async function listAllFabrics(): Promise<Fabric[]> {
  return database.fabrics.toArray()
}

export async function savePhotoFabric(fabric: Fabric, photo: Photo | null): Promise<void> {
  await database.transaction('rw', database.fabrics, database.photos, async () => {
    if (photo) await savePhoto(photo)
    await saveFabric(fabric)
  })
}

export async function changeYardsOwned(
  changes: { fabricId: string; yardsOwned: number }[],
): Promise<void> {
  await database.transaction('rw', database.fabrics, async () => {
    for (const { fabricId, yardsOwned } of changes) {
      await database.fabrics.update(fabricId, { yardsOwned, updatedAt: now() })
    }
  })
}

export async function setFabricDeleted(id: string, isDeleted: boolean): Promise<void> {
  const changedAt = now()
  await database.fabrics.update(id, {
    deletedAt: isDeleted ? changedAt : null,
    updatedAt: changedAt,
  })
}

export async function listQuilts(): Promise<Quilt[]> {
  const quilts = await database.quilts.filter((quilt) => quilt.deletedAt === null).toArray()
  return newestFirst(quilts)
}

export async function findQuilt(id: string): Promise<Quilt | null> {
  const quilt = await database.quilts.get(id)
  return quilt && quilt.deletedAt === null ? quilt : null
}

export async function saveQuilt(quilt: Quilt): Promise<void> {
  await database.quilts.put({ ...quilt, updatedAt: now() })
}

export async function setQuiltDeleted(id: string, isDeleted: boolean): Promise<void> {
  const changedAt = now()
  await database.quilts.update(id, {
    deletedAt: isDeleted ? changedAt : null,
    updatedAt: changedAt,
  })
}

export async function listDesigns(): Promise<AppliqueDesign[]> {
  const designs = await database.designs.filter((design) => design.deletedAt === null).toArray()
  return newestFirst(designs)
}

export async function findDesign(id: string): Promise<AppliqueDesign | null> {
  const design = await database.designs.get(id)
  return design && design.deletedAt === null ? design : null
}

export async function saveDesign(design: AppliqueDesign): Promise<void> {
  await database.designs.put({ ...design, updatedAt: now() })
}

export async function setDesignDeleted(id: string, isDeleted: boolean): Promise<void> {
  const changedAt = now()
  await database.designs.update(id, {
    deletedAt: isDeleted ? changedAt : null,
    updatedAt: changedAt,
  })
}

export async function findPhoto(id: string): Promise<Photo | null> {
  return (await database.photos.get(id)) ?? null
}

export async function savePhoto(photo: Photo): Promise<void> {
  await database.photos.put(photo)
}

export async function listDesignUses(designId: string): Promise<string[]> {
  const usesDesign = (record: Block | Quilt) =>
    record.applique.some((placement) => placement.designId === designId)
  const blocks = (await listBlocks()).filter(usesDesign)
  const quilts = (await listQuilts()).filter(usesDesign)
  return [
    ...blocks.map((block) => block.name || 'Unnamed block'),
    ...quilts.map((quilt) => quilt.name || 'Unnamed quilt'),
  ]
}

export async function listBlockUses(blockId: string): Promise<string[]> {
  const quilts = (await listQuilts()).filter((quilt) => quiltUsesBlock(quilt, blockId))
  return quilts.map((quilt) => quilt.name || 'Unnamed quilt')
}

export async function listFabricUses(fabricId: string): Promise<string[]> {
  const quilts = (await listQuilts()).filter((quilt) => quiltUsesFabric(quilt, fabricId))
  return quilts.map((quilt) => quilt.name || 'Unnamed quilt')
}

export type Library = {
  blocks: ReadonlyMap<string, Block>
  fabrics: ReadonlyMap<string, Fabric>
  designs: ReadonlyMap<string, AppliqueDesign>
}

function byId<T extends { id: string }>(records: T[]): ReadonlyMap<string, T> {
  return new Map(records.map((record) => [record.id, record]))
}

export async function readLibrary(): Promise<Library> {
  return {
    blocks: byId(await database.blocks.toArray()),
    fabrics: byId(await database.fabrics.toArray()),
    designs: byId(await database.designs.toArray()),
  }
}

export async function readSettings(): Promise<Settings> {
  return { ...defaultSettings, ...(await database.settings.get(SETTINGS_KEY)) }
}

export async function changeSettings(changes: Partial<Settings>): Promise<void> {
  await database.transaction('rw', database.settings, async () => {
    await database.settings.put({ ...(await readSettings()), ...changes }, SETTINGS_KEY)
  })
}
