import * as fc from 'fast-check'
import { describe, expect, test } from 'vitest'
import { buildBlockGuide } from '../../src/domain/guide'
import { makeTemplate, placeUnit } from '../../src/domain/editing'
import type { PiecedBlock } from '../../src/domain/types'
import starterBlocks from '../../src/features/blocks/starterBlocks.json'
import { sawtoothStar } from '../golden/sawtoothStar'
import { randomBlock } from './randomBlock'

const starters = starterBlocks as (PiecedBlock & { key: string })[]
const starter = (key: string) => starters.find((block) => block.key === key)!

function readyGuide(block: PiecedBlock, quantity = 1) {
  const guide = buildBlockGuide(block, quantity)
  if (guide.status !== 'ready') throw new Error(`The guide is ${guide.status}`)
  return guide
}

describe('Sawtooth Star guide', () => {
  test('cutting list is grouped by fabric, largest first, with a total', () => {
    const guide = readyGuide(sawtoothStar)
    expect(guide.cutGroups.map((group) => [group.name, group.rows.map((row) => row.size)])).toEqual(
      [
        ['Star', ['6½" × 6½"', '3⅞" × 3⅞"']],
        ['Background', ['7¼" × 7¼"', '3½" × 3½"']],
      ],
    )
    expect(guide.totalPieces).toBe(10)
    expect(readyGuide(sawtoothStar, 30).totalPieces).toBe(300)
  })

  test('steps go from geese to the final check, and each has a diagram', () => {
    const { steps } = readyGuide(sawtoothStar)
    expect(steps.map((step) => step.title)).toEqual([
      'Make 4 flying geese, four at a time',
      'Join 3 parts side by side for row 1',
      'Join 3 parts side by side for row 2',
      'Join 3 parts side by side for row 3',
      'Join 3 parts top to bottom to finish the block',
      'Your block should measure 12½" square',
    ])
    expect(steps[0]!.lines.at(-1)).toBe('Each should measure 3½" × 6½".')
    expect(steps.every((step) => step.frames.length > 0)).toBe(true)
  })
})

test('geese left over from groups of four get their own step', () => {
  const block: PiecedBlock = {
    ...sawtoothStar,
    units: [0, 1, 2, 3].flatMap((row) =>
      [0, 2].map((col) => ({
        id: `goose-${row}-${col}`,
        ...makeTemplate('flyingGeese', 'B', 'A'),
        row,
        col,
      })),
    ),
  }
  const sixGeese = placeUnit(block, { ...makeTemplate('square', 'A', 'B'), rowSpan: 2, colSpan: 2 }, { row: 0, col: 0 }, () => 'corner')
  const titles = readyGuide(sixGeese).steps.map((step) => step.title)
  expect(titles[0]).toBe('Make 4 flying geese, four at a time')
  expect(titles[1]).toBe('Make 2 flying geese, one at a time')
})

test('an odd number of half-square triangles mentions the spare', () => {
  const lines = readyGuide(starter('card-trick')).steps[0]!.lines
  expect(lines).toContain('You will have one spare unit.')
  const evenLines = readyGuide(starter('card-trick'), 2).steps[0]!.lines
  expect(evenLines).not.toContain('You will have one spare unit.')
})

test('blocks that cannot have a guide say why', () => {
  expect(buildBlockGuide({ ...sawtoothStar, units: [] }, 1)).toEqual({
    status: 'unfinished',
    emptyCells: 16,
  })
  expect(buildBlockGuide(sawtoothStar, 1, new Set(['A']))).toEqual({
    status: 'directionalTriangles',
    slotIds: ['A'],
  })
})

test('no wording uses decimals, and every diagram stays inside its frame', () => {
  fc.assert(
    fc.property(randomBlock(), fc.integer({ min: 1, max: 30 }), (block, quantity) => {
      const guide = buildBlockGuide(block, quantity)
      if (guide.status !== 'ready') return
      const words = [
        ...guide.steps.flatMap((step) => [step.title, ...step.lines]),
        ...guide.cutGroups.flatMap((group) => group.rows.map((row) => row.size)),
      ].join(' ')
      expect(words).not.toMatch(/\d\.\d|undefined|NaN/)
      for (const frame of guide.steps.flatMap((step) => step.frames)) {
        for (const { x, y } of frame.shapes.flatMap((shape) => shape.points)) {
          expect(x).toBeGreaterThanOrEqual(-1e-9)
          expect(y).toBeGreaterThanOrEqual(-1e-9)
          expect(x).toBeLessThanOrEqual(frame.width + 1e-9)
          expect(y).toBeLessThanOrEqual(frame.height + 1e-9)
        }
      }
      expect(new Set(guide.steps.map((step) => step.id)).size).toBe(guide.steps.length)
    }),
  )
})
