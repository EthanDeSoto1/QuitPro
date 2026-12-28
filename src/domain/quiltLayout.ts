import type { Point } from './pieces'
import type { Eighths, FabricId, Quilt } from './types'
import { finishedQuiltSize, type QuiltSize } from './yardage'

export type Rect = { x: Eighths; y: Eighths; width: Eighths; height: Eighths }
export type FabricRect = Rect & { fabricId: FabricId }
export type QuiltShape = Pick<Quilt, 'rows' | 'cols' | 'blockSize' | 'sashing' | 'borders'>
export type QuiltPlace = { row: number; col: number }

export const MAX_ROWS = 30
export const MAX_BORDERS = 3

export const quiltPresets = [
  { name: 'Baby', width: 36 * 8, height: 48 * 8 },
  { name: 'Throw', width: 60 * 8, height: 72 * 8 },
  { name: 'Twin', width: 72 * 8, height: 96 * 8 },
  { name: 'Queen', width: 96 * 8, height: 108 * 8 },
  { name: 'King', width: 108 * 8, height: 108 * 8 },
]

export function gridForPreset(
  preset: QuiltSize,
  quilt: Omit<QuiltShape, 'rows' | 'cols'>,
): Pick<Quilt, 'rows' | 'cols'> {
  const sashing = quilt.sashing?.width ?? 0
  const borders = 2 * quilt.borders.reduce((sum, border) => sum + border.width, 0)
  const blocksAcross = (length: Eighths) => {
    const blocks = Math.round((length - borders + sashing) / (quilt.blockSize + sashing))
    return Math.min(MAX_ROWS, Math.max(1, blocks))
  }
  return { rows: blocksAcross(preset.height), cols: blocksAcross(preset.width) }
}

export function quiltSize(quilt: QuiltShape): QuiltSize {
  return finishedQuiltSize({
    ...quilt,
    sashingWidth: quilt.sashing?.width,
    borderWidths: quilt.borders.map((border) => border.width),
  })
}

export function centerRect(quilt: QuiltShape): Rect {
  const inset = quilt.borders.reduce((sum, border) => sum + border.width, 0)
  return { x: inset, y: inset, ...quiltSize({ ...quilt, borders: [] }) }
}

function stepOf(quilt: QuiltShape): Eighths {
  return quilt.blockSize + (quilt.sashing?.width ?? 0)
}

export function cellRect(quilt: QuiltShape, { row, col }: QuiltPlace): Rect {
  const center = centerRect(quilt)
  const step = stepOf(quilt)
  return {
    x: center.x + col * step,
    y: center.y + row * step,
    width: quilt.blockSize,
    height: quilt.blockSize,
  }
}

export function placeAt(quilt: QuiltShape, point: Point): QuiltPlace | null {
  const center = centerRect(quilt)
  const step = stepOf(quilt)
  const x = point.x - center.x
  const y = point.y - center.y
  const place = { row: Math.floor(y / step), col: Math.floor(x / step) }
  const isInGrid =
    place.row >= 0 && place.col >= 0 && place.row < quilt.rows && place.col < quilt.cols
  const isOnBlock =
    x - place.col * step < quilt.blockSize && y - place.row * step < quilt.blockSize
  return isInGrid && isOnBlock ? place : null
}

export function sashingRects(quilt: QuiltShape): FabricRect[] {
  const { sashing, rows, cols, blockSize } = quilt
  if (!sashing) return []
  const { width, fabricId, cornerstoneFabricId } = sashing
  const rects: FabricRect[] = []
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const { x, y } = cellRect(quilt, { row, col })
      const right = x + blockSize
      const bottom = y + blockSize
      const isLastCol = col === cols - 1
      const isLastRow = row === rows - 1
      if (!isLastCol) rects.push({ x: right, y, width, height: blockSize, fabricId })
      if (!isLastRow) rects.push({ x, y: bottom, width: blockSize, height: width, fabricId })
      if (!isLastCol && !isLastRow) {
        rects.push({
          x: right,
          y: bottom,
          width,
          height: width,
          fabricId: cornerstoneFabricId,
        })
      }
    }
  }
  return rects
}

export function borderRects(quilt: QuiltShape): FabricRect[] {
  let { x, y, width, height } = centerRect(quilt)
  return quilt.borders.flatMap(({ width: border, fabricId }) => {
    const sides = [
      { x: x - border, y, width: border, height, fabricId },
      { x: x + width, y, width: border, height, fabricId },
    ]
    x -= border
    width += border * 2
    const topAndBottom = [
      { x, y: y - border, width, height: border, fabricId },
      { x, y: y + height, width, height: border, fabricId },
    ]
    y -= border
    height += border * 2
    return [...sides, ...topAndBottom]
  })
}
