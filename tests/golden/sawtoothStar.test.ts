import { describe, expect, test } from 'vitest'
import { planAssembly } from '../../src/domain/assembly'
import { type Cut, needsForBlock, planCutting } from '../../src/domain/cutting'
import { formatEighths, formatSize, inches } from '../../src/domain/units'
import {
  eighthYardsToBuy,
  finishedQuiltSize,
  lengthForCuts,
  planBacking,
  planBinding,
} from '../../src/domain/yardage'
import { sawtoothStar } from './sawtoothStar'

function cutsFor(blocks: number): Cut[] {
  const plan = planCutting(needsForBlock(sawtoothStar, blocks))
  if (plan.status !== 'ready') throw new Error('The cutting plan is not ready')
  return plan.cuts
}

function yardsOf(fabricId: string, blocks: number): string {
  const length = lengthForCuts(cutsFor(blocks).filter((cut) => cut.fabricId === fabricId))
  if (length.status !== 'ready') throw new Error('The yardage is not ready')
  return formatEighths(eighthYardsToBuy({ pieces: length.length }))
}

describe('12 inch Sawtooth Star', () => {
  test('cutting list', () => {
    const list = cutsFor(1).map(
      (cut) => `${cut.fabricId}: ${cut.quantity} at ${formatSize(cut.width, cut.height)}`,
    )
    expect(list).toEqual([
      'B: 1 at 7¼" × 7¼"',
      'B: 4 at 3½" × 3½"',
      'A: 1 at 6½" × 6½"',
      'A: 4 at 3⅞" × 3⅞"',
    ])
  })

  test('steps', () => {
    const plan = planAssembly(sawtoothStar)
    if (plan.status !== 'ready') throw new Error('The steps are not ready')
    expect(plan.steps.map((step) => step.text)).toEqual([
      'Make 4 flying geese. Each should measure 3½" × 6½".',
      'Join 3 parts side by side for row 1. Press the seams left. It should measure 3½" × 12½".',
      'Join 3 parts side by side for row 2. Press the seams right. It should measure 6½" × 12½".',
      'Join 3 parts side by side for row 3. Press the seams left. It should measure 3½" × 12½".',
      'Join 3 parts top to bottom to finish the block. Press the seams to one side, or press them open. It should measure 12½" square.',
      'Your block should measure 12½" square.',
    ])
  })
})

describe('Sawtooth Star quilts with no sashing or borders', () => {
  test.each([
    { size: 'Baby', cols: 3, rows: 4, a: '1', b: '1¼', binding: '⅜', strips: 5, backing: '2½' },
    { size: 'Throw', cols: 5, rows: 6, a: '2½', b: '2⅝', binding: '⅝', strips: 8, backing: '4½' },
    { size: 'Twin', cols: 6, rows: 8, a: '4', b: '4¼', binding: '¾', strips: 10, backing: '6¾' },
    { size: 'Queen', cols: 8, rows: 9, a: '5⅞', b: '6¼', binding: '⅞', strips: 12, backing: '8¾' },
    { size: 'King', cols: 9, rows: 9, a: '6¾', b: '7', binding: '⅞', strips: 12, backing: '9¾' },
  ])('$size', ({ cols, rows, a, b, binding, strips, backing }) => {
    const quilt = finishedQuiltSize({ rows, cols, blockSize: inches(12) })
    const bindingPlan = planBinding(quilt)
    expect(yardsOf('A', rows * cols)).toBe(a)
    expect(yardsOf('B', rows * cols)).toBe(b)
    expect(bindingPlan.strips).toBe(strips)
    expect(formatEighths(eighthYardsToBuy({ pieces: 0, strips: bindingPlan.length }))).toBe(binding)
    expect(formatEighths(planBacking(quilt).eighthYards)).toBe(backing)
  })
})
