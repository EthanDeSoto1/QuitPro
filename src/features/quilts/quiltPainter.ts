import type { Library } from '../../data/database'
import {
  type Designs,
  piecePath,
  placementTransform,
} from '../../domain/applique'
import { patchesForBlock, type Point } from '../../domain/pieces'
import { slotUse } from '../../domain/quiltEditing'
import { borderRects, cellRect, type Rect, sashingRects } from '../../domain/quiltLayout'
import type {
  AppliquePiece,
  AppliquePlacement,
  Block,
  FabricId,
  Quilt,
} from '../../domain/types'
import { EIGHTHS_PER_INCH } from '../../domain/units'
import type { Size, Viewport } from '../../ui/canvas/viewport'
import { type Prints, spotFor } from '../fabric/prints'
import { designFills, type Fill, fillFor, setFill, type SlotFills } from './fills'

export type QuiltLook = 'color' | 'gray' | 'outlines'
export type Stamps = Map<string, HTMLCanvasElement>

type Scene = { quilt: Quilt; library: Library; prints: Prints; look: QuiltLook }
type Context = CanvasRenderingContext2D

const savedPaths = new WeakMap<AppliquePiece, Path2D>()

const LINE = 'rgba(73, 58, 49, 0.45)'
const emptyFill: Fill = { color: '#FFFFFF', print: undefined }
const SMALLEST_STAMP = 64
const LARGEST_STAMP = 1024
const STAMP_PIXELS_KEPT = 24_000_000

function drawBlock(
  context: Context,
  block: Block,
  designs: Designs,
  fills: SlotFills | null,
  size: number,
) {
  const scale = size / (block.gridSize * block.cell)
  context.strokeStyle = LINE
  context.lineJoin = 'round'
  const pixelsPerInch = scale * EIGHTHS_PER_INCH
  for (const [index, patch] of patchesForBlock(block).entries()) {
    context.beginPath()
    for (const { x, y } of patch.points) context.lineTo(x * scale, y * scale)
    context.closePath()
    if (fills) {
      setFill(context, fills.get(patch.slotId) ?? emptyFill, {
        x: 0,
        y: 0,
        spot: spotFor(`${patch.unitId}-${index}`),
        unitsPerInch: pixelsPerInch,
        pixelsPerInch,
      })
      context.fill()
    }
    context.stroke()
  }
  const fillOf = fills && ((slotId: string) => fills.get(slotId))
  for (const placement of block.applique) {
    drawPlacement(context, placement, designs, fillOf, pixelsPerInch)
  }
}

function pathOf(piece: AppliquePiece): Path2D {
  const saved = savedPaths.get(piece)
  if (saved) return saved
  const path = new Path2D(piecePath(piece))
  savedPaths.set(piece, path)
  return path
}

function drawPlacement(
  context: Context,
  placement: AppliquePlacement,
  designs: Designs,
  fillOf: ((id: string) => Fill | undefined) | null,
  pixelsPerInch: number,
) {
  const design = designs.get(placement.designId)
  if (!design) return
  const fills = fillOf && designFills(design, placement.slotFabrics, fillOf)
  const { a, b, c, d, e, f } = placementTransform(placement, design)
  const lineWidth = context.lineWidth
  context.save()
  context.scale(pixelsPerInch, pixelsPerInch)
  context.transform(a, b, c, d, e, f)
  context.lineWidth = lineWidth / (pixelsPerInch * placement.scale)
  context.lineJoin = 'round'
  context.strokeStyle = LINE
  for (const piece of design.pieces) {
    const path = pathOf(piece)
    setFill(context, fills?.get(piece.slotId) ?? emptyFill, {
      x: 0,
      y: 0,
      spot: spotFor(piece.id),
      unitsPerInch: 1 / placement.scale,
      pixelsPerInch,
      isFlipped: placement.flipped,
    })
    context.fill(path, 'evenodd')
    context.stroke(path)
  }
  context.restore()
}

function stampSizeFor(size: number): number {
  let stampSize = SMALLEST_STAMP
  while (stampSize < size) stampSize *= 2
  return stampSize
}

function stampFor(
  stamps: Stamps,
  block: Block,
  designs: Designs,
  fills: SlotFills | null,
  size: number,
) {
  const colorKey = fills
    ? [...fills].map(([id, { color, print }]) => `${id}${color}${print?.key ?? ''}`).join('|')
    : 'outlines'
  const designKey = block.applique.map(({ designId }) => designs.get(designId)?.updatedAt)
  const key = `${block.id} ${block.updatedAt} ${designKey.join()} ${size} ${colorKey}`
  const existing = stamps.get(key)
  if (existing) {
    stamps.delete(key)
    stamps.set(key, existing)
    return existing
  }
  const stamp = document.createElement('canvas')
  stamp.width = size
  stamp.height = size
  const context = stamp.getContext('2d')
  if (!context) return null
  context.lineWidth = Math.max(1.5, size / 170)
  drawBlock(context, block, designs, fills, size)
  stamps.set(key, stamp)
  return stamp
}

function removeOldStamps(stamps: Stamps, usedCount: number) {
  let pixels = 0
  for (const stamp of stamps.values()) pixels += stamp.width * stamp.height
  for (const [key, stamp] of stamps) {
    if (pixels <= STAMP_PIXELS_KEPT || stamps.size <= usedCount) return
    pixels -= stamp.width * stamp.height
    stamp.width = 0
    stamp.height = 0
    stamps.delete(key)
  }
}

export function paintOutline(
  context: Context,
  corners: Point[],
  view: Viewport,
  density: number,
): void {
  context.save()
  context.beginPath()
  for (const { x, y } of corners) {
    context.lineTo((x - view.x) * view.scale, (y - view.y) * view.scale)
  }
  context.closePath()
  context.strokeStyle = '#BE7B77'
  context.lineWidth = 2.5 * density
  context.setLineDash([7 * density, 5 * density])
  context.stroke()
  context.restore()
}

export function paintQuilt(
  context: Context,
  { quilt, library, prints, look }: Scene,
  view: Viewport,
  screen: Size,
  stamps: Stamps,
): void {
  const toScreen = (rect: Rect) => {
    const left = Math.round((rect.x - view.x) * view.scale)
    const top = Math.round((rect.y - view.y) * view.scale)
    const right = Math.round((rect.x + rect.width - view.x) * view.scale)
    const bottom = Math.round((rect.y + rect.height - view.y) * view.scale)
    return { left, top, width: right - left, height: bottom - top }
  }
  const isVisible = ({ left, top, width, height }: ReturnType<typeof toScreen>) =>
    left < screen.width && top < screen.height && left + width > 0 && top + height > 0

  const fillOf = (fabricId: string): Fill | undefined => {
    const fabric = library.fabrics.get(fabricId)
    return fabric && fillFor({ fabricId, color: fabric.color }, prints)
  }

  const paintRect = (rect: Rect, fabricId: FabricId | null) => {
    const area = toScreen(rect)
    if (!isVisible(area)) return
    const fill = look === 'outlines' ? undefined : fillOf(fabricId ?? '')
    setFill(context, fill ?? emptyFill, {
      x: area.left,
      y: area.top,
      spot: spotFor(`${rect.x} ${rect.y}`),
      unitsPerInch: view.scale * EIGHTHS_PER_INCH,
      pixelsPerInch: view.scale * EIGHTHS_PER_INCH,
    })
    context.fillRect(area.left, area.top, area.width, area.height)
    context.strokeRect(area.left, area.top, area.width, area.height)
  }

  context.setTransform(1, 0, 0, 1, 0, 0)
  context.clearRect(0, 0, screen.width, screen.height)
  context.lineWidth = Math.max(1, screen.width / 1200)
  context.strokeStyle = LINE

  const strips = [...borderRects(quilt), ...sashingRects(quilt)]
  for (const strip of strips) paintRect(strip, strip.fabricId)

  const usedStamps = new Set<HTMLCanvasElement>()
  for (const cell of quilt.cells) {
    const rect = cellRect(quilt, cell)
    const area = toScreen(rect)
    if (!isVisible(area)) continue
    paintRect(rect, cell.plainFabricId)
    const block = library.blocks.get(cell.blockId ?? '')
    if (!block) continue

    const fills =
      look === 'outlines'
        ? null
        : new Map(
            block.slots.map(({ id }) => [
              id,
              fillFor(slotUse(cell, block, id, library.fabrics), prints),
            ]),
          )
    const size = area.width
    const stampSize = stampSizeFor(size)
    context.save()
    context.translate(area.left + size / 2, area.top + area.height / 2)
    context.rotate((cell.rotation * Math.PI) / 180)
    context.translate(-size / 2, -area.height / 2)
    if (stampSize > LARGEST_STAMP) {
      context.lineWidth = 2
      drawBlock(context, block, library.designs, fills, size)
    } else {
      const stamp = stampFor(stamps, block, library.designs, fills, stampSize)
      if (stamp) {
        usedStamps.add(stamp)
        context.drawImage(stamp, 0, 0, size, area.height)
      }
    }
    context.restore()
  }

  context.save()
  context.translate(-view.x * view.scale, -view.y * view.scale)
  const placedFill = look === 'outlines' ? null : fillOf
  for (const placement of quilt.applique) {
    drawPlacement(context, placement, library.designs, placedFill, view.scale * EIGHTHS_PER_INCH)
  }
  context.restore()
  removeOldStamps(stamps, usedStamps.size)
}
