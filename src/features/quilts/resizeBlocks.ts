import { saveBlock } from '../../data/database'
import { copyBlock } from '../../data/records'
import { resizeBlock } from '../../domain/editing'
import type { Block, Eighths } from '../../domain/types'
import { cellForBlockSize, formatInches } from '../../domain/units'

export function blockSizeOf(block: Block): Eighths {
  return block.gridSize * block.cell
}

export function canResize(block: Block, blockSize: Eighths): boolean {
  return cellForBlockSize(block.gridSize, blockSize) !== null
}

function designKey(block: Block): string {
  return JSON.stringify([block.gridSize, block.cell, block.slots, block.units, block.applique])
}

function nameWithoutSize(name: string): string {
  return name.replace(/ [\d⅛¼⅜½⅝¾⅞]+"$/, '')
}

export async function findOrMakeResizedBlock(
  block: Block,
  blockSize: Eighths,
  allBlocks: Iterable<Block>,
): Promise<Block> {
  const cell = cellForBlockSize(block.gridSize, blockSize)
  if (cell === null) throw new Error('The block cannot be made in this size')
  const resized = resizeBlock(block, cell)
  const existing = [...allBlocks].find(
    (candidate) => candidate.deletedAt === null && designKey(candidate) === designKey(resized),
  )
  if (existing) return existing
  const copy = {
    ...copyBlock(resized),
    name: `${nameWithoutSize(block.name)} ${formatInches(blockSize)}`.trim(),
  }
  await saveBlock(copy)
  return copy
}
