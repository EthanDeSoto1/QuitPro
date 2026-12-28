import * as fc from 'fast-check'
import { describe, expect, test } from 'vitest'
import { planAssembly, type Section, splitBlock } from '../../src/domain/assembly'
import type { PiecedBlock, Unit, UnitKind } from '../../src/domain/types'
import { inches } from '../../src/domain/units'
import { sawtoothStar } from '../golden/sawtoothStar'
import { randomBlock } from './randomBlock'

const place = (
  id: string,
  kind: UnitKind,
  [row, col, rowSpan, colSpan]: [number, number, number, number],
  slots: string[],
): Unit => ({ id, kind, row, col, rowSpan, colSpan, rotation: 0, slots })

const blockOf = (gridSize: number, units: Unit[]): PiecedBlock => ({
  gridSize,
  cell: inches(3),
  slots: sawtoothStar.slots,
  units,
})

const spinningUnits = [
  place('top', 'rectangle', [0, 0, 1, 2], ['A']),
  place('right', 'rectangle', [0, 2, 2, 1], ['A']),
  place('bottom', 'rectangle', [2, 1, 1, 2], ['A']),
  place('left', 'rectangle', [1, 0, 2, 1], ['A']),
  place('center', 'square', [1, 1, 1, 1], ['B']),
]

function textOf(block: PiecedBlock, quantity = 1): string[] {
  const plan = planAssembly(block, quantity)
  if (plan.status !== 'ready') throw new Error('The steps are not ready')
  return plan.steps.map((step) => step.text)
}

function unitIdsIn(section: Section): string[] {
  return section.type === 'unit' ? [section.unit.id] : section.parts.flatMap(unitIdsIn)
}

function expectPartsToFill(section: Section): void {
  if (section.type === 'unit') return
  const { region, direction, parts } = section
  const isStacked = direction === 'stacked'
  let edge = isStacked ? region.row : region.col
  for (const part of parts) {
    expect(isStacked ? part.region.row : part.region.col).toBe(edge)
    expect(isStacked ? part.region.colSpan : part.region.rowSpan).toBe(
      isStacked ? region.colSpan : region.rowSpan,
    )
    edge += isStacked ? part.region.rowSpan : part.region.colSpan
    expectPartsToFill(part)
  }
  expect(edge).toBe(isStacked ? region.row + region.rowSpan : region.col + region.colSpan)
}

describe('partial seams', () => {
  test('the 3×3 spinning layout names every unit involved', () => {
    expect(planAssembly(blockOf(3, spinningUnits))).toEqual({
      status: 'partialSeam',
      groups: [
        {
          region: { row: 0, col: 0, rowSpan: 3, colSpan: 3 },
          unitIds: ['top', 'right', 'bottom', 'left', 'center'],
        },
      ],
    })
  })

  test('only the spinning part of a larger block is named', () => {
    const block = blockOf(4, [
      ...spinningUnits,
      place('side', 'rectangle', [0, 3, 4, 1], ['A']),
      place('base', 'rectangle', [3, 0, 1, 3], ['A']),
    ])
    const plan = planAssembly(block)
    expect(plan.status === 'partialSeam' && plan.groups[0]!.unitIds).toEqual(
      spinningUnits.map((unit) => unit.id),
    )
  })
})

describe('steps', () => {
  const ninePatch = blockOf(
    3,
    Array.from({ length: 9 }, (_, index) =>
      place(
        `unit-${index}`,
        'square',
        [Math.floor(index / 3), index % 3, 1, 1],
        [index % 2 === 0 ? 'A' : 'B'],
      ),
    ),
  )

  test('identical rows become one step with a quantity', () => {
    expect(textOf(ninePatch)).toEqual([
      'Join 3 parts side by side for row 1 and for row 3. Make 2. Press the seams left. Each should measure 3½" × 9½".',
      'Join 3 parts side by side for row 2. Press the seams right. It should measure 3½" × 9½".',
      'Join 3 parts top to bottom to finish the block. Press the seams to one side, or press them open. It should measure 9½" square.',
      'Your block should measure 9½" square.',
    ])
  })

  test('quantities cover every block', () => {
    expect(textOf(sawtoothStar, 30)[0]).toBe(
      'Make 120 flying geese. Each should measure 3½" × 6½".',
    )
    expect(textOf(ninePatch, 30)[0]).toContain('Make 60.')
  })

  test('half-square triangles press toward the darker fabric', () => {
    const block = blockOf(2, [
      place('a', 'hst', [0, 0, 1, 1], ['A', 'B']),
      { ...place('b', 'hst', [0, 1, 1, 1], ['B', 'A']), rotation: 180 },
      place('c', 'rectangle', [1, 0, 1, 2], ['B']),
    ])
    const plan = planAssembly(block)
    if (plan.status !== 'ready') throw new Error('The steps are not ready')
    expect(plan.steps[0]).toMatchObject({ type: 'makeUnits', quantity: 2, pressToward: 'A' })
    expect(plan.steps[0]!.text).toBe(
      'Make 2 half-square triangles. Press toward the darker fabric. Each should measure 3½" square.',
    )
  })

  test('mirror-image three-triangle units are separate steps', () => {
    const block = blockOf(2, [
      place('a', 'threeTriangle', [0, 0, 1, 1], ['A', 'B', 'B']),
      place('b', 'threeTriangle', [0, 1, 1, 1], ['B', 'B', 'A']),
      place('c', 'rectangle', [1, 0, 1, 2], ['B']),
    ])
    const plan = planAssembly(block)
    if (plan.status !== 'ready') throw new Error('The steps are not ready')
    expect(plan.steps.filter((step) => step.type === 'makeUnits')).toHaveLength(2)
  })

  test('a block split into columns first presses up and down', () => {
    const block = blockOf(2, [
      place('a', 'rectangle', [0, 0, 2, 1], ['A']),
      place('b', 'square', [0, 1, 1, 1], ['A']),
      place('c', 'square', [1, 1, 1, 1], ['B']),
    ])
    expect(textOf(block)[0]).toBe(
      'Join 2 parts top to bottom for column 2. Press the seams down. It should measure 3½" × 6½".',
    )
  })
})

test('random designs either split into every unit exactly once or name a partial seam', () => {
  fc.assert(
    fc.property(randomBlock(), (block) => {
      const split = splitBlock(block)
      if (split.status === 'partialSeam') {
        for (const group of split.groups) expect(group.unitIds.length).toBeGreaterThanOrEqual(5)
        return
      }
      expect(unitIdsIn(split.section).sort()).toEqual(block.units.map((unit) => unit.id).sort())
      expectPartsToFill(split.section)
    }),
  )
})
