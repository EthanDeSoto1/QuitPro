import { type PointerEvent, type ReactNode, useRef } from 'react'
import type { LoadedPhoto } from '../../ui/photos'

export type PhotoPoint = { x: number; y: number }

type PhotoStageProps = {
  photo: LoadedPhoto
  label: string
  onPress: (point: PhotoPoint, reach: number) => void
  onDrag: (point: PhotoPoint) => void
  onRelease: () => void
  children: ReactNode
}

const REACH = 34

export function PhotoStage(props: PhotoStageProps) {
  const { photo, label, onPress, onDrag, onRelease, children } = props
  const svgRef = useRef<SVGSVGElement>(null)
  const activePointer = useRef<number | null>(null)

  const readPoint = (event: PointerEvent) => {
    const box = svgRef.current!.getBoundingClientRect()
    const perPixel = photo.width / box.width
    const clamp = (value: number, max: number) => Math.min(max, Math.max(0, value))
    return {
      point: {
        x: clamp((event.clientX - box.left) * perPixel, photo.width),
        y: clamp((event.clientY - box.top) * perPixel, photo.height),
      },
      reach: REACH * perPixel,
    }
  }

  const release = (event: PointerEvent) => {
    if (activePointer.current !== event.pointerId) return
    activePointer.current = null
    onRelease()
  }

  return (
    <svg
      ref={svgRef}
      role="img"
      aria-label={label}
      viewBox={`0 0 ${photo.width} ${photo.height}`}
      style={{ aspectRatio: `${photo.width} / ${photo.height}` }}
      className="mx-auto block max-h-[50dvh] max-w-full touch-none rounded-lg border border-ink/30 select-none"
      onPointerDown={(event) => {
        if (activePointer.current !== null) return
        activePointer.current = event.pointerId
        event.currentTarget.setPointerCapture(event.pointerId)
        const { point, reach } = readPoint(event)
        onPress(point, reach)
      }}
      onPointerMove={(event) => {
        if (activePointer.current === event.pointerId) onDrag(readPoint(event).point)
      }}
      onPointerUp={release}
      onPointerCancel={release}
    >
      <image href={photo.url} width={photo.width} height={photo.height} />
      {children}
    </svg>
  )
}
