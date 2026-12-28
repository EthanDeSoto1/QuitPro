import { describe, expect, test } from 'vitest'
import { type Section, splitBlock } from '../../src/domain/assembly'
import { type CutUse, needsForBlock, planCutting } from '../../src/domain/cutting'
import { patchArea, patchesForBlock } from '../../src/domain/pieces'
import type { PiecedBlock } from '../../src/domain/types'
import expectedResults from './starter-blocks-expected.json'
import starterBlocks from '../../src/features/blocks/starterBlocks.json'

const blocks = starterBlocks as (PiecedBlock & { key: string; name: string })[]

const useNames: Record<CutUse, string> = {
  wholePiece: 'piece',
  halfSquareTrianglePairs: 'halfSquareTriangle',
  cutOnceDiagonally: 'threeTriangleLarge',
  cutTwiceDiagonally: 'quarterTriangles',
  fourGeeseCenter: 'gooseFour',
  fourGeeseCorners: 'gooseFourSides',
  singleGooseCenter: 'gooseSingle',
  singleGooseCorners: 'gooseSingleSides',
}

type SplitTree = string | { rows: SplitTree[] } | { cols: SplitTree[] }

function toTree(section: Section): SplitTree {
  if (section.type === 'unit') return section.unit.id
  const parts = section.parts.map(toTree)
  return section.direction === 'stacked' ? { rows: parts } : { cols: parts }
}

function toRow(slot: string, use: string, width: number, height: number, quantity: number) {
  const [short, long] = [width, height].sort((a, b) => a - b)
  return `${slot} ${use} ${short}x${long}: ${quantity}`
}

describe('starter blocks match separately calculated answers', () => {
  test.each(blocks.map((block) => ({ name: block.name, block })))('$name', ({ block }) => {
    const expected = expectedResults.find((result) => result.key === block.key)!
    const patches = patchesForBlock(block)
    expect(block.gridSize * block.cell).toBe(expected.finishedSize)
    expect(patches).toHaveLength(expected.patchCount)

    const areas: Record<string, number> = {}
    for (const patch of patches) {
      areas[patch.slotId] = (areas[patch.slotId] ?? 0) + patchArea(patch)
    }
    expect(areas).toEqual(expected.finishedAreaBySlot)

    const split = splitBlock(block)
    expect(split.status === 'ready' && toTree(split.section)).toEqual(expected.splitTree)

    for (const [quantity, rows] of Object.entries(expected.cuts)) {
      const plan = planCutting(needsForBlock(block, Number(quantity)))
      if (plan.status !== 'ready') throw new Error('The cutting plan is not ready')
      const actual = plan.cuts.map((cut) =>
        toRow(cut.fabricId, useNames[cut.use], cut.width, cut.height, cut.quantity),
      )
      const wanted = rows.map((row) =>
        toRow(row.slot, row.use, row.width, row.height, row.quantity),
      )
      expect(actual.sort()).toEqual(wanted.sort())
    }
  })
})
