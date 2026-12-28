import { emptyCells } from '../domain/quiltEditing'
import type { Block, Fabric, PiecedBlock, Quilt, RecordBase, Settings } from '../domain/types'
import {
  DEFAULT_BINDING_STRIP,
  DEFAULT_EXTRA_PERCENT,
  DEFAULT_USABLE_WIDTH,
} from '../domain/yardage'

export const SCHEMA_VERSION = 1

export const defaultSettings: Settings = {
  usableWidth: DEFAULT_USABLE_WIDTH,
  extraPercent: DEFAULT_EXTRA_PERCENT,
  bindingStrip: DEFAULT_BINDING_STRIP,
  paper: 'letter',
  printerCorrection: 1,
  lastBackupAt: null,
}

export function newId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
}

export function now(): string {
  return new Date().toISOString()
}

function newRecord(): RecordBase {
  const createdAt = now()
  return {
    id: newId(),
    createdAt,
    updatedAt: createdAt,
    deletedAt: null,
    schemaVersion: SCHEMA_VERSION,
  }
}

export function newBlock(name: string, design: PiecedBlock): Block {
  const { gridSize, cell, slots, units } = structuredClone(design)
  return { ...newRecord(), name, gridSize, cell, slots, units, applique: [] }
}

export function copyBlock(block: Block): Block {
  return { ...structuredClone(block), ...newRecord(), name: `${block.name} copy` }
}

export function newQuilt(
  name: string,
  layout: Pick<Quilt, 'rows' | 'cols' | 'blockSize'>,
): Quilt {
  return {
    ...newRecord(),
    name,
    status: 'planning',
    ...layout,
    sashing: null,
    borders: [],
    bindingFabricId: null,
    backingFabricId: null,
    cells: emptyCells(layout.rows, layout.cols),
    applique: [],
  }
}

export function copyQuilt(quilt: Quilt): Quilt {
  return { ...structuredClone(quilt), ...newRecord(), name: `${quilt.name} copy` }
}

export function newSolidFabric(
  details: Pick<Fabric, 'name' | 'color' | 'yardsOwned' | 'directional'>,
): Fabric {
  return { ...newRecord(), ...details, photoId: null, pixelsPerInch: null }
}
