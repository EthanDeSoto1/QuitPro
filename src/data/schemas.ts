import { z } from 'zod'
import { findBlockProblems } from '../domain/pieces'
import { MAX_BORDERS, MAX_ROWS } from '../domain/quiltLayout'
import type {
  AppliqueDesign,
  AppliquePlacement,
  Block,
  Fabric,
  PathNode,
  Photo,
  Quilt,
  QuiltCell,
  Settings,
  Unit,
} from '../domain/types'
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
  mirrorTiles: z.boolean().default(false),
  yardsOwned: z.number().nonnegative().multipleOf(0.125),
  directional: z.boolean(),
})

const quiltCellSchema: z.ZodType<QuiltCell> = z
  .strictObject({
    row: z.number().int().nonnegative(),
    col: z.number().int().nonnegative(),
    blockId: id.nullable(),
    plainFabricId: id.nullable(),
    rotation: z.literal([0, 90, 180, 270]),
    slotFabrics: z.record(z.string(), id),
  })
  .refine((cell) => cell.blockId === null || cell.plainFabricId === null, {
    message: 'A place holds a block or a plain fabric, not both',
  })

export const quiltSchema: z.ZodType<Quilt> = z
  .strictObject({
    ...recordFields,
    name: z.string(),
    status: z.enum(['planning', 'cutting', 'sewing', 'quilting', 'finished']),
    rows: wholeSize.max(MAX_ROWS),
    cols: wholeSize.max(MAX_ROWS),
    blockSize: wholeSize,
    sashing: z
      .strictObject({ width: wholeSize, fabricId: id, cornerstoneFabricId: id })
      .nullable(),
    borders: z.array(z.strictObject({ width: wholeSize, fabricId: id })).max(MAX_BORDERS),
    bindingFabricId: id.nullable(),
    backingFabricId: id.nullable(),
    cells: z.array(quiltCellSchema),
    applique: z.array(placementSchema),
  })
  .refine(
    ({ rows, cols, cells }) => {
      const places = new Set(cells.map(({ row, col }) => `${row},${col}`))
      const isInside = cells.every(({ row, col }) => row < rows && col < cols)
      return isInside && cells.length === rows * cols && places.size === cells.length
    },
    { message: 'The quilt layout is broken' },
  )

const pathSchema: z.ZodType<PathNode[]> = z
  .array(
    z.strictObject({
      x: z.number(),
      y: z.number(),
      inX: z.number(),
      inY: z.number(),
      outX: z.number(),
      outY: z.number(),
    }),
  )
  .min(2)

export const appliqueDesignSchema: z.ZodType<AppliqueDesign> = z
  .strictObject({
    ...recordFields,
    name: z.string(),
    width: z.number().positive(),
    height: z.number().positive(),
    slots: z.array(z.strictObject({ id, label: z.string(), color })).min(1),
    pieces: z.array(
      z.strictObject({
        id,
        name: z.string(),
        nodes: pathSchema,
        holes: z.array(pathSchema),
        slotId: id,
        groupId: id.nullable(),
      }),
    ),
    trace: z
      .strictObject({
        photoId: id,
        x: z.number(),
        y: z.number(),
        width: z.number().positive(),
        opacity: z.number().min(0).max(1),
      })
      .nullable(),
  })
  .refine(
    ({ slots, pieces }) => {
      const slotIds = new Set(slots.map((slot) => slot.id))
      return (
        hasUniqueIds(slots) &&
        hasUniqueIds(pieces) &&
        pieces.every((piece) => slotIds.has(piece.slotId))
      )
    },
    { message: 'The appliqué design is broken' },
  )

export const photoDetailsSchema: z.ZodType<Omit<Photo, 'bytes'>> = z.strictObject({
  ...recordFields,
  width: wholeSize,
  height: wholeSize,
})

export const settingsSchema: z.ZodType<Settings> = z.strictObject({
  usableWidth: wholeSize,
  extraPercent: z.number().int().nonnegative(),
  bindingStrip: wholeSize,
  paper: z.enum(['letter', 'a4']),
  printerCorrection: z.number().min(0.9).max(1.1),
  printDirection: z.enum(['mirrored', 'notMirrored']).nullable().default(null),
  lastBackupAt: date.nullable(),
})
