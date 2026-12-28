import type { PiecedBlock, Rotation, Unit } from '../../src/domain/types'
import { inches } from '../../src/domain/units'

const cornerSquare = (id: string, row: number, col: number): Unit => ({
  id,
  kind: 'square',
  row,
  col,
  rowSpan: 1,
  colSpan: 1,
  rotation: 0,
  slots: ['B'],
})

const goose = (id: string, row: number, col: number, rotation: Rotation): Unit => {
  const isSideways = rotation === 90 || rotation === 270
  return {
    id,
    kind: 'flyingGeese',
    row,
    col,
    rowSpan: isSideways ? 2 : 1,
    colSpan: isSideways ? 1 : 2,
    rotation,
    slots: ['A', 'A', 'B'],
  }
}

export const sawtoothStar: PiecedBlock = {
  gridSize: 4,
  cell: inches(3),
  slots: [
    { id: 'A', label: 'Star', defaultFabricId: null, color: '#B4535A' },
    { id: 'B', label: 'Background', defaultFabricId: null, color: '#F7F1E3' },
  ],
  units: [
    cornerSquare('top-left', 0, 0),
    goose('top', 0, 1, 180),
    cornerSquare('top-right', 0, 3),
    goose('left', 1, 0, 90),
    {
      id: 'center',
      kind: 'square',
      row: 1,
      col: 1,
      rowSpan: 2,
      colSpan: 2,
      rotation: 0,
      slots: ['A'],
    },
    goose('right', 1, 3, 270),
    cornerSquare('bottom-left', 3, 0),
    goose('bottom', 3, 1, 0),
    cornerSquare('bottom-right', 3, 3),
  ],
}
