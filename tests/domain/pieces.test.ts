import * as fc from 'fast-check'
import { describe, expect, test } from 'vitest'
import {
  findBlockProblems,
  flipBlockSideways,
  type Patch,
  patchArea,
  patchesForBlock,
  patchesForUnit,
  type Point,
  rotateBlock,
} from '../../src/domain/pieces'
import type { PiecedBlock, Unit } from '../../src/domain/types'
import { sawtoothStar } from '../golden/sawtoothStar'
import { randomBlock } from './randomBlock'

const unit = (changes: Partial<Unit>): Unit => ({
  id: 'unit',
  kind: 'square',
  row: 0,
  col: 0,
  rowSpan: 1,
  colSpan: 1,
  rotation: 0,
  slots: [],
  ...changes,
})

function middleOf(patch: Patch): [number, number] {
  const count = patch.points.length
  const sum = patch.points.reduce((total, p) => ({ x: total.x + p.x, y: total.y + p.y }), {
    x: 0,
    y: 0,
  })
  return [sum.x / count, sum.y / count]
}

function movedPicture(block: PiecedBlock, move: (point: Point) => Point): string[] {
  return patchesForBlock(block)
    .map(({ slotId, points }) => {
      const corners = points.map(move).map(({ x, y }) => `${x},${y}`)
      return `${slotId} ${corners.sort().join(' ')}`
    })
    .sort()
}

describe('slot order at rotation 0 is clockwise from the top left corner', () => {
  test('half-square triangle: top left, bottom right', () => {
    const patches = patchesForUnit(unit({ kind: 'hst', slots: ['A', 'B'] }), 24)
    expect(patches.map((patch) => [patch.slotId, middleOf(patch)])).toEqual([
      ['A', [8, 8]],
      ['B', [16, 16]],
    ])
  })

  test('quarter-square triangle: top, right, bottom, left', () => {
    const patches = patchesForUnit(unit({ kind: 'qst', slots: ['A', 'B', 'C', 'D'] }), 24)
    expect(patches.map((patch) => [patch.slotId, middleOf(patch)])).toEqual([
      ['A', [12, 4]],
      ['B', [20, 12]],
      ['C', [12, 20]],
      ['D', [4, 12]],
    ])
  })

  test('three-triangle unit: small top, large bottom right, small left', () => {
    const patches = patchesForUnit(unit({ kind: 'threeTriangle', slots: ['A', 'B', 'C'] }), 24)
    expect(patches.map((patch) => [patch.slotId, middleOf(patch), patchArea(patch)])).toEqual([
      ['A', [12, 4], 144],
      ['B', [16, 16], 288],
      ['C', [4, 12], 144],
    ])
  })

  test('flying geese: left corner, right corner, goose pointing up', () => {
    const goose = unit({ kind: 'flyingGeese', colSpan: 2, slots: ['A', 'B', 'C'] })
    const patches = patchesForUnit(goose, 24)
    expect(patches.map((patch) => patch.slotId)).toEqual(['A', 'B', 'C'])
    expect(patches[2]!.points).toEqual([
      { x: 24, y: 0 },
      { x: 48, y: 24 },
      { x: 0, y: 24 },
    ])
    expect(middleOf(patches[0]!)[0]).toBeLessThan(middleOf(patches[1]!)[0])
  })

  test('rotation is clockwise', () => {
    const goose = unit({
      kind: 'flyingGeese',
      rowSpan: 2,
      rotation: 90,
      slots: ['A', 'B', 'C'],
    })
    expect(patchesForUnit(goose, 24)[2]!.points[0]).toEqual({ x: 24, y: 24 })
  })
})

describe('finding unfinished or broken blocks', () => {
  const withUnits = (units: Unit[]): PiecedBlock => ({ ...sawtoothStar, units })

  test('a finished block has no problems', () => {
    expect(findBlockProblems(sawtoothStar)).toEqual([])
  })

  test('a missing unit is an empty cell', () => {
    expect(findBlockProblems(withUnits(sawtoothStar.units.slice(1)))).toEqual([
      { kind: 'emptyCell', cell: { row: 0, col: 0 } },
    ])
  })

  test('two units on one cell overlap', () => {
    const extra = unit({ id: 'extra', slots: ['A'] })
    expect(findBlockProblems(withUnits([...sawtoothStar.units, extra]))).toEqual([
      { kind: 'overlap', cell: { row: 0, col: 0 } },
    ])
  })

  test.each([
    ['geese that are not twice as wide as tall', { kind: 'flyingGeese', slots: ['A', 'A', 'B'] }],
    ['a triangle unit that is not square', { kind: 'hst', colSpan: 2, slots: ['A', 'B'] }],
    ['a square that is not square', { kind: 'square', colSpan: 2, slots: ['A'] }],
    ['a rectangle that is square', { kind: 'rectangle', slots: ['A'] }],
  ] as [string, Partial<Unit>][])('%s has a bad shape', (_name, changes) => {
    const problems = findBlockProblems(withUnits([unit(changes)]))
    expect(problems).toContainEqual({ kind: 'badUnitShape', unitId: 'unit' })
  })

  test('missing slots, unknown slots, outside units and bad grids are found', () => {
    expect(findBlockProblems(withUnits([unit({ slots: [] })]))).toContainEqual({
      kind: 'badSlots',
      unitId: 'unit',
    })
    expect(findBlockProblems(withUnits([unit({ slots: ['Z'] })]))).toContainEqual({
      kind: 'badSlots',
      unitId: 'unit',
    })
    expect(findBlockProblems(withUnits([unit({ col: 4, slots: ['A'] })]))).toContainEqual({
      kind: 'outsideBlock',
      unitId: 'unit',
    })
    expect(findBlockProblems({ ...sawtoothStar, gridSize: 9 })).toEqual([{ kind: 'badGrid' }])
    expect(findBlockProblems({ ...sawtoothStar, cell: 7 })).toEqual([{ kind: 'badGrid' }])
  })
})

describe('random designs', () => {
  test('finished areas add up to the block area', () => {
    fc.assert(
      fc.property(randomBlock(), (block) => {
        expect(findBlockProblems(block)).toEqual([])
        const total = patchesForBlock(block).reduce((sum, patch) => sum + patchArea(patch), 0)
        expect(total).toBe((block.gridSize * block.cell) ** 2)
      }),
    )
  })

  test('rotating and flipping move every patch to the right place', () => {
    fc.assert(
      fc.property(randomBlock(), (block) => {
        const size = block.gridSize * block.cell
        const same = (point: Point) => point
        expect(movedPicture(rotateBlock(block), same)).toEqual(
          movedPicture(block, ({ x, y }) => ({ x: size - y, y: x })),
        )
        expect(movedPicture(flipBlockSideways(block), same)).toEqual(
          movedPicture(block, ({ x, y }) => ({ x: size - x, y })),
        )
        expect(findBlockProblems(rotateBlock(block))).toEqual([])
        expect(findBlockProblems(flipBlockSideways(block))).toEqual([])
      }),
    )
  })
})
