import { templateAsUnit, type UnitTemplate } from '../../domain/editing'
import { patchesForUnit } from '../../domain/pieces'
import type { BlockSlot } from '../../domain/types'

type TemplatePictureProps = {
  template: UnitTemplate
  slots: BlockSlot[]
  className: string
  onPatchPress?: (patchIndex: number) => void
}

const CELL = 24

export function TemplatePicture(props: TemplatePictureProps) {
  const { template, slots, className, onPatchPress } = props
  const width = template.colSpan * CELL
  const height = template.rowSpan * CELL
  const longest = Math.max(width, height)
  const colorOf = (slotId: string) => slots.find((slot) => slot.id === slotId)?.color

  return (
    <svg
      viewBox={`${(width - longest) / 2} ${(height - longest) / 2} ${longest} ${longest}`}
      className={`overflow-visible ${className}`}
      aria-hidden="true"
    >
      {patchesForUnit(templateAsUnit(template), CELL).map((patch, index) => (
        <polygon
          key={index}
          points={patch.points.map(({ x, y }) => `${x},${y}`).join(' ')}
          fill={colorOf(patch.slotId)}
          stroke="#493A31"
          vectorEffect="non-scaling-stroke"
          strokeLinejoin="round"
          onClick={onPatchPress && (() => onPatchPress(index))}
          className={onPatchPress && 'cursor-pointer'}
        />
      ))}
    </svg>
  )
}
