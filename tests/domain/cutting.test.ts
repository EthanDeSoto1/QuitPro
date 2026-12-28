import * as fc from 'fast-check'
import { describe, expect, test } from 'vitest'
import {
  type Cut,
  needsForBlock,
  planCutting,
  type UnitNeed,
} from '../../src/domain/cutting'
import {
  flipBlockSideways,
  patchArea,
  patchesForBlock,
  rotateBlock,
} from '../../src/domain/pieces'
import type { PiecedBlock, Rotation } from '../../src/domain/types'
import { formatSize, inches } from '../../src/domain/units'
import { sawtoothStar } from '../golden/sawtoothStar'
import { randomBlock } from './randomBlock'

function readyPlan(needs: UnitNeed[], directional?: ReadonlySet<string>) {
  const plan = planCutting(needs, directional)
  if (plan.status !== 'ready') throw new Error('The cutting plan is not ready')
  return plan
}

function listOf(cuts: Cut[]): string[] {
  return cuts
    .map((cut) => `${cut.fabricId}: ${cut.quantity} at ${formatSize(cut.width, cut.height)}`)
    .sort()
}

const triangle = (fabrics: string[], quantity: number): UnitNeed => ({
  kind: 'hst',
  width: inches(3),
  height: inches(3),
  fabrics,
  quantity,
})

const geese = (quantity: number, fabrics = ['A', 'A', 'B']): UnitNeed => ({
  kind: 'flyingGeese',
  width: inches(6),
  height: inches(3),
  fabrics,
  quantity,
})

describe('cutting formulas', () => {
  test('a 6 inch pinwheel needs two squares of each fabric at 3⅞', () => {
    const pinwheel: PiecedBlock = {
      gridSize: 2,
      cell: inches(3),
      slots: sawtoothStar.slots,
      units: ([0, 90, 270, 180] as Rotation[]).map((rotation, index) => ({
        id: `unit-${index}`,
        kind: 'hst',
        row: Math.floor(index / 2),
        col: index % 2,
        rowSpan: 1,
        colSpan: 1,
        rotation,
        slots: ['A', 'B'],
      })),
    }
    const plan = readyPlan(needsForBlock(pinwheel, 1))
    expect(listOf(plan.cuts)).toEqual(['A: 2 at 3⅞" × 3⅞"', 'B: 2 at 3⅞" × 3⅞"'])
    expect(plan.spares).toEqual([])
  })

  test('three half-square triangles leave one spare, whichever fabric is named first', () => {
    const plan = readyPlan([triangle(['A', 'B'], 2), triangle(['B', 'A'], 1)])
    expect(listOf(plan.cuts)).toEqual(['A: 2 at 3⅞" × 3⅞"', 'B: 2 at 3⅞" × 3⅞"'])
    expect(plan.spares).toEqual([
      { kind: 'hst', size: inches(3), fabrics: ['A', 'B'], quantity: 1 },
    ])
  })

  test('six flying geese are one group of four plus two singles', () => {
    expect(listOf(readyPlan([geese(6)]).cuts)).toEqual([
      'A: 4 at 3½" × 3½"',
      'A: 4 at 3⅞" × 3⅞"',
      'B: 1 at 7¼" × 7¼"',
      'B: 2 at 3½" × 6½"',
    ])
  })

  test('geese with two background fabrics are always made singly', () => {
    expect(listOf(readyPlan([geese(4, ['A', 'C', 'B'])]).cuts)).toEqual([
      'A: 4 at 3½" × 3½"',
      'B: 4 at 3½" × 6½"',
      'C: 4 at 3½" × 3½"',
    ])
  })

  test('quarter-square and three-triangle units share small triangles', () => {
    const size = { width: inches(3), height: inches(3) }
    const plan = readyPlan([
      { kind: 'qst', ...size, fabrics: ['A', 'B', 'A', 'B'], quantity: 1 },
      { kind: 'threeTriangle', ...size, fabrics: ['A', 'C', 'A'], quantity: 1 },
    ])
    expect(listOf(plan.cuts)).toEqual([
      'A: 1 at 4¼" × 4¼"',
      'B: 1 at 4¼" × 4¼"',
      'C: 1 at 3⅞" × 3⅞"',
    ])
  })

  test('triangles are rounded up once for the project, not once for each block', () => {
    const oneTriangle = [triangle(['A', 'B'], 1)]
    const perBlock = readyPlan(oneTriangle).cuts[0]!.quantity
    const project = readyPlan([triangle(['A', 'B'], 10)]).cuts[0]!.quantity
    expect(perBlock).toBe(1)
    expect(project).toBe(5)
  })
})

describe('directional fabrics', () => {
  const rectangle: UnitNeed = {
    kind: 'rectangle',
    width: inches(6),
    height: inches(3),
    fabrics: ['A'],
    quantity: 1,
  }

  test('rectangles keep their direction', () => {
    expect(listOf(readyPlan([rectangle], new Set(['A'])).cuts)).toEqual(['A: 1 at 6½" × 3½"'])
    expect(listOf(readyPlan([rectangle]).cuts)).toEqual(['A: 1 at 3½" × 6½"'])
  })

  test('triangle units are reported as not supported', () => {
    expect(planCutting([triangle(['A', 'B'], 2)], new Set(['B']))).toEqual({
      status: 'notSupported',
      reason: 'directionalTriangles',
      fabricIds: ['B'],
    })
  })
})

test('an unfinished block has no cutting list', () => {
  const unfinishedBlock = { ...sawtoothStar, units: sawtoothStar.units.slice(1) }
  expect(() => needsForBlock(unfinishedBlock, 1)).toThrow('not finished')
})

describe('random designs', () => {
  test('rotating or flipping a block never changes its cutting list', () => {
    fc.assert(
      fc.property(randomBlock(), fc.integer({ min: 1, max: 9 }), (block, quantity) => {
        const cutsOf = (design: PiecedBlock) =>
          listOf(readyPlan(needsForBlock(design, quantity)).cuts)
        expect(cutsOf(rotateBlock(block))).toEqual(cutsOf(block))
        expect(cutsOf(flipBlockSideways(block))).toEqual(cutsOf(block))
      }),
    )
  })

  test('the cut fabric always covers the finished pieces of every fabric', () => {
    fc.assert(
      fc.property(randomBlock(), fc.integer({ min: 1, max: 9 }), (block, quantity) => {
        const { cuts } = readyPlan(needsForBlock(block, quantity))
        for (const { id } of block.slots) {
          const cutArea = cuts
            .filter((cut) => cut.fabricId === id)
            .reduce((sum, cut) => sum + cut.width * cut.height * cut.quantity, 0)
          const finishedArea = patchesForBlock(block)
            .filter((patch) => patch.slotId === id)
            .reduce((sum, patch) => sum + patchArea(patch) * quantity, 0)
          expect(cutArea).toBeGreaterThanOrEqual(finishedArea)
          expect(cutArea > 0).toBe(finishedArea > 0)
        }
      }),
    )
  })
})
