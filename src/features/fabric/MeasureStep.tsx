import { useRef, useState } from 'react'
import { Button } from '../../ui/Button'
import { InchesField } from '../../ui/InchesField'
import type { LoadedPhoto } from '../../ui/photos'
import { type PhotoPoint, PhotoStage } from './PhotoStage'

type MeasureStepProps = {
  photo: LoadedPhoto
  onMeasured: (pixelsPerInch: number) => void
  onSkip: () => void
}

const LOUPE_PART = 0.07
const CLOSEST_MARKERS = 20

export function MeasureStep({ photo, onMeasured, onSkip }: MeasureStepProps) {
  const [markers, setMarkers] = useState<[PhotoPoint, PhotoPoint]>([
    { x: photo.width * 0.25, y: photo.height * 0.5 },
    { x: photo.width * 0.75, y: photo.height * 0.5 },
  ])
  const [apart, setApart] = useState<number | null>(null)
  const [moving, setMoving] = useState<0 | 1 | null>(null)
  const grabbedAt = useRef<PhotoPoint>({ x: 0, y: 0 })
  const [first, second] = markers
  const pixels = Math.hypot(second.x - first.x, second.y - first.y)
  const cross = Math.max(photo.width, photo.height) * 0.05

  const press = (point: PhotoPoint) => {
    const far = markers.map((marker) => Math.hypot(marker.x - point.x, marker.y - point.y))
    const nearest = far[0]! <= far[1]! ? 0 : 1
    const marker = markers[nearest]
    grabbedAt.current = { x: marker.x - point.x, y: marker.y - point.y }
    setMoving(nearest)
  }

  const drag = (point: PhotoPoint) => {
    if (moving === null) return
    const keepInside = (value: number, max: number) => Math.min(max, Math.max(0, value))
    const moved = {
      x: keepInside(point.x + grabbedAt.current.x, photo.width),
      y: keepInside(point.y + grabbedAt.current.y, photo.height),
    }
    setMarkers(moving === 0 ? [moved, second] : [first, moved])
  }

  const watched = moving === null ? null : markers[moving]
  const loupe = Math.max(photo.width, photo.height) * LOUPE_PART

  return (
    <div className="flex flex-col gap-4">
      <p>
        Drag the two markers onto your ruler, as far apart as you can. Then type how far apart
        they are.
      </p>
      <div className="relative">
        <PhotoStage
          photo={photo}
          label="Photo with two markers"
          onPress={press}
          onDrag={drag}
          onRelease={() => setMoving(null)}
        >
          <line
            x1={first.x}
            y1={first.y}
            x2={second.x}
            y2={second.y}
            stroke="#FFFFFF"
            strokeWidth="5"
            vectorEffect="non-scaling-stroke"
          />
          <line
            x1={first.x}
            y1={first.y}
            x2={second.x}
            y2={second.y}
            stroke="#BE7B77"
            strokeWidth="2.5"
            vectorEffect="non-scaling-stroke"
          />
          {markers.map((marker, index) => (
            <Marker key={index} at={marker} size={cross} />
          ))}
        </PhotoStage>
        {watched && (
          <svg
            viewBox={`${watched.x - loupe} ${watched.y - loupe} ${loupe * 2} ${loupe * 2}`}
            aria-hidden="true"
            className={`pointer-events-none absolute top-2 size-32 rounded-full border-3 border-rose bg-white ${watched.x < photo.width / 2 ? 'right-2' : 'left-2'}`}
          >
            <image href={photo.url} width={photo.width} height={photo.height} />
            <Marker at={watched} size={cross} />
          </svg>
        )}
      </div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="w-60">
          <InchesField
            label="Distance between the markers"
            value={apart}
            placeholder='Like 6"'
            min={0.5}
            max={120}
            onChange={setApart}
          />
        </div>
        <div className="flex flex-wrap gap-3">
          <Button onClick={onSkip}>There is no ruler</Button>
          <Button
            tone="confirm"
            disabled={apart === null || pixels < CLOSEST_MARKERS}
            onClick={() => onMeasured(pixels / apart!)}
          >
            Next
          </Button>
        </div>
      </div>
    </div>
  )
}

function Marker({ at, size }: { at: PhotoPoint; size: number }) {
  const path = `M${at.x - size} ${at.y}H${at.x + size}M${at.x} ${at.y - size}V${at.y + size}`
  return (
    <g fill="none">
      <path d={path} stroke="#FFFFFF" strokeWidth="5" vectorEffect="non-scaling-stroke" />
      <circle
        cx={at.x}
        cy={at.y}
        r={size * 0.6}
        stroke="#FFFFFF"
        strokeWidth="6"
        vectorEffect="non-scaling-stroke"
      />
      <path d={path} stroke="#8F3F3B" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
      <circle
        cx={at.x}
        cy={at.y}
        r={size * 0.6}
        stroke="#8F3F3B"
        strokeWidth="3"
        vectorEffect="non-scaling-stroke"
      />
    </g>
  )
}
