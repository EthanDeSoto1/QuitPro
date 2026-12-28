export type Eighths = number
export type Rotation = 0 | 90 | 180 | 270
export type SlotId = string
export type FabricId = string

export type UnitKind =
  | 'square'
  | 'rectangle'
  | 'hst'
  | 'qst'
  | 'threeTriangle'
  | 'flyingGeese'

export type Unit = {
  id: string
  kind: UnitKind
  row: number
  col: number
  rowSpan: number
  colSpan: number
  rotation: Rotation
  slots: SlotId[]
}

export type BlockSlot = {
  id: SlotId
  label: string
  defaultFabricId: FabricId | null
  color: string
}

export type PiecedBlock = {
  gridSize: number
  cell: Eighths
  slots: BlockSlot[]
  units: Unit[]
}
