import type { Library } from '../../data/database'
import { patchesForBlock } from '../../domain/pieces'
import { slotColors } from '../../domain/quiltEditing'
import { borderRects, cellRect, type Rect, sashingRects } from '../../domain/quiltLayout'
import type { Block, FabricId, Quilt, SlotId } from '../../domain/types'
import type { Size, Viewport } from '../../ui/canvas/viewport'

export type QuiltLook = 'color' | 'gray' | 'outlines'
export type SlotColors = ReadonlyMap<SlotId, string>
export type Stamps = Map<string, HTMLCanvasElement>

type Scene = { quilt: Quilt; library: Library; look: QuiltLook }
type Context = CanvasRenderingContext2D

const LINE = 'rgba(73, 58, 49, 0.45)'
const EMPTY = '#FFFFFF'
const SMALLEST_STAMP = 64
const LARGEST_STAMP = 1024
const STAMP_PIXELS_KEPT = 24_000_000

function drawBlock(context: Context, block: Block, colors: SlotColors | null, size: number) {
  const scale = size / (block.gridSize * block.cell)
  context.strokeStyle = LINE
  context.lineJoin = 'round'
  for (const patch of patchesForBlock(block)) {
    context.beginPath()
    for (const { x, y } of patch.points) context.lineTo(x * scale, y * scale)
    context.closePath()
    if (colors) {
      context.fillStyle = colors.get(patch.slotId) ?? EMPTY
      context.fill()
    }
    context.stroke()
  }
}

function stampSizeFor(size: number): number {
  let stampSize = SMALLEST_STAMP
  while (stampSize < size) stampSize *= 2
  return stampSize
}

function stampFor(stamps: Stamps, block: Block, colors: SlotColors | null, size: number) {
  const colorKey = colors ? [...colors].join('|') : 'outlines'
  const key = `${block.id} ${block.updatedAt} ${size} ${colorKey}`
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
  drawBlock(context, block, colors, size)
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

export function paintQuilt(
  context: Context,
  { quilt, library, look }: Scene,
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

  const paintRect = (rect: Rect, fabricId: FabricId | null) => {
    const area = toScreen(rect)
    if (!isVisible(area)) return
    const color = look === 'outlines' ? null : library.fabrics.get(fabricId ?? '')?.color
    context.fillStyle = color ?? EMPTY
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

    const colors = look === 'outlines' ? null : slotColors(cell, block, library.fabrics)
    const size = area.width
    const stampSize = stampSizeFor(size)
    context.save()
    context.translate(area.left + size / 2, area.top + area.height / 2)
    context.rotate((cell.rotation * Math.PI) / 180)
    context.translate(-size / 2, -area.height / 2)
    if (stampSize > LARGEST_STAMP) {
      context.lineWidth = 2
      drawBlock(context, block, colors, size)
    } else {
      const stamp = stampFor(stamps, block, colors, stampSize)
      if (stamp) {
        usedStamps.add(stamp)
        context.drawImage(stamp, 0, 0, size, area.height)
      }
    }
    context.restore()
  }
  removeOldStamps(stamps, usedStamps.size)
}
