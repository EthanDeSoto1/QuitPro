import { useRef, useState } from 'react'
import {
  changePlacement,
  type Designs,
  type HasApplique,
  placementAt,
} from '../../domain/applique'
import type { Point } from '../../domain/pieces'
import type { AppliquePlacement } from '../../domain/types'
import { EIGHTHS_PER_INCH } from '../../domain/units'

const REACH = 12

type PlacementsOptions<T extends HasApplique> = {
  parent: T
  designs: Designs
  change: (edit: (parent: T) => T) => void
}

export function usePlacements<T extends HasApplique>(options: PlacementsOptions<T>) {
  const { parent, designs, change } = options
  const [chosenId, setChosenId] = useState<string | null>(null)
  const moving = useRef<{ from: Point; start: AppliquePlacement } | null>(null)
  const chosen = parent.applique.find((placement) => placement.id === chosenId) ?? null

  const toInches = ({ x, y }: Point): Point => ({
    x: x / EIGHTHS_PER_INCH,
    y: y / EIGHTHS_PER_INCH,
  })

  const press = (point: Point, scale: number) => {
    const from = toInches(point)
    const reach = REACH / (scale * EIGHTHS_PER_INCH)
    const found = placementAt(parent.applique, designs, from, reach)
    setChosenId(found?.id ?? null)
    moving.current = found && { from, start: found }
  }

  const drag = (point: Point) => {
    if (!moving.current) return
    const { from, start } = moving.current
    const to = toInches(point)
    change((current) =>
      changePlacement(current, start.id, {
        x: start.x + to.x - from.x,
        y: start.y + to.y - from.y,
      }),
    )
  }

  return { chosen, choose: setChosenId, press, drag }
}
