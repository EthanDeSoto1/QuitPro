import type { AppliqueDesign, SlotId } from '../../domain/types'
import type { FabricPrint, Prints } from '../fabric/prints'

export type Fill = { color: string; print: FabricPrint | undefined }
export type SlotFills = ReadonlyMap<SlotId, Fill>

const patterns = new WeakMap<HTMLCanvasElement, CanvasPattern>()

export function fillFor(
  use: { fabricId: string | null; color: string },
  prints: Prints,
): Fill {
  return { color: use.color, print: prints.get(use.fabricId ?? '') }
}

export function designFills(
  design: Pick<AppliqueDesign, 'slots'>,
  slotFabrics: Record<SlotId, string>,
  fillOf: (id: string) => Fill | undefined,
): SlotFills {
  return new Map(
    design.slots.map(({ id, color }) => [
      id,
      fillOf(slotFabrics[id] ?? '') ?? { color, print: undefined },
    ]),
  )
}

function patternFrom(image: HTMLCanvasElement, context: CanvasRenderingContext2D) {
  const saved = patterns.get(image)
  if (saved) return saved
  const pattern = context.createPattern(image, 'repeat')
  if (pattern) patterns.set(image, pattern)
  return pattern
}

type PrintPlace = {
  x: number
  y: number
  spot: { x: number; y: number }
  unitsPerInch: number
  pixelsPerInch: number
  isFlipped?: boolean
}

export function setFill(context: CanvasRenderingContext2D, fill: Fill, place: PrintPlace): void {
  const { color, print } = fill
  context.fillStyle = color
  if (!print) return
  const { spot, unitsPerInch, pixelsPerInch, isFlipped } = place
  const image =
    print.sizes.find(({ width }) => width >= print.width * pixelsPerInch) ?? print.sizes.at(-1)!
  const pattern = patternFrom(image, context)
  if (!pattern) return
  const across = ((print.width * unitsPerInch) / image.width) * (isFlipped ? -1 : 1)
  const down = (print.height * unitsPerInch) / image.height
  pattern.setTransform(
    new DOMMatrix([
      across,
      0,
      0,
      down,
      place.x - spot.x * image.width * across,
      place.y - spot.y * image.height * down,
    ]),
  )
  context.fillStyle = pattern
}
