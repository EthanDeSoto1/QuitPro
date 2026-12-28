import * as fc from 'fast-check'
import type { PiecedBlock, Rotation, Unit, UnitKind } from '../../src/domain/types'
import { slotCounts } from '../../src/domain/pieces'

const slotIds = ['A', 'B', 'C']
const rotations: Rotation[] = [0, 90, 180, 270]
const squareKinds: UnitKind[] = ['square', 'hst', 'qst', 'threeTriangle']

type Pick = (count: number) => number
type Candidate = Omit<Unit, 'id' | 'slots'>

function candidatesAt(
  row: number,
  col: number,
  isFree: (row: number, col: number, rowSpan: number, colSpan: number) => boolean,
  withGeese: boolean,
): Candidate[] {
  const candidates: Candidate[] = []
  const spans = [1, 2, 3]
  for (const rowSpan of spans) {
    for (const colSpan of spans) {
      if (!isFree(row, col, rowSpan, colSpan)) continue
      const place = { row, col, rowSpan, colSpan }
      if (rowSpan === colSpan) {
        for (const kind of squareKinds) {
          for (const rotation of rotations) candidates.push({ ...place, kind, rotation })
        }
        continue
      }
      candidates.push({ ...place, kind: 'rectangle', rotation: 0 })
      if (!withGeese) continue
      if (colSpan === rowSpan * 2) {
        candidates.push({ ...place, kind: 'flyingGeese', rotation: 0 })
        candidates.push({ ...place, kind: 'flyingGeese', rotation: 180 })
      }
      if (rowSpan === colSpan * 2) {
        candidates.push({ ...place, kind: 'flyingGeese', rotation: 90 })
        candidates.push({ ...place, kind: 'flyingGeese', rotation: 270 })
      }
    }
  }
  return candidates
}

function buildBlock(gridSize: number, cell: number, pick: Pick, withGeese: boolean): PiecedBlock {
  const taken = new Set<number>()
  const units: Unit[] = []
  const isFree = (row: number, col: number, rowSpan: number, colSpan: number) => {
    if (row + rowSpan > gridSize || col + colSpan > gridSize) return false
    for (let r = row; r < row + rowSpan; r++) {
      for (let c = col; c < col + colSpan; c++) if (taken.has(r * gridSize + c)) return false
    }
    return true
  }

  for (let index = 0; index < gridSize * gridSize; index++) {
    if (taken.has(index)) continue
    const candidates = candidatesAt(
      Math.floor(index / gridSize),
      index % gridSize,
      isFree,
      withGeese,
    )
    const chosen = candidates[pick(candidates.length)]!
    for (let r = chosen.row; r < chosen.row + chosen.rowSpan; r++) {
      for (let c = chosen.col; c < chosen.col + chosen.colSpan; c++) taken.add(r * gridSize + c)
    }
    const slots = Array.from(
      { length: slotCounts[chosen.kind] },
      () => slotIds[pick(slotIds.length)]!,
    )
    units.push({ ...chosen, id: `unit-${index}`, slots })
  }

  return {
    gridSize,
    cell,
    slots: slotIds.map((id) => ({ id, label: id, defaultFabricId: null, color: '#808080' })),
    units,
  }
}

export function randomBlock({ withGeese = true } = {}): fc.Arbitrary<PiecedBlock> {
  return fc
    .record({
      gridSize: fc.integer({ min: 2, max: 8 }),
      cell: fc.integer({ min: 4, max: 24 }).map((half) => half * 2),
      choices: fc.array(fc.nat(100_000), { minLength: 30, maxLength: 320 }),
    })
    .map(({ gridSize, cell, choices }) => {
      let next = 0
      const pick: Pick = (count) => choices[next++ % choices.length]! % count
      return buildBlock(gridSize, cell, pick, withGeese)
    })
}
