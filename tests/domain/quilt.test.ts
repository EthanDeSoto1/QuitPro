import * as fc from 'fast-check'
import { describe, expect, test } from 'vitest'
import { newBlock, newQuilt, newSolidFabric } from '../../src/data/records'
import {
  alternateBrushes,
  changeGridSize,
  clearCell,
  countEmptyPlaces,
  fabricsInQuilt,
  fillQuilt,
  fillQuiltRow,
  findCell,
  placeInCell,
  type QuiltBrush,
  recolorCells,
  rotateCell,
  slotUse,
  swapFabric,
} from '../../src/domain/quiltEditing'
import {
  borderRects,
  cellRect,
  gridForPreset,
  placeAt,
  quiltPresets,
  quiltSize,
  type Rect,
  sashingRects,
} from '../../src/domain/quiltLayout'
import type { Quilt } from '../../src/domain/types'
import { inches } from '../../src/domain/units'
import { sawtoothStar } from '../golden/sawtoothStar'

const solid = (name: string, color: string) =>
  newSolidFabric({ name, color, yardsOwned: 0, directional: false })
const navy = solid('Navy', '#27364F')
const gold = solid('Gold', '#D9A441')
const star = newBlock('Star', sawtoothStar)
const fabrics = new Map([navy, gold].map((fabric) => [fabric.id, fabric]))
const blocks = new Map([[star.id, star]])
const starBrush: QuiltBrush = { kind: 'block', blockId: star.id }
const goldBrush: QuiltBrush = { kind: 'plain', fabricId: gold.id }
const baby = newQuilt('Baby', { rows: 4, cols: 3, blockSize: inches(12) })

const areaOf = (rects: Rect[]) => rects.reduce((sum, { width, height }) => sum + width * height, 0)

describe('quilt sizes', () => {
  test.each([
    ['Baby', 4, 3],
    ['Throw', 6, 5],
    ['Twin', 8, 6],
    ['Queen', 9, 8],
    ['King', 9, 9],
  ])('%s from 12 inch blocks is %i rows of %i', (name, rows, cols) => {
    const preset = quiltPresets.find((candidate) => candidate.name === name)!
    expect(gridForPreset(preset, { blockSize: inches(12), sashing: null, borders: [] })).toEqual({
      rows,
      cols,
    })
    const quilt = newQuilt(name, { rows, cols, blockSize: inches(12) })
    expect(quiltSize(quilt)).toEqual({ width: preset.width, height: preset.height })
  })

  test('a preset allows for sashing and borders', () => {
    const throwSize = quiltPresets.find(({ name }) => name === 'Throw')!
    const options = {
      blockSize: inches(12),
      sashing: { width: inches(2), fabricId: 'a', cornerstoneFabricId: 'b' },
      borders: [{ width: inches(4), fabricId: 'a' }],
    }
    const grid = gridForPreset(throwSize, options)
    expect(grid).toEqual({ rows: 5, cols: 4 })
    expect(quiltSize({ ...grid, ...options })).toEqual({ width: inches(62), height: inches(76) })
  })

  test('a king with 2 inch sashing and two borders matches a hand calculation', () => {
    const king: Quilt = {
      ...newQuilt('King', { rows: 9, cols: 9, blockSize: inches(12) }),
      sashing: { width: inches(2), fabricId: navy.id, cornerstoneFabricId: gold.id },
      borders: [
        { width: inches(1.5), fabricId: gold.id },
        { width: inches(6), fabricId: navy.id },
      ],
    }
    expect(quiltSize(king)).toEqual({ width: inches(139), height: inches(139) })
  })
})

test('blocks, sashing and borders fill any quilt exactly', () => {
  const width = fc.integer({ min: 1, max: 64 })
  fc.assert(
    fc.property(
      fc.integer({ min: 1, max: 9 }),
      fc.integer({ min: 1, max: 9 }),
      fc.integer({ min: 16, max: 160 }),
      fc.option(width),
      fc.array(width, { maxLength: 3 }),
      (rows, cols, blockSize, sashingWidth, borderWidths) => {
        const quilt: Quilt = {
          ...newQuilt('Any', { rows, cols, blockSize }),
          sashing: sashingWidth
            ? { width: sashingWidth, fabricId: 'a', cornerstoneFabricId: 'b' }
            : null,
          borders: borderWidths.map((border) => ({ width: border, fabricId: 'c' })),
        }
        const cells = quilt.cells.map((cell) => cellRect(quilt, cell))
        const all = [...cells, ...sashingRects(quilt), ...borderRects(quilt)]
        const size = quiltSize(quilt)
        expect(areaOf(all)).toBe(size.width * size.height)
        for (const { x, y, width: rectWidth, height } of all) {
          expect(Math.min(x, y)).toBeGreaterThanOrEqual(0)
          expect(x + rectWidth).toBeLessThanOrEqual(size.width)
          expect(y + height).toBeLessThanOrEqual(size.height)
        }
        for (const cell of quilt.cells) {
          const { x, y } = cellRect(quilt, cell)
          const place = { row: cell.row, col: cell.col }
          expect(placeAt(quilt, { x, y })).toEqual(place)
          expect(placeAt(quilt, { x: x + blockSize - 0.1, y: y + blockSize - 0.1 })).toEqual(place)
        }
        for (const { x, y, width: strip, height } of sashingRects(quilt)) {
          expect(placeAt(quilt, { x: x + strip / 2, y: y + height / 2 })).toBeNull()
        }
      },
    ),
  )
})

describe('filling a quilt', () => {
  test('place, turn and clear one block', () => {
    let quilt = placeInCell(baby, { row: 1, col: 2 }, starBrush)
    quilt = rotateCell(quilt, { row: 1, col: 2 })
    expect(findCell(quilt, { row: 1, col: 2 })).toMatchObject({ blockId: star.id, rotation: 90 })
    expect(placeInCell(quilt, { row: 1, col: 2 }, starBrush)).toBe(quilt)
    expect(countEmptyPlaces(clearCell(quilt, { row: 1, col: 2 }))).toBe(12)
    expect(rotateCell(baby, { row: 0, col: 0 })).toBe(baby)
  })

  test('fill a row, the whole quilt, or alternate two', () => {
    expect(countEmptyPlaces(fillQuiltRow(baby, 0, starBrush))).toBe(9)
    expect(countEmptyPlaces(fillQuilt(baby, goldBrush))).toBe(0)
    const checkered = alternateBrushes(baby, starBrush, goldBrush)
    expect(checkered.cells.filter((cell) => cell.blockId)).toHaveLength(6)
    expect(findCell(checkered, { row: 0, col: 1 })!.plainFabricId).toBe(gold.id)
    expect(findCell(checkered, { row: 1, col: 1 })!.blockId).toBe(star.id)
  })

  test('changing the grid keeps the blocks that still fit', () => {
    const quilt = placeInCell(baby, { row: 1, col: 1 }, starBrush)
    const larger = changeGridSize(quilt, 5, 6)
    expect(larger.cells).toHaveLength(30)
    expect(findCell(larger, { row: 1, col: 1 })!.blockId).toBe(star.id)
    expect(countEmptyPlaces(changeGridSize(quilt, 1, 1))).toBe(1)
  })
})

describe('fabrics', () => {
  const filled = fillQuilt(baby, starBrush)

  test('blocks show their own colors until a fabric is chosen', () => {
    const cell = filled.cells[0]!
    expect(slotUse(cell, star, 'A', fabrics)).toMatchObject({ fabricId: null, color: '#B4535A' })
    const recolored = recolorCells(filled, { A: navy.id }, ({ row }) => row === 0)
    expect(slotUse(recolored.cells[0]!, star, 'A', fabrics).color).toBe('#27364F')
    expect(fabricsInQuilt(recolored, blocks, fabrics).map((use) => use.name)).toEqual([
      'Navy',
      'Background',
      'Star',
    ])
  })

  test('swapping a fabric changes it everywhere at once', () => {
    const quilt: Quilt = {
      ...alternateBrushes(baby, starBrush, { kind: 'plain', fabricId: navy.id }),
      sashing: { width: 16, fabricId: navy.id, cornerstoneFabricId: gold.id },
      borders: [{ width: 16, fabricId: navy.id }],
      bindingFabricId: navy.id,
    }
    const withNavyStars = swapFabric(quilt, 'color:#B4535A', navy.id, blocks, fabrics)
    const allGold = swapFabric(withNavyStars, navy.id, gold.id, blocks, fabrics)
    expect(fabricsInQuilt(allGold, blocks, fabrics).map((use) => use.name)).toEqual([
      'Gold',
      'Background',
    ])
    expect(allGold.backingFabricId).toBeNull()
  })
})
