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

export type PathNode = {
  x: number
  y: number
  inX: number
  inY: number
  outX: number
  outY: number
}

export type AppliquePiece = {
  id: string
  name: string
  nodes: PathNode[]
  holes: PathNode[][]
  slotId: SlotId
  groupId: string | null
}

export type TracedPhoto = {
  photoId: string
  x: number
  y: number
  width: number
  opacity: number
}

export type AppliqueDesign = RecordBase & {
  name: string
  width: number
  height: number
  slots: { id: SlotId; label: string; color: string }[]
  pieces: AppliquePiece[]
  trace: TracedPhoto | null
}

export type Photo = RecordBase & {
  bytes: Uint8Array<ArrayBuffer>
  width: number
  height: number
}

export type PrintDirection = 'mirrored' | 'notMirrored'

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

export type QuiltCell = {
  row: number
  col: number
  blockId: string | null
  plainFabricId: string | null
  rotation: Rotation
  slotFabrics: Record<SlotId, FabricId>
}

export type QuiltStatus = 'planning' | 'cutting' | 'sewing' | 'quilting' | 'finished'

export type Quilt = RecordBase & {
  name: string
  status: QuiltStatus
  rows: number
  cols: number
  blockSize: Eighths
  sashing: { width: Eighths; fabricId: FabricId; cornerstoneFabricId: FabricId } | null
  borders: { width: Eighths; fabricId: FabricId }[]
  bindingFabricId: FabricId | null
  backingFabricId: FabricId | null
  cells: QuiltCell[]
  applique: AppliquePlacement[]
}

export type Fabric = RecordBase & {
  name: string
  color: string
  photoId: string | null
  pixelsPerInch: number | null
  mirrorTiles: boolean
  yardsOwned: number
  directional: boolean
}

export type Settings = {
  usableWidth: Eighths
  extraPercent: number
  bindingStrip: Eighths
  paper: 'letter' | 'a4'
  printerCorrection: number
  printDirection: PrintDirection | null
  lastBackupAt: string | null
}
