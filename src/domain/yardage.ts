import type { Cut } from './cutting'
import type { Eighths } from './types'
import { EIGHTH_YARD, inches, QUARTER_YARD, unfinished } from './units'

export const DEFAULT_USABLE_WIDTH: Eighths = inches(40)
export const DEFAULT_EXTRA_PERCENT = 10
export const DEFAULT_BINDING_STRIP: Eighths = inches(2.5)

const JOINING_ALLOWANCE: Eighths = inches(12)
const BACKING_EXTRA: Eighths = inches(8)
const BACKING_SEAM_LOSS: Eighths = inches(1)

export type QuiltSize = { width: Eighths; height: Eighths }

export type FabricLength =
  | { status: 'ready'; length: Eighths }
  | { status: 'needsWideFabric'; width: Eighths; height: Eighths }

export type StripPlan = { strips: number; stripWidth: Eighths; length: Eighths }

export type BorderPlan = StripPlan & {
  sideLength: Eighths
  topAndBottomLength: Eighths
  sizeAfter: QuiltSize
}

export type BackingPlan = {
  width: Eighths
  height: Eighths
  panels: number
  panelLength: Eighths
  seams: 'none' | 'upright' | 'flat'
  eighthYards: number
}

function lengthForSize(
  width: Eighths,
  height: Eighths,
  quantity: number,
  usableWidth: Eighths,
): Eighths {
  const piecesPerStrip = Math.floor(usableWidth / width)
  if (piecesPerStrip === 0) return Infinity
  return Math.ceil(quantity / piecesPerStrip) * height
}

export function lengthForCuts(
  cuts: Pick<Cut, 'width' | 'height' | 'quantity'>[],
  options: { usableWidth?: Eighths; isDirectional?: boolean } = {},
): FabricLength {
  const { usableWidth = DEFAULT_USABLE_WIDTH, isDirectional = false } = options
  const quantities = new Map<string, { width: Eighths; height: Eighths; quantity: number }>()

  for (const { width, height, quantity } of cuts) {
    if (quantity === 0) continue
    const isTurned = !isDirectional && width > height
    const size = isTurned ? { width: height, height: width } : { width, height }
    const key = `${size.width}x${size.height}`
    const existing = quantities.get(key)
    if (existing) existing.quantity += quantity
    else quantities.set(key, { ...size, quantity })
  }

  let total = 0
  for (const { width, height, quantity } of quantities.values()) {
    const asDrawn = lengthForSize(width, height, quantity, usableWidth)
    const turned = isDirectional ? Infinity : lengthForSize(height, width, quantity, usableWidth)
    const shortest = Math.min(asDrawn, turned)
    if (shortest === Infinity) return { status: 'needsWideFabric', width, height }
    total += shortest
  }
  return { status: 'ready', length: total }
}

export function eighthYardsToBuy(lengths: {
  pieces: Eighths
  strips?: Eighths
  extraPercent?: number
}): number {
  const { pieces, strips = 0, extraPercent = DEFAULT_EXTRA_PERCENT } = lengths
  if (![pieces, strips, extraPercent].every((value) => Number.isInteger(value) && value >= 0)) {
    throw new Error('Yardage needs whole numbers')
  }
  return Math.ceil((pieces * (100 + extraPercent) + strips * 100) / (EIGHTH_YARD * 100))
}

export function finishedQuiltSize(quilt: {
  rows: number
  cols: number
  blockSize: Eighths
  sashingWidth?: Eighths
  borderWidths?: Eighths[]
}): QuiltSize {
  const { rows, cols, blockSize, sashingWidth = 0, borderWidths = [] } = quilt
  const borders = 2 * borderWidths.reduce((sum, width) => sum + width, 0)
  return {
    width: cols * blockSize + (cols - 1) * sashingWidth + borders,
    height: rows * blockSize + (rows - 1) * sashingWidth + borders,
  }
}

export function sashingCuts(quilt: {
  rows: number
  cols: number
  blockSize: Eighths
  sashingWidth: Eighths
  sashingFabricId: string
  cornerstoneFabricId: string
}): Cut[] {
  const { rows, cols, blockSize, sashingWidth, sashingFabricId, cornerstoneFabricId } = quilt
  const long = unfinished(blockSize)
  const short = unfinished(sashingWidth)
  const cuts: Cut[] = [
    {
      fabricId: sashingFabricId,
      width: short,
      height: long,
      quantity: (cols - 1) * rows,
      use: 'wholePiece',
    },
    {
      fabricId: sashingFabricId,
      width: long,
      height: short,
      quantity: cols * (rows - 1),
      use: 'wholePiece',
    },
    {
      fabricId: cornerstoneFabricId,
      width: short,
      height: short,
      quantity: (cols - 1) * (rows - 1),
      use: 'wholePiece',
    },
  ]
  return cuts.filter((cut) => cut.quantity > 0)
}

export function planBorders(
  center: QuiltSize,
  borderWidths: Eighths[],
  usableWidth: Eighths = DEFAULT_USABLE_WIDTH,
): BorderPlan[] {
  let { width, height } = center
  return borderWidths.map((borderWidth) => {
    const sideLength = unfinished(height)
    const topAndBottomLength = unfinished(width + 2 * borderWidth)
    const total = 2 * sideLength + 2 * topAndBottomLength + JOINING_ALLOWANCE
    const strips = Math.ceil(total / usableWidth)
    const stripWidth = unfinished(borderWidth)
    width += 2 * borderWidth
    height += 2 * borderWidth
    return {
      sideLength,
      topAndBottomLength,
      strips,
      stripWidth,
      length: strips * stripWidth,
      sizeAfter: { width, height },
    }
  })
}

export function planBinding(
  quilt: QuiltSize,
  stripWidth: Eighths = DEFAULT_BINDING_STRIP,
  usableWidth: Eighths = DEFAULT_USABLE_WIDTH,
): StripPlan {
  const needed = 2 * (quilt.width + quilt.height) + JOINING_ALLOWANCE
  const lostPerJoin = stripWidth
  const strips = Math.ceil((needed - lostPerJoin) / (usableWidth - lostPerJoin))
  return { strips, stripWidth, length: strips * stripWidth }
}

export function battingSize(quilt: QuiltSize): QuiltSize {
  return { width: quilt.width + BACKING_EXTRA, height: quilt.height + BACKING_EXTRA }
}

function panelsToCover(size: Eighths, usableWidth: Eighths): number {
  const panels = Math.ceil((size - BACKING_SEAM_LOSS) / (usableWidth - BACKING_SEAM_LOSS))
  return Math.max(1, panels)
}

export function planBacking(
  quilt: QuiltSize,
  usableWidth: Eighths = DEFAULT_USABLE_WIDTH,
): BackingPlan {
  const width = quilt.width + BACKING_EXTRA
  const height = quilt.height + BACKING_EXTRA
  const uprightPanels = panelsToCover(width, usableWidth)
  const flatPanels = panelsToCover(height, usableWidth)
  const isUpright = uprightPanels * height <= flatPanels * width
  const panels = isUpright ? uprightPanels : flatPanels
  const panelLength = isUpright ? height : width
  return {
    width,
    height,
    panels,
    panelLength,
    seams: panels === 1 ? 'none' : isUpright ? 'upright' : 'flat',
    eighthYards: Math.ceil((panels * panelLength) / QUARTER_YARD) * 2,
  }
}
