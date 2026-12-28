import { useLiveQuery } from 'dexie-react-hooks'
import { createContext, type ReactNode, useContext, useEffect, useState } from 'react'
import { findPhoto, listAllFabrics } from '../../data/database'
import type { Fabric, FabricId } from '../../domain/types'
import { openPhoto } from '../../ui/photos'

export type FabricPrint = {
  key: string
  url: string
  sizes: HTMLCanvasElement[]
  width: number
  height: number
}

export type Prints = ReadonlyMap<FabricId, FabricPrint>

export const WIDTH_WHEN_NOT_MEASURED = 8

const LONGEST_SIDE = 640
const SMALLEST_SIDE = 32
const noPrints: Prints = new Map()
const PrintsContext = createContext<Prints>(noPrints)

function printKey({ photoId, pixelsPerInch, mirrorTiles }: Fabric): string {
  return [photoId, pixelsPerInch, mirrorTiles].join('|')
}

function resized(source: CanvasImageSource, width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(width))
  canvas.height = Math.max(1, Math.round(height))
  const context = canvas.getContext('2d')!
  context.imageSmoothingQuality = 'high'
  context.drawImage(source, 0, 0, canvas.width, canvas.height)
  return canvas
}

function mirrored(tile: HTMLCanvasElement): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = tile.width * 2
  canvas.height = tile.height * 2
  const context = canvas.getContext('2d')!
  for (const across of [1, -1]) {
    for (const down of [1, -1]) {
      context.setTransform(across, 0, 0, down, tile.width, tile.height)
      context.drawImage(tile, -tile.width, -tile.height)
    }
  }
  return canvas
}

async function makePrint(fabric: Fabric): Promise<FabricPrint | null> {
  const photo = await findPhoto(fabric.photoId!)
  if (!photo) return null
  const image = await openPhoto(photo)
  const scale = Math.min(1, LONGEST_SIDE / Math.max(photo.width, photo.height))
  const tile = resized(image, photo.width * scale, photo.height * scale)
  const full = fabric.mirrorTiles ? mirrored(tile) : tile
  const sizes = [full]
  while (Math.min(sizes[0]!.width, sizes[0]!.height) > SMALLEST_SIDE * 2) {
    const last: HTMLCanvasElement = sizes[0]!
    sizes.unshift(resized(last, last.width / 2, last.height / 2))
  }
  const blob = await new Promise<Blob | null>((resolve) => full.toBlob(resolve, 'image/jpeg', 0.9))
  if (!blob) return null
  const pixelsPerInch = fabric.pixelsPerInch ?? photo.width / WIDTH_WHEN_NOT_MEASURED
  const repeats = fabric.mirrorTiles ? 2 : 1
  return {
    key: printKey(fabric),
    url: URL.createObjectURL(blob),
    sizes,
    width: (photo.width / pixelsPerInch) * repeats,
    height: (photo.height / pixelsPerInch) * repeats,
  }
}

export function PrintsProvider({ children }: { children: ReactNode }) {
  const fabrics = useLiveQuery(listAllFabrics)
  const [prints, setPrints] = useState(noPrints)

  useEffect(() => {
    if (!fabrics) return
    let isCurrent = true
    const printed = fabrics.filter((fabric) => fabric.photoId)
    const isKept = (fabric: Fabric) => prints.get(fabric.id)?.key === printKey(fabric)
    if (printed.every(isKept) && printed.length === prints.size) return

    const load = async () => {
      const next = new Map<FabricId, FabricPrint>()
      const made: FabricPrint[] = []
      for (const fabric of printed) {
        const kept = isKept(fabric) ? prints.get(fabric.id)! : null
        const print = kept ?? (await makePrint(fabric).catch(() => null))
        if (print) next.set(fabric.id, print)
        if (print && !kept) made.push(print)
        if (!isCurrent) break
      }
      if (!isCurrent) {
        for (const print of made) URL.revokeObjectURL(print.url)
        return
      }
      const keptPrints = new Set(next.values())
      for (const print of prints.values()) {
        if (!keptPrints.has(print)) URL.revokeObjectURL(print.url)
      }
      if (made.length > 0 || next.size !== prints.size) setPrints(next)
    }
    void load()
    return () => {
      isCurrent = false
    }
  }, [fabrics, prints])

  return <PrintsContext value={prints}>{children}</PrintsContext>
}

export function usePrints(): Prints {
  return useContext(PrintsContext)
}

export function spotFor(name: string): { x: number; y: number } {
  let mixed = 2166136261
  for (const letter of name) mixed = Math.imul(mixed ^ letter.charCodeAt(0), 16777619) >>> 0
  mixed = Math.imul(mixed ^ (mixed >>> 15), 2246822507) >>> 0
  return { x: (mixed & 1023) / 1024, y: ((mixed >>> 10) & 1023) / 1024 }
}

type PrintPatternProps = {
  id: string
  print: FabricPrint
  unitsPerInch: number
  spot: { x: number; y: number }
  isFlipped?: boolean
}

export function PrintPattern({ id, print, unitsPerInch, spot, isFlipped }: PrintPatternProps) {
  const width = print.width * unitsPerInch
  const height = print.height * unitsPerInch
  const flip = isFlipped ? 'scale(-1 1) ' : ''
  return (
    <pattern
      id={id}
      patternUnits="userSpaceOnUse"
      width={width}
      height={height}
      patternTransform={`${flip}translate(${-spot.x * width} ${-spot.y * height})`}
    >
      <image href={print.url} width={width} height={height} preserveAspectRatio="none" />
    </pattern>
  )
}
