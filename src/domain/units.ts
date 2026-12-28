import type { Eighths } from './types'

export const EIGHTHS_PER_INCH = 8
export const EIGHTH_YARD: Eighths = 36
export const QUARTER_YARD: Eighths = 72
export const HALF_INCH: Eighths = 4

export const MIN_GRID = 2
export const MAX_GRID = 8
export const MIN_CELL: Eighths = 8
export const MAX_CELL: Eighths = 48
export const CELL_STEP: Eighths = 2

const fractionLabels = ['', '⅛', '¼', '⅜', '½', '⅝', '¾', '⅞']

export function inches(value: number): Eighths {
  const eighths = value * EIGHTHS_PER_INCH
  if (!Number.isInteger(eighths)) {
    throw new Error(`${value} inches is not a whole number of eighths`)
  }
  return eighths
}

export function formatEighths(eighths: number): string {
  if (!Number.isInteger(eighths) || eighths < 0) {
    throw new Error(`${eighths} is not a whole number of eighths`)
  }
  const whole = Math.floor(eighths / 8)
  const fraction = fractionLabels[eighths % 8]
  if (!fraction) return String(whole)
  return whole === 0 ? fraction : `${whole}${fraction}`
}

export function formatInches(size: Eighths): string {
  return `${formatEighths(size)}"`
}

export function formatSize(width: Eighths, height: Eighths): string {
  return `${formatInches(width)} × ${formatInches(height)}`
}

export function unfinished(finishedSize: Eighths): Eighths {
  return finishedSize + HALF_INCH
}

export function isValidGrid(gridSize: number): boolean {
  return Number.isInteger(gridSize) && gridSize >= MIN_GRID && gridSize <= MAX_GRID
}

export function isValidCell(cell: Eighths): boolean {
  return (
    Number.isInteger(cell) && cell >= MIN_CELL && cell <= MAX_CELL && cell % CELL_STEP === 0
  )
}

export function cellForBlockSize(gridSize: number, blockSize: Eighths): Eighths | null {
  const cell = blockSize / gridSize
  return isValidCell(cell) ? cell : null
}

export function blockSizesForGrid(gridSize: number): Eighths[] {
  const sizes: Eighths[] = []
  for (let cell = MIN_CELL; cell <= MAX_CELL; cell += CELL_STEP) sizes.push(cell * gridSize)
  return sizes
}
