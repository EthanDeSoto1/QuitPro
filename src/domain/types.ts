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

export type RecordBase = {
  id: string
  createdAt: string
  updatedAt: string
  deletedAt: string | null
  schemaVersion: number
}

export type AppliquePlacement = {
  id: string
  designId: string
  x: number
  y: number
  scale: number
  rotation: number
  flipped: boolean
  slotFabrics: Record<SlotId, string>
}

export type Block = RecordBase &
  PiecedBlock & {
    name: string
    applique: AppliquePlacement[]
  }

export type Fabric = RecordBase & {
  name: string
  color: string
  photoId: string | null
  pixelsPerInch: number | null
  yardsOwned: number
  directional: boolean
}

export type Settings = {
  usableWidth: Eighths
  extraPercent: number
  bindingStrip: Eighths
  paper: 'letter' | 'a4'
  printerCorrection: number
  lastBackupAt: string | null
}
