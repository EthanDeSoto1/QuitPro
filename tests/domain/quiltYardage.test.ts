import { describe, expect, test } from 'vitest'
import {
  newAppliqueDesign,
  newBlock,
  newQuilt,
  newSolidFabric,
} from '../../src/data/records'
import { newPlacement } from '../../src/domain/applique'
import { makeShape } from '../../src/domain/appliqueShapes'
import { fillQuilt } from '../../src/domain/quiltEditing'
import { planQuilt, stashChanges } from '../../src/domain/quiltYardage'
import type { Block, Fabric, Quilt } from '../../src/domain/types'
import { formatEighths, inches } from '../../src/domain/units'
import { sawtoothStar } from '../golden/sawtoothStar'

const settings = { usableWidth: inches(40), extraPercent: 10, bindingStrip: inches(2.5) }
const star = newBlock('Star', sawtoothStar)
const fabric = (name: string, yardsOwned = 0, directional = false) =>
  newSolidFabric({ name, color: '#112233', yardsOwned, directional })

function plan(quilt: Quilt, blocks: Block[], fabrics: Fabric[] = [], designs = new Map()) {
  const byId = <T extends { id: string }>(items: T[]) =>
    new Map(items.map((item) => [item.id, item]))
  return planQuilt(quilt, { blocks: byId(blocks), fabrics: byId(fabrics), designs }, settings)
}

function starQuilt(rows: number, cols: number, fabrics: Fabric[]): Quilt {
  const quilt = newQuilt('Stars', { rows, cols, blockSize: inches(12) })
  const filled = fillQuilt(quilt, { kind: 'block', blockId: star.id })
  const slotFabrics = { A: fabrics[0]!.id, B: fabrics[1]!.id }
  return {
    ...filled,
    cells: filled.cells.map((cell) => ({ ...cell, slotFabrics })),
    bindingFabricId: fabrics[2]!.id,
    backingFabricId: fabrics[3]!.id,
  }
}

const yards = (result: ReturnType<typeof plan>) =>
  result.needs.map(({ needed }) =>
    needed.status === 'ready' ? formatEighths(needed.eighthYards) : needed.status,
  )

describe('yardage for a whole quilt', () => {
  test.each([
    ['Baby', 4, 3, ['1', '1¼', '⅜', '2½']],
    ['Throw', 6, 5, ['2½', '2⅝', '⅝', '4½']],
    ['Twin', 8, 6, ['4', '4¼', '¾', '6¾']],
    ['Queen', 9, 8, ['5⅞', '6¼', '⅞', '8¾']],
    ['King', 9, 9, ['6¾', '7', '⅞', '9¾']],
  ] as const)('%s Sawtooth Star matches the plan', (_name, rows, cols, expected) => {
    const fabrics = ['Star', 'Background', 'Binding', 'Backing'].map((name) => fabric(name))
    const result = plan(starQuilt(rows, cols, fabrics), [star], fabrics)
    const byName = [...result.needs].sort(
      (a, b) =>
        fabrics.findIndex(({ id }) => id === a.use.key) -
        fabrics.findIndex(({ id }) => id === b.use.key),
    )
    expect(yards({ ...result, needs: byName })).toEqual(expected)
  })

  test('one fabric used everywhere is added up before rounding', () => {
    const one = fabric('One')
    const result = plan(starQuilt(4, 3, [one, one, one, one]), [star], [one])
    expect(result.needs).toHaveLength(1)
    expect(result.needs[0]!.needed).toEqual({ status: 'ready', eighthYards: 41 })
  })

  test('owned fabric is taken off what to buy', () => {
    const fabrics = [fabric('Star', 0.5), fabric('Background', 3), fabric('C'), fabric('D')]
    const { needs } = plan(starQuilt(4, 3, fabrics), [star], fabrics)
    const need = (index: number) => needs.find(({ use }) => use.key === fabrics[index]!.id)!
    expect(need(0).toBuy).toBe(4)
    expect(need(1).toBuy).toBe(0)
    expect(stashChanges(needs)).toHaveLength(2)
    expect(stashChanges(needs)).toContainEqual({
      fabricId: fabrics[0]!.id,
      before: 0.5,
      after: 0,
    })
    expect(stashChanges(needs)).toContainEqual({
      fabricId: fabrics[1]!.id,
      before: 3,
      after: 1.75,
    })
  })

  test('a one-way print in triangles is not guessed, and other fabrics still are', () => {
    const fabrics = [fabric('Star', 0, true), fabric('Background'), fabric('C'), fabric('D')]
    const { needs } = plan(starQuilt(4, 3, fabrics), [star], fabrics)
    const statuses = new Map(needs.map(({ use, needed }) => [use.name, needed]))
    expect(statuses.get('Star')).toEqual({ status: 'directionalTriangles' })
    expect(statuses.get('Background')).toEqual({ status: 'ready', eighthYards: 10 })
  })

  test('plain squares over the fabric width need wide fabric', () => {
    const plain = fabric('Plain')
    const quilt = fillQuilt(newQuilt('Big', { rows: 1, cols: 1, blockSize: inches(48) }), {
      kind: 'plain',
      fabricId: plain.id,
    })
    const [need] = plan(quilt, [], [plain]).needs
    expect(need!.needed.status).toBe('needsWideFabric')
    expect(need!.toBuy).toBeNull()
  })

  test('empty places and unfinished blocks are reported', () => {
    const half = { ...star, id: 'half', name: 'Half', units: star.units.slice(1) }
    const quilt = newQuilt('Mix', { rows: 1, cols: 2, blockSize: inches(12) })
    quilt.cells[0]!.blockId = 'half'
    const result = plan(quilt, [half])
    expect(result.unfinishedBlocks).toEqual(['Half'])
    expect(result.emptyPlaces).toBe(1)
  })

  test('appliqué pieces use their box plus half an inch on every side', () => {
    const base = newAppliqueDesign('Dot', { width: 10, height: 10 })
    const slot = base.slots[0]!.id
    const circle = makeShape('circle', { x: 5, y: 5 }, slot, () => 'circle')
    const design = { ...base, pieces: [circle] }
    const quilt = newQuilt('Quilt', { rows: 1, cols: 1, blockSize: inches(12) })
    const placement = newPlacement(design, { x: 6, y: 6 }, 100, {}, 'one')
    const placed = { ...quilt, applique: [placement, { ...placement, id: 'two', scale: 2 }] }
    const { appliqueCuts } = plan(placed, [], [], new Map([[design.id, design]]))
    const widths = circle.nodes.map(({ x }) => x)
    const width = Math.max(...widths) - Math.min(...widths)
    expect(appliqueCuts.map((cut) => cut.width)).toEqual([
      inches(width * 2 + 1),
      inches(width + 1),
    ])
  })

  test('sashing and borders are counted', () => {
    const fabrics = ['A', 'B', 'C', 'D', 'Sash', 'Border'].map((name) => fabric(name))
    const quilt = {
      ...starQuilt(4, 3, fabrics),
      sashing: {
        width: inches(2),
        fabricId: fabrics[4]!.id,
        cornerstoneFabricId: fabrics[0]!.id,
      },
      borders: [{ width: inches(4), fabricId: fabrics[5]!.id }],
    }
    const result = plan(quilt, [star], fabrics)
    expect(result.size).toEqual({ width: inches(48), height: inches(62) })
    const need = (index: number) =>
      result.needs.find(({ use }) => use.key === fabrics[index]!.id)!.needed
    expect(need(4)).toEqual({ status: 'ready', eighthYards: 4 })
    expect(need(5)).toEqual({ status: 'ready', eighthYards: 6 })
  })

  test('blocks are cut one design at a time, so the cuts match the steps for each block', () => {
    const [red, blue, cream] = ['Red', 'Blue', 'Cream'].map((name) => fabric(name))
    const quilt = newQuilt('Two', { rows: 1, cols: 2, blockSize: inches(12) })
    const goose: Block = {
      ...star,
      id: 'goose',
      gridSize: 2,
      cell: inches(6),
      units: [
        { id: 'g1', kind: 'flyingGeese', row: 0, col: 0, rowSpan: 1, colSpan: 2, rotation: 0, slots: ['A', 'A', 'B'] },
        { id: 'g2', kind: 'flyingGeese', row: 1, col: 0, rowSpan: 1, colSpan: 2, rotation: 0, slots: ['A', 'A', 'B'] },
      ],
    }
    quilt.cells = quilt.cells.map((cell, index) => ({
      ...cell,
      blockId: index === 0 ? 'goose' : 'other',
      slotFabrics: { A: red!.id, B: cream!.id },
    }))
    const other = { ...goose, id: 'other' }
    const uses = plan(quilt, [goose, other], [red!, blue!, cream!]).pieceCuts.map(({ use }) => use)
    expect(new Set(uses)).toEqual(new Set(['singleGooseCenter', 'singleGooseCorners']))
  })

  test('two slots with the same fabric become one', () => {
    const red = fabric('Red')
    const result = plan(starQuilt(1, 1, [red, red, red, red]), [star], [red])
    const [group] = result.blockGroups
    expect(group!.block.slots).toHaveLength(1)
    expect(new Set(group!.block.units.flatMap((unit) => unit.slots)).size).toBe(1)
  })
})
