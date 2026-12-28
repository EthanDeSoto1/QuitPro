import { useRef, useState } from 'react'
import { Button } from '../../ui/Button'
import type { LoadedPhoto, PhotoArea } from '../../ui/photos'
import { type PhotoPoint, PhotoStage } from './PhotoStage'

type CropStepProps = {
  photo: LoadedPhoto
  isSaving: boolean
  onBack: () => void
  onCrop: (area: PhotoArea) => void
}

type Edges = { left: number; top: number; right: number; bottom: number }
type Grab = { edges: Edges; from: PhotoPoint; across: number; down: number }

const SMALLEST_AREA = 40

export function CropStep({ photo, isSaving, onBack, onCrop }: CropStepProps) {
  const [edges, setEdges] = useState<Edges>({
    left: photo.width * 0.2,
    top: photo.height * 0.2,
    right: photo.width * 0.8,
    bottom: photo.height * 0.8,
  })
  const grab = useRef<Grab | null>(null)
  const { left, top, right, bottom } = edges
  const handle = Math.max(photo.width, photo.height) * 0.018

  const press = (point: PhotoPoint, reach: number) => {
    const side = (value: number, low: number, high: number) => {
      const isLowNearer = Math.abs(value - low) <= Math.abs(value - high)
      if (Math.min(Math.abs(value - low), Math.abs(value - high)) > reach) return 0
      return isLowNearer ? -1 : 1
    }
    const isNear =
      point.x > left - reach &&
      point.x < right + reach &&
      point.y > top - reach &&
      point.y < bottom + reach
    grab.current = isNear
      ? {
          edges,
          from: point,
          across: side(point.x, left, right),
          down: side(point.y, top, bottom),
        }
      : null
  }

  const drag = (point: PhotoPoint) => {
    if (!grab.current) return
    const { edges: start, from, across, down } = grab.current
    const byX = point.x - from.x
    const byY = point.y - from.y
    const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))
    if (across === 0 && down === 0) {
      const x = clamp(byX, -start.left, photo.width - start.right)
      const y = clamp(byY, -start.top, photo.height - start.bottom)
      setEdges({
        left: start.left + x,
        right: start.right + x,
        top: start.top + y,
        bottom: start.bottom + y,
      })
      return
    }
    setEdges({
      left: across === -1 ? clamp(start.left + byX, 0, start.right - SMALLEST_AREA) : start.left,
      right:
        across === 1
          ? clamp(start.right + byX, start.left + SMALLEST_AREA, photo.width)
          : start.right,
      top: down === -1 ? clamp(start.top + byY, 0, start.bottom - SMALLEST_AREA) : start.top,
      bottom:
        down === 1
          ? clamp(start.bottom + byY, start.top + SMALLEST_AREA, photo.height)
          : start.bottom,
    })
  }

  const whole = `M0 0H${photo.width}V${photo.height}H0Z`
  const hole = `M${left} ${top}V${bottom}H${right}V${top}Z`
  const corners = [left, right].flatMap((x) => [top, bottom].map((y) => ({ x, y })))

  return (
    <div className="flex flex-col gap-4">
      <p>
        Drag the corners around a clean, flat part of the print. Leave out the ruler, wrinkles and
        shadows.
      </p>
      <PhotoStage
        photo={photo}
        label="Photo with the part to keep"
        onPress={press}
        onDrag={drag}
        onRelease={() => {
          grab.current = null
        }}
      >
        <path d={`${whole}${hole}`} fill="#493A31" fillOpacity="0.55" fillRule="evenodd" />
        <path
          d={hole}
          fill="none"
          stroke="#FFFFFF"
          strokeWidth="2.5"
          vectorEffect="non-scaling-stroke"
        />
        {corners.map(({ x, y }) => (
          <circle
            key={`${x === left}-${y === top}`}
            cx={x}
            cy={y}
            r={handle}
            fill="#FFFFFF"
            stroke="#BE7B77"
            strokeWidth="4"
            vectorEffect="non-scaling-stroke"
          />
        ))}
      </PhotoStage>
      <div className="flex flex-wrap justify-between gap-3">
        <Button disabled={isSaving} onClick={onBack}>
          Back
        </Button>
        <Button
          tone="confirm"
          disabled={isSaving}
          onClick={() =>
            onCrop({ x: left, y: top, width: right - left, height: bottom - top })
          }
        >
          Use this part
        </Button>
      </div>
    </div>
  )
}
