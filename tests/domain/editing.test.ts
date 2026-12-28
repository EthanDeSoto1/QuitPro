import * as fc from 'fast-check'
import { describe, expect, test } from 'vitest'
import {
  cellAt,
  changeGrid,
  countEmptyCells,
  eraseUnit,
  fillRow,
  fitTemplate,
  flipPlacedUnit,
  flipTemplate,
  largestTemplateSize,
  makeTemplate,
  paintPatch,
  placeUnit,
  repeatQuarter,
  resizeRectangle,
  resizeTemplate,
  rotatePlacedUnit,
  rotateTemplate,
  setMainSlot,
  type Symmetry,
  unitAt,
} from '../../src/domain/editing'
import {
  findBlockProblems,
  flipBlockSideways,
  patchesForBlock,
  rotateBlock,
} from '../../src/domain/pieces'
import type { PiecedBlock, UnitKind } from '../../src/domain/types'
import { sawtoothStar } from '../golden/sawtoothStar'
import { randomBlock } from './randomBlock'

let nextId = 0
const newId = () => `new-${nextId++}`
const emptyBlock: PiecedBlock = { ...sawtoothStar, units: [] }
const kinds: UnitKind[] = ['square', 'rectangle', 'hst', 'qst', 'threeTriangle', 'flyingGeese']

function pictureOf(block: PiecedBlock): string[] {
  return patchesForBlock(block)
    .map(({ slotId, points }) => {
      const corners = points.map(({ x, y }) => `${x},${y}`)
      return `${slotId} ${corners.sort().join(' ')}`
    })
    .sort()
}

function realProblems(block: PiecedBlock) {
  return findBlockProblems(block).filter((problem) => problem.kind !== 'emptyCell')
}

test('a Sawtooth Star can be built from a blank 4×4 grid', () => {
  const square = makeTemplate('square', 'B', 'A')
  const goose = rotateTemplate(rotateTemplate(makeTemplate('flyingGeese', 'B', 'A')))
  let block = placeUnit(emptyBlock, square, { row: 0, col: 0 }, newId)
  block = placeUnit(block, goose, { row: 0, col: 1 }, newId)
  block = placeUnit(block, resizeTemplate(setMainSlot(square, 'A'), 2), { row: 1, col: 1 }, newId)
  expect(countEmptyCells(block)).toBe(9)
  const finished = repeatQuarter(block, 'turn', newId)!
  expect(findBlockProblems(finished)).toEqual([])
  expect(pictureOf(finished)).toEqual(pictureOf(sawtoothStar))
})

describe('placing', () => {
  test('a unit replaces everything it touches', () => {
    const block = placeUnit(
      sawtoothStar,
      makeTemplate('square', 'A', 'B'),
      { row: 1, col: 1 },
      newId,
    )
    expect(block.units).toHaveLength(9)
    expect(countEmptyCells(block)).toBe(3)
  })

  test('a unit near the edge moves inside the block', () => {
    const goose = makeTemplate('flyingGeese', 'A', 'B')
    const block = placeUnit(emptyBlock, goose, { row: 0, col: 3 }, newId)
    expect(unitAt(block, { row: 0, col: 2 })).toBeDefined()
    expect(realProblems(block)).toEqual([])
  })

  test('filling a row leaves cells that are too few for the unit', () => {
    const wide = { ...makeTemplate('rectangle', 'A', 'B'), colSpan: 3 }
    expect(countEmptyCells(fillRow(emptyBlock, wide, 0, newId))).toBe(13)
    const geese = makeTemplate('flyingGeese', 'A', 'B')
    expect(countEmptyCells(fillRow(emptyBlock, geese, 2, newId))).toBe(12)
  })
})

describe('changing placed units', () => {
  test('painting changes only the triangle that was tapped', () => {
    const hst = makeTemplate('hst', 'A', 'B')
    const block = placeUnit(emptyBlock, hst, { row: 0, col: 0 }, newId)
    expect(paintPatch(block, { x: 2, y: 2 }, 'A').units[0]!.slots).toEqual(['A', 'A'])
    expect(paintPatch(block, { x: 22, y: 22 }, 'B').units[0]!.slots).toEqual(['B', 'B'])
    expect(paintPatch(block, { x: 90, y: 90 }, 'A')).toBe(block)
  })

  test('erasing removes the whole unit', () => {
    expect(countEmptyCells(eraseUnit(sawtoothStar, { row: 2, col: 2 }))).toBe(4)
    expect(eraseUnit(emptyBlock, { row: 0, col: 0 })).toBe(emptyBlock)
  })

  test('geese turn a quarter when there is room and a half when there is not', () => {
    const goose = makeTemplate('flyingGeese', 'A', 'B')
    const alone = placeUnit(emptyBlock, goose, { row: 0, col: 0 }, newId)
    expect(rotatePlacedUnit(alone, { row: 0, col: 0 }).units[0]).toMatchObject({
      rotation: 90,
      rowSpan: 2,
      colSpan: 1,
    })
    const turned = rotatePlacedUnit(sawtoothStar, { row: 0, col: 1 })
    expect(unitAt(turned, { row: 0, col: 1 })).toMatchObject({ rotation: 0, colSpan: 2 })
  })

  test('flipping keeps the unit in place', () => {
    const hst = makeTemplate('hst', 'A', 'B')
    const block = placeUnit(emptyBlock, hst, { row: 1, col: 0 }, newId)
    expect(flipPlacedUnit(block, { row: 1, col: 0 }).units[0]).toMatchObject({
      row: 1,
      col: 0,
      rotation: 90,
    })
  })
})

describe('templates', () => {
  test('choosing the background fabric swaps the two fabrics', () => {
    expect(setMainSlot(makeTemplate('flyingGeese', 'A', 'B'), 'B').slots).toEqual(['A', 'A', 'B'])
    expect(setMainSlot(makeTemplate('hst', 'A', 'B'), 'C').slots).toEqual(['B', 'C'])
  })

  test('a rectangle never becomes a square', () => {
    const rectangle = makeTemplate('rectangle', 'A', 'B')
    expect(resizeRectangle(rectangle, 'rowSpan', 1, 4)).toMatchObject({ rowSpan: 3, colSpan: 2 })
    expect(resizeRectangle(rectangle, 'colSpan', -1, 4)).toBeNull()
    expect(resizeRectangle(rectangle, 'rowSpan', 1, 2)).toBeNull()
  })

  test.each(kinds)('every size and turn of a %s fits every smaller grid', (kind) => {
    for (let gridSize = 2; gridSize <= 8; gridSize++) {
      const size = largestTemplateSize(kind, 8)
      const large =
        kind === 'rectangle'
          ? { ...makeTemplate(kind, 'A', 'B'), rowSpan: 7, colSpan: 8 }
          : resizeTemplate(makeTemplate(kind, 'A', 'B'), size)
      for (const template of [large, rotateTemplate(large), flipTemplate(large)]) {
        const fitted = fitTemplate(template, gridSize)
        const block = placeUnit({ ...emptyBlock, gridSize }, fitted, { row: 0, col: 0 }, newId)
        expect(block.units).toHaveLength(1)
        expect(realProblems(block)).toEqual([])
      }
    }
  })
})

test('points outside the block have no cell', () => {
  expect(cellAt(sawtoothStar, { x: 95.9, y: 0 })).toEqual({ row: 0, col: 3 })
  expect(cellAt(sawtoothStar, { x: 96, y: 0 })).toBeNull()
  expect(cellAt(sawtoothStar, { x: -1, y: 0 })).toBeNull()
})

test('repeating a quarter is refused when a unit crosses the middle unevenly', () => {
  const wide = { ...makeTemplate('rectangle', 'A', 'B'), colSpan: 3 }
  const block = placeUnit(emptyBlock, wide, { row: 0, col: 0 }, newId)
  expect(repeatQuarter(block, 'mirror', newId)).toBeNull()
})

describe('random designs', () => {
  test('a repeated quarter is always a sound block that keeps its symmetry', () => {
    fc.assert(
      fc.property(
        randomBlock(),
        fc.constantFrom<Symmetry>('mirror', 'turn'),
        (block, symmetry) => {
          const half = Math.ceil(block.gridSize / 2)
          const inQuarter = {
            ...block,
            units: block.units.filter(
              (unit) => unit.row + unit.rowSpan <= half && unit.col + unit.colSpan <= half,
            ),
          }
          const repeated = repeatQuarter(inQuarter, symmetry, newId)
          if (!repeated) return
          expect(realProblems(repeated)).toEqual([])
          expect(new Set(repeated.units.map((unit) => unit.id)).size).toBe(repeated.units.length)
          if (block.gridSize % 2 === 1) return
          const moved = symmetry === 'turn' ? rotateBlock(repeated) : flipBlockSideways(repeated)
          expect(pictureOf(moved)).toEqual(pictureOf(repeated))
        },
      ),
    )
  })

  test('any run of edits leaves a sound block', () => {
    const edit = fc.record({
      action: fc.constantFrom('place', 'fill', 'rotate', 'flip', 'erase', 'grid'),
      kind: fc.constantFrom(...kinds),
      size: fc.integer({ min: 1, max: 4 }),
      turns: fc.integer({ min: 0, max: 3 }),
      row: fc.nat(7),
      col: fc.nat(7),
      gridSize: fc.integer({ min: 2, max: 8 }),
    })
    fc.assert(
      fc.property(randomBlock(), fc.array(edit, { maxLength: 25 }), (start, edits) => {
        let block = start
        for (const { action, kind, size, turns, row, col, gridSize } of edits) {
          const cell = { row: row % block.gridSize, col: col % block.gridSize }
          let template = makeTemplate(kind, 'A', 'B')
          if (kind !== 'rectangle') template = resizeTemplate(template, size)
          for (let count = 0; count < turns; count++) template = rotateTemplate(template)
          template = fitTemplate(template, block.gridSize)
          if (action === 'place') block = placeUnit(block, template, cell, newId)
          if (action === 'fill') block = fillRow(block, template, cell.row, newId)
          if (action === 'rotate') block = rotatePlacedUnit(block, cell)
          if (action === 'flip') block = flipPlacedUnit(block, cell)
          if (action === 'erase') block = eraseUnit(block, cell)
          if (action === 'grid') block = changeGrid(block, gridSize)
          expect(realProblems(block)).toEqual([])
        }
      }),
    )
  })
})
