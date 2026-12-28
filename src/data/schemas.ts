import { z } from 'zod'
import { findBlockProblems } from '../domain/pieces'
import type { AppliquePlacement, Block, Fabric, Settings, Unit } from '../domain/types'
import { SCHEMA_VERSION } from './records'

const id = z.string().min(1)
const date = z.iso.datetime()
const color = z.string().regex(/^#[0-9a-fA-F]{6}$/)
const wholeSize = z.number().int().positive()

const recordFields = {
  id,
  createdAt: date,
  updatedAt: date,
  deletedAt: date.nullable(),
  schemaVersion: z.literal(SCHEMA_VERSION),
}

const unitSchema: z.ZodType<Unit> = z.strictObject({
  id,
  kind: z.enum(['square', 'rectangle', 'hst', 'qst', 'threeTriangle', 'flyingGeese']),
  row: z.number().int(),
  col: z.number().int(),
  rowSpan: z.number().int(),
  colSpan: z.number().int(),
  rotation: z.literal([0, 90, 180, 270]),
  slots: z.array(id),
})

const placementSchema: z.ZodType<AppliquePlacement> = z.strictObject({
  id,
  designId: id,
  x: z.number(),
  y: z.number(),
  scale: z.number().positive(),
  rotation: z.number(),
  flipped: z.boolean(),
  slotFabrics: z.record(z.string(), z.string()),
})

function hasUniqueIds(items: { id: string }[]): boolean {
  return new Set(items.map((item) => item.id)).size === items.length
}

export const blockSchema: z.ZodType<Block> = z
  .strictObject({
    ...recordFields,
    name: z.string(),
    gridSize: wholeSize,
    cell: wholeSize,
    slots: z
      .array(z.strictObject({ id, label: z.string(), defaultFabricId: id.nullable(), color }))
      .min(1),
    units: z.array(unitSchema),
    applique: z.array(placementSchema),
  })
  .refine((block) => hasUniqueIds(block.slots) && hasUniqueIds(block.units), {
    message: 'Two parts of the block share an id',
  })
  .refine((block) => findBlockProblems(block).every((problem) => problem.kind === 'emptyCell'), {
    message: 'The block layout is broken',
  })

export const fabricSchema: z.ZodType<Fabric> = z.strictObject({
  ...recordFields,
  name: z.string(),
  color,
  photoId: id.nullable(),
  pixelsPerInch: z.number().positive().nullable(),
  yardsOwned: z.number().nonnegative().multipleOf(0.125),
  directional: z.boolean(),
})

export const settingsSchema: z.ZodType<Settings> = z.strictObject({
  usableWidth: wholeSize,
  extraPercent: z.number().int().nonnegative(),
  bindingStrip: wholeSize,
  paper: z.enum(['letter', 'a4']),
  printerCorrection: z.number().min(0.9).max(1.1),
  lastBackupAt: date.nullable(),
})
