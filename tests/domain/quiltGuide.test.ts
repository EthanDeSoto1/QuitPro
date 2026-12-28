import { PDFDocument } from 'pdf-lib'
import { describe, expect, test } from 'vitest'
import { newBlock, newQuilt, newSolidFabric } from '../../src/data/records'
import { fillQuilt } from '../../src/domain/quiltEditing'
import { buildQuiltGuide } from '../../src/domain/quiltGuide'
import { planQuilt } from '../../src/domain/quiltYardage'
import type { Quilt } from '../../src/domain/types'
import { inches } from '../../src/domain/units'
import { makeQuiltGuidePdf } from '../../src/pdf/quiltGuidePdf'
import { sawtoothStar } from '../golden/sawtoothStar'

const settings = { usableWidth: inches(40), extraPercent: 10, bindingStrip: inches(2.5) }
const star = newBlock('Star', sawtoothStar)
const fabric = (name: string) =>
  newSolidFabric({ name, color: '#112233', yardsOwned: 0, directional: false })
const [sash, corner, border] = ['Sash', 'Corner', 'Border'].map(fabric) as [
  ReturnType<typeof fabric>,
  ReturnType<typeof fabric>,
  ReturnType<typeof fabric>,
]
const library = {
  blocks: new Map([[star.id, star]]),
  fabrics: new Map([sash, corner, border].map((item) => [item.id, item])),
  designs: new Map(),
}

function guideFor(changes: Partial<Quilt>, rows = 4, cols = 3) {
  const empty = newQuilt('Stars', { rows, cols, blockSize: inches(12) })
  const quilt = { ...fillQuilt(empty, { kind: 'block', blockId: star.id }), ...changes }
  const plan = planQuilt(quilt, library, settings)
  return { plan, guide: buildQuiltGuide(quilt, library, plan) }
}

const textOf = (guide: ReturnType<typeof guideFor>['guide'], id: string) =>
  guide.steps.find((step) => step.id === id)?.lines.join(' ')

const full = {
  sashing: { width: inches(2), fabricId: sash.id, cornerstoneFabricId: corner.id },
  borders: [{ width: inches(4), fabricId: border.id }],
}

describe('guide for a whole quilt', () => {
  test('a plain baby quilt', () => {
    const { guide } = guideFor({})
    expect(guide.steps.map(({ id }) => id)).toEqual([
      'layout',
      'rows',
      'joinRows',
      'backing',
      'layers',
      'binding',
    ])
    expect(textOf(guide, 'rows')).toContain('Each row should measure 36½" × 12½"')
    expect(textOf(guide, 'joinRows')).toContain('should measure 36½" × 48½"')
    expect(guide.blocks).toHaveLength(1)
    expect(guide.blocks[0]!.guide.status).toBe('ready')
  })

  test('sashing and a border give the sizes worked out by hand', () => {
    const { guide, plan } = guideFor(full)
    expect(plan.size).toEqual({ width: inches(48), height: inches(62) })
    expect(textOf(guide, 'rows')).toContain('Sew a 2½" × 12½" strip')
    expect(textOf(guide, 'rows')).toContain('Each row should measure 40½" × 12½"')
    expect(textOf(guide, 'sashingRows')).toContain('Sew 3 strips of 12½" × 2½"')
    expect(textOf(guide, 'sashingRows')).toContain('Each should measure 40½" × 2½"')
    expect(textOf(guide, 'joinRows')).toContain('should measure 40½" × 54½"')
    expect(textOf(guide, 'border-0')).toContain('Cut two pieces 54½" long')
    expect(textOf(guide, 'border-0')).toContain('Cut two pieces 48½" long')
    expect(textOf(guide, 'border-0')).toContain('should now measure 48½" × 62½"')
  })

  test('the cuts for all the blocks are what the block steps use', () => {
    const { guide } = guideFor(full)
    const blockCuts = guide.blocks.flatMap(({ guide: block }) =>
      block.status === 'ready'
        ? block.cutGroups.flatMap(({ rows }) => rows.map((row) => `${row.quantity} ${row.size}`))
        : [],
    )
    const quiltCuts = guide.cutGroups.flatMap(({ rows }) =>
      rows
        .filter((row) => row.id.startsWith('piece'))
        .map((row) => `${row.quantity} ${row.size}`),
    )
    expect(quiltCuts.sort()).toEqual(blockCuts.sort())
  })

  test('one block or one column still makes sense', () => {
    expect(guideFor({}, 1, 1).guide.steps.map(({ id }) => id)).not.toContain('rows')
    const column = guideFor({ sashing: full.sashing }, 3, 1).guide.steps.map(({ id }) => id)
    expect(column).toEqual(['layout', 'joinRows', 'backing', 'layers', 'binding'])
  })

  test('prints as a PDF', async () => {
    const { guide, plan } = guideFor(full)
    const bytes = await makeQuiltGuidePdf({
      name: 'Stars',
      size: '48" × 62"',
      plan,
      guide,
      yardage: plan.needs.map(({ use }) => ({ use, needed: '1 yd', owned: '0 yd', toBuy: '1 yd' })),
      notes: ['A note'],
      paper: 'letter',
    })
    const pdf = await PDFDocument.load(bytes)
    expect(pdf.getTitle()).toBe('Stars guide')
    expect(pdf.getPageCount()).toBeGreaterThan(3)
  })
})
