import * as fc from 'fast-check'
import { strToU8, unzipSync, zipSync } from 'fflate'
import { describe, expect, test } from 'vitest'
import {
  type AppData,
  countRestore,
  needsBackupReminder,
  packBackup,
  readBackup,
  recordsToMerge,
} from '../../src/data/backup'
import {
  copyBlock,
  defaultSettings,
  newAppliqueDesign,
  newBlock,
  newId,
  newPhoto,
  newQuilt,
  newSolidFabric,
} from '../../src/data/records'
import { makeShape } from '../../src/domain/appliqueShapes'
import { placeInCell } from '../../src/domain/quiltEditing'
import type { AppliqueDesign, Block, PiecedBlock, Quilt } from '../../src/domain/types'
import starterBlocks from '../../src/features/blocks/starterBlocks.json'
import { randomBlock } from '../domain/randomBlock'
import { sawtoothStar } from '../golden/sawtoothStar'

const createdAt = '2026-12-28T12:00:00.000Z'
const fabric = newSolidFabric({
  name: 'Sky “blue” 💙',
  color: '#3F6E8C',
  yardsOwned: 1.25,
  directional: false,
})

const quilt: Quilt = {
  ...placeInCell(
    newQuilt('Baby quilt', { rows: 4, cols: 3, blockSize: 96 }),
    { row: 0, col: 0 },
    { kind: 'plain', fabricId: fabric.id },
  ),
  sashing: { width: 16, fabricId: fabric.id, cornerstoneFabricId: fabric.id },
  borders: [{ width: 32, fabricId: fabric.id }],
}

const photo = newPhoto({ bytes: new Uint8Array([255, 216, 1, 2, 3]), width: 4, height: 3 })
const design: AppliqueDesign = {
  ...newAppliqueDesign('Flower', { width: 10, height: 10 }),
  pieces: [makeShape('heart', { x: 5, y: 5 }, 'A', newId)],
  trace: { photoId: photo.id, x: 0, y: 0, width: 10, opacity: 0.4 },
}

const dataWith = (blocks: Block[]): AppData => ({
  blocks,
  fabrics: [fabric],
  quilts: [quilt],
  designs: [design],
  photos: [photo],
  settings: defaultSettings,
})

const editedAt = (block: Block, updatedAt: string): Block => ({ ...block, updatedAt })

describe('backup file', () => {
  test('backup followed by restore gives identical records', () => {
    fc.assert(
      fc.property(fc.array(randomBlock(), { maxLength: 4 }), fc.string(), (designs, name) => {
        const data = dataWith(designs.map((design) => newBlock(name, design)))
        expect(readBackup(packBackup(data, createdAt))).toEqual({
          status: 'ready',
          backup: { ...data, createdAt },
        })
      }),
    )
  })

  test('unfinished and deleted blocks and every starter block are kept', () => {
    const unfinished = newBlock('Half done', {
      ...sawtoothStar,
      units: sawtoothStar.units.slice(3),
    })
    const starters = (starterBlocks as PiecedBlock[]).map((design) => newBlock('Starter', design))
    const data = dataWith([{ ...unfinished, deletedAt: createdAt }, ...starters])
    expect(readBackup(packBackup(data, createdAt))).toMatchObject({ backup: data })
  })

  test('one bad record rejects the whole file', () => {
    const good = newBlock('Good', sawtoothStar)
    const overlapping = { ...good, units: [...good.units, { ...good.units[0]!, id: 'extra' }] }
    const badColor = { ...good, slots: [{ ...good.slots[0]!, color: 'red' }, good.slots[1]!] }
    const unknownField = { ...good, surprise: true }
    for (const bad of [overlapping, badColor, unknownField]) {
      expect(readBackup(packBackup(dataWith([good, bad]), createdAt))).toEqual({
        status: 'failed',
        reason: 'damaged',
      })
    }
  })

  test('a quilt with a missing place is rejected', () => {
    const broken = { ...quilt, cells: quilt.cells.slice(1) }
    const data = { ...dataWith([]), quilts: [broken] }
    expect(readBackup(packBackup(data, createdAt))).toEqual({ status: 'failed', reason: 'damaged' })
  })

  test('a backup with a missing photo is rejected', () => {
    const { photos, ...rest } = dataWith([])
    const { 'quiltpro.json': content } = unzipSync(packBackup({ ...rest, photos }, createdAt))
    expect(readBackup(zipSync({ 'quiltpro.json': content! }))).toEqual({
      status: 'failed',
      reason: 'damaged',
    })
  })

  test('a backup from before quilts existed still opens', () => {
    const { blocks, fabrics, settings } = dataWith([newBlock('Star', sawtoothStar)])
    const { printDirection: _, ...olderSettings } = settings
    const older = { blocks, fabrics, settings: olderSettings }
    const content = { app: 'QuiltPro', formatVersion: 1, createdAt, ...older }
    const file = zipSync({ 'quiltpro.json': strToU8(JSON.stringify(content)) })
    expect(readBackup(file)).toEqual({
      status: 'ready',
      backup: { blocks, fabrics, settings, quilts: [], designs: [], photos: [], createdAt },
    })
  })

  test('other files and newer backups are named as such', () => {
    const zipOf = (content: unknown) =>
      zipSync({ 'quiltpro.json': strToU8(JSON.stringify(content)) })
    const failure = (reason: string) => ({ status: 'failed', reason })
    expect(readBackup(strToU8('hello'))).toEqual(failure('notABackup'))
    expect(readBackup(zipSync({ 'photo.txt': strToU8('hi') }))).toEqual(failure('notABackup'))
    expect(readBackup(zipOf({ app: 'Other', formatVersion: 1 }))).toEqual(failure('notABackup'))
    expect(readBackup(zipOf({ app: 'QuiltPro', formatVersion: 99 }))).toEqual(
      failure('madeByNewerApp'),
    )
  })
})

describe('merging', () => {
  const original = editedAt(newBlock('Star', sawtoothStar), '2026-12-01T00:00:00.000Z')
  const newer = { ...editedAt(original, '2026-12-02T00:00:00.000Z'), name: 'Star, edited' }

  test('the newest edit of each record wins', () => {
    expect(recordsToMerge([original], [newer])).toEqual([newer])
    expect(recordsToMerge([newer], [original])).toEqual([])
    expect(recordsToMerge([original], [original])).toEqual([])
    expect(recordsToMerge([], [original])).toEqual([original])
  })

  test('the preview counts what will happen', () => {
    const other = copyBlock(original)
    const deleted = { ...copyBlock(original), deletedAt: createdAt }
    expect(countRestore([original], [newer, other, deleted])).toEqual({
      total: 2,
      added: 1,
      updated: 1,
      kept: 0,
    })
  })
})

describe('backup reminder', () => {
  const block = {
    ...newBlock('Star', sawtoothStar),
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-10T00:00:00.000Z',
  }

  test('waits until 14 days have passed and something has changed', () => {
    const day = (number: number) => new Date(`2026-12-${number}T01:00:00.000Z`)
    expect(needsBackupReminder([], null, day(28))).toBe(false)
    expect(needsBackupReminder([block], null, day(14))).toBe(false)
    expect(needsBackupReminder([block], null, day(15))).toBe(true)
    expect(needsBackupReminder([block], '2026-12-11T00:00:00.000Z', day(28))).toBe(false)
    expect(needsBackupReminder([block], '2026-12-09T00:00:00.000Z', day(22))).toBe(false)
    expect(needsBackupReminder([block], '2026-12-09T00:00:00.000Z', day(24))).toBe(true)
  })
})
