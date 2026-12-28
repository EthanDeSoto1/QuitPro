import {
  strFromU8,
  strToU8,
  type Unzipped,
  unzipSync,
  type Zippable,
  zipSync,
} from 'fflate'
import { z } from 'zod'
import type {
  AppliqueDesign,
  Block,
  Fabric,
  Photo,
  Quilt,
  RecordBase,
  Settings,
} from '../domain/types'
import {
  appliqueDesignSchema,
  blockSchema,
  fabricSchema,
  photoDetailsSchema,
  quiltSchema,
  settingsSchema,
} from './schemas'

const BACKUP_FILE = 'quiltpro.json'
const FORMAT_VERSION = 4
const REMINDER_DAYS = 14
const DAY = 24 * 60 * 60 * 1000

export type AppData = {
  blocks: Block[]
  fabrics: Fabric[]
  quilts: Quilt[]
  designs: AppliqueDesign[]
  photos: Photo[]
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
  formatVersion: z.literal([1, 2, 3, FORMAT_VERSION]),
  createdAt: z.iso.datetime(),
  blocks: z.array(blockSchema),
  fabrics: z.array(fabricSchema),
  quilts: z.array(quiltSchema).default([]),
  designs: z.array(appliqueDesignSchema).default([]),
  photos: z.array(photoDetailsSchema).default([]),
  settings: settingsSchema,
})

function photoPath(id: string): string {
  return `photos/${id}.jpg`
}

export function packBackup(data: AppData, createdAt: string): Uint8Array<ArrayBuffer> {
  const { photos, ...records } = data
  const content = {
    app: 'QuiltPro',
    formatVersion: FORMAT_VERSION,
    createdAt,
    ...records,
    photos: photos.map(({ bytes: _, ...details }) => details),
  }
  const files: Zippable = { [BACKUP_FILE]: strToU8(JSON.stringify(content)) }
  for (const photo of photos) files[photoPath(photo.id)] = [photo.bytes, { level: 0 }]
  return new Uint8Array(zipSync(files))
}

function openFile(file: Uint8Array): { files: Unzipped; content: unknown } | null {
  try {
    const files = unzipSync(file)
    const main = files[BACKUP_FILE]
    return main ? { files, content: JSON.parse(strFromU8(main)) } : null
  } catch {
    return null
  }
}

function attachPhotos(details: Omit<Photo, 'bytes'>[], files: Unzipped): Photo[] | null {
  const photos = details.flatMap((photo) => {
    const bytes = files[photoPath(photo.id)]
    return bytes ? [{ ...photo, bytes: new Uint8Array(bytes) }] : []
  })
  return photos.length === details.length ? photos : null
}

export function readBackup(file: Uint8Array): BackupReading {
  const opened = openFile(file)
  const header = headerSchema.safeParse(opened?.content)
  if (!opened || !header.success) return { status: 'failed', reason: 'notABackup' }
  if (header.data.formatVersion > FORMAT_VERSION) {
    return { status: 'failed', reason: 'madeByNewerApp' }
  }
  const result = backupSchema.safeParse(opened.content)
  if (!result.success) return { status: 'failed', reason: 'damaged' }
  const { app: _, formatVersion: __, photos: details, ...records } = result.data
  const photos = attachPhotos(details, opened.files)
  if (!photos) return { status: 'failed', reason: 'damaged' }
  return { status: 'ready', backup: { ...records, photos } }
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
