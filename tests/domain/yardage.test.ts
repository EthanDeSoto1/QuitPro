import * as fc from 'fast-check'
import { describe, expect, test } from 'vitest'
import { needsForBlock, planCutting } from '../../src/domain/cutting'
import type { PiecedBlock } from '../../src/domain/types'
import { formatEighths, inches } from '../../src/domain/units'
import {
  battingSize,
  eighthYardsToBuy,
  finishedQuiltSize,
  lengthForCuts,
  planBacking,
  planBinding,
  planBorders,
  sashingCuts,
} from '../../src/domain/yardage'
import { randomBlock } from './randomBlock'

const size = (width: number, height: number) => ({ width: inches(width), height: inches(height) })
const piece = (width: number, height: number, quantity: number) => ({
  ...size(width, height),
  quantity,
})

describe('length of fabric', () => {
  test('baby Sawtooth Star, fabric A: 13 plus 19⅜ inches', () => {
    expect(lengthForCuts([piece(6.5, 6.5, 12)])).toEqual({ status: 'ready', length: inches(13) })
    expect(lengthForCuts([piece(3.875, 3.875, 48)])).toEqual({
      status: 'ready',
      length: inches(19.375),
    })
  })

  test('the piece is turned when that uses less fabric', () => {
    const cuts = [piece(3.5, 12.5, 3)]
    expect(lengthForCuts(cuts)).toEqual({ status: 'ready', length: inches(3.5) })
    expect(lengthForCuts(cuts, { isDirectional: true })).toEqual({
      status: 'ready',
      length: inches(12.5),
    })
  })

  test('equal sizes share strips even when they are listed apart', () => {
    const together = lengthForCuts([piece(3.5, 3.5, 11)])
    expect(lengthForCuts([piece(3.5, 3.5, 5), piece(3.5, 3.5, 6)])).toEqual(together)
    expect(lengthForCuts([piece(3.5, 12.5, 1), piece(12.5, 3.5, 2)])).toEqual({
      status: 'ready',
      length: inches(3.5),
    })
  })

  test('a piece over 40 inches both ways needs wide fabric', () => {
    expect(lengthForCuts([piece(48.5, 48.5, 1)])).toEqual({
      status: 'needsWideFabric',
      ...size(48.5, 48.5),
    })
    expect(lengthForCuts([piece(48.5, 3.5, 1)])).toEqual({ status: 'ready', length: inches(48.5) })
    expect(lengthForCuts([piece(48.5, 3.5, 1)], { isDirectional: true }).status).toBe(
      'needsWideFabric',
    )
  })

  test('a piece exactly as wide as the fabric fits', () => {
    expect(lengthForCuts([piece(40, 40, 1)])).toEqual({ status: 'ready', length: inches(40) })
  })
})

describe('yards to buy', () => {
  test.each([
    [45, '1⅜'],
    [90, '2¾'],
    [180, '5½'],
    [225, '6⅞'],
    [360, '11'],
    [0, '0'],
  ])('%i inches of pieces with 10%% extra is %s yards', (length, yards) => {
    expect(formatEighths(eighthYardsToBuy({ pieces: inches(length) }))).toBe(yards)
  })

  test('strips skip the extra and one fabric is rounded only once', () => {
    expect(eighthYardsToBuy({ pieces: 0, strips: inches(4.5) })).toBe(1)
    expect(eighthYardsToBuy({ pieces: inches(2), strips: inches(2) })).toBe(1)
  })
})

describe('quilt size, sashing and borders', () => {
  const layout = { rows: 4, cols: 3, blockSize: inches(12), sashingWidth: inches(2) }

  test('finished size counts blocks, sashing between them and both sides of every border', () => {
    expect(finishedQuiltSize({ ...layout, borderWidths: [inches(2), inches(5)] })).toEqual(
      size(3 * 12 + 2 * 2 + 14, 4 * 12 + 3 * 2 + 14),
    )
  })

  test('sashing pieces and cornerstones', () => {
    const cuts = sashingCuts({ ...layout, sashingFabricId: 'S', cornerstoneFabricId: 'C' })
    expect(cuts).toEqual([
      { fabricId: 'S', ...piece(2.5, 12.5, 8), use: 'wholePiece' },
      { fabricId: 'S', ...piece(12.5, 2.5, 9), use: 'wholePiece' },
      { fabricId: 'C', ...piece(2.5, 2.5, 6), use: 'wholePiece' },
    ])
  })

  test('sides go on first, then top and bottom, and each border surrounds the last', () => {
    const [inner, outer] = planBorders(size(48, 56), [inches(5), inches(2)])
    expect(inner).toEqual({
      sideLength: inches(56.5),
      topAndBottomLength: inches(58.5),
      strips: 7,
      stripWidth: inches(5.5),
      length: inches(38.5),
      sizeAfter: size(58, 66),
    })
    expect(outer).toMatchObject({
      sideLength: inches(66.5),
      topAndBottomLength: inches(62.5),
      sizeAfter: size(62, 70),
    })
  })
})

describe('binding, backing and batting', () => {
  test('binding strips still reach around after the joins', () => {
    fc.assert(
      fc.property(fc.integer({ min: 80, max: 1200 }), fc.integer({ min: 80, max: 1200 }), (w, h) => {
        const { strips, stripWidth } = planBinding({ width: w, height: h })
        const needed = 2 * (w + h) + inches(12)
        const reach = (count: number) => count * inches(40) - (count - 1) * stripWidth
        expect(reach(strips)).toBeGreaterThanOrEqual(needed)
        expect(reach(strips - 1)).toBeLessThan(needed)
      }),
    )
  })

  test('backing picks the seam direction that uses less fabric', () => {
    expect(planBacking(size(36, 48))).toEqual({
      ...size(44, 56),
      panels: 2,
      panelLength: inches(44),
      seams: 'flat',
      eighthYards: 20,
    })
    expect(planBacking(size(60, 72))).toMatchObject({
      panels: 2,
      panelLength: inches(80),
      seams: 'upright',
    })
  })

  test('a small backing needs one panel, and one seam uses up an inch', () => {
    expect(planBacking(size(32, 40))).toMatchObject({ panels: 1, seams: 'none' })
    expect(planBacking(size(71, 100))).toMatchObject({ panels: 2, seams: 'upright' })
    expect(planBacking(size(72, 100)).panels).toBe(3)
  })

  test('batting is 8 inches larger each way', () => {
    expect(battingSize(size(60, 72))).toEqual(size(68, 80))
  })
})

test('more copies of a random block without geese never need less fabric', () => {
  fc.assert(
    fc.property(
      randomBlock({ withGeese: false }),
      fc.integer({ min: 1, max: 40 }),
      (block, quantity) => {
        const lengthOf = (design: PiecedBlock, copies: number, fabricId: string) => {
          const plan = planCutting(needsForBlock(design, copies))
          if (plan.status !== 'ready') throw new Error('The cutting plan is not ready')
          const length = lengthForCuts(plan.cuts.filter((cut) => cut.fabricId === fabricId))
          return length.status === 'ready' ? length.length : Infinity
        }
        for (const { id } of block.slots) {
          expect(lengthOf(block, quantity + 1, id)).toBeGreaterThanOrEqual(
            lengthOf(block, quantity, id),
          )
        }
      },
    ),
  )
})
