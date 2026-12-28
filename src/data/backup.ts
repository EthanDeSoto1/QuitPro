import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate'
import { z } from 'zod'
import type { Block, Fabric, Quilt, RecordBase, Settings } from '../domain/types'
import { blockSchema, fabricSchema, quiltSchema, settingsSchema } from './schemas'

const BACKUP_FILE = 'quiltpro.json'
const FORMAT_VERSION = 2
const REMINDER_DAYS = 14
const DAY = 24 * 60 * 60 * 1000

export type AppData = {
  blocks: Block[]
  fabrics: Fabric[]
  quilts: Quilt[]
  settings: Settings
}
export type Backup = AppData & { createdAt: string }

export type BackupReading =
  | { status: 'ready'; backup: Backup }
  | { status: 'failed'; reason: 'notABackup' | 'madeByNewerApp' | 'damaged' }

export type RestoreCount = { total: number; added: number; updated: number; kept: number }

const headerSchema = z.object({ app: z.literal('QuiltPro'), formatVersion: z.number().int() })

const backupSchema = z.strictObject({
  app: z.literal('QuiltPro'),
  formatVersion: z.literal([1, FORMAT_VERSION]),
  createdAt: z.iso.datetime(),
  blocks: z.array(blockSchema),
  fabrics: z.array(fabricSchema),
  quilts: z.array(quiltSchema).default([]),
  settings: settingsSchema,
})

export function packBackup(data: AppData, createdAt: string): Uint8Array<ArrayBuffer> {
  const { blocks, fabrics, quilts, settings } = data
  const content = {
    app: 'QuiltPro',
    formatVersion: FORMAT_VERSION,
    createdAt,
    blocks,
    fabrics,
    quilts,
    settings,
  }
  return new Uint8Array(zipSync({ [BACKUP_FILE]: strToU8(JSON.stringify(content)) }))
}

function readContent(bytes: Uint8Array): unknown {
  try {
    const file = unzipSync(bytes)[BACKUP_FILE]
    return file ? JSON.parse(strFromU8(file)) : null
  } catch {
    return null
  }
}

export function readBackup(bytes: Uint8Array): BackupReading {
  const content = readContent(bytes)
  const header = headerSchema.safeParse(content)
  if (!header.success) return { status: 'failed', reason: 'notABackup' }
  if (header.data.formatVersion > FORMAT_VERSION) {
    return { status: 'failed', reason: 'madeByNewerApp' }
  }
  const result = backupSchema.safeParse(content)
  if (!result.success) return { status: 'failed', reason: 'damaged' }
  const { createdAt, blocks, fabrics, quilts, settings } = result.data
  return { status: 'ready', backup: { createdAt, blocks, fabrics, quilts, settings } }
}

export function recordsToMerge<T extends RecordBase>(current: T[], incoming: T[]): T[] {
  const currentById = new Map(current.map((record) => [record.id, record]))
  return incoming.filter((record) => {
    const existing = currentById.get(record.id)
    return !existing || record.updatedAt > existing.updatedAt
  })
}

export function countRestore<T extends RecordBase>(current: T[], incoming: T[]): RestoreCount {
  const visible = incoming.filter((record) => record.deletedAt === null)
  const currentIds = new Set(current.map((record) => record.id))
  const merged = recordsToMerge(current, visible)
  const added = merged.filter((record) => !currentIds.has(record.id)).length
  return {
    total: visible.length,
    added,
    updated: merged.length - added,
    kept: visible.length - merged.length,
  }
}

export function needsBackupReminder(
  records: RecordBase[],
  lastBackupAt: string | null,
  today: Date,
): boolean {
  const unsaved = records.filter((record) => !lastBackupAt || record.updatedAt > lastBackupAt)
  if (unsaved.length === 0) return false
  const waitingSince =
    lastBackupAt ?? unsaved.map((record) => record.createdAt).sort((a, b) => a.localeCompare(b))[0]!
  return today.getTime() - Date.parse(waitingSince) > REMINDER_DAYS * DAY
}
