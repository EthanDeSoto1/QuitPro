import { type DragEvent, useLayoutEffect, useRef } from 'react'
import type { Library } from '../../data/database'
import type { Point } from '../../domain/pieces'
import { quiltSize } from '../../domain/quiltLayout'
import type { Quilt } from '../../domain/types'
import {
  type CanvasGestures,
  type CanvasView,
  useCanvasGestures,
} from '../../ui/canvas/useCanvasGestures'
import type { ScreenPoint } from '../../ui/canvas/viewport'
import { usePrints } from '../fabric/prints'
import { paintOutline, paintQuilt, type QuiltLook, type Stamps } from './quiltPainter'

type QuiltCanvasProps = CanvasGestures & {
  canvasView: CanvasView
  quilt: Quilt
  library: Library
  look: QuiltLook
  outline: Point[] | null
  label: string
  onDropBlock: (point: ScreenPoint) => void
}

export function QuiltCanvas(props: QuiltCanvasProps) {
  const { canvasView, quilt, library, look, outline, label, onDropBlock } = props
  const prints = usePrints()
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const stamps = useRef<Stamps>(new Map())
  const { view, screen, designPoint, handlers } = useCanvasGestures(
    canvasRef,
    canvasView,
    quiltSize(quilt),
    props,
  )

  useLayoutEffect(() => {
    const canvas = canvasRef.current!
    const context = canvas.getContext('2d')
    if (!view || !screen || !context) return
    const density = window.devicePixelRatio || 1
    const pixels = {
      width: Math.round(screen.width * density),
      height: Math.round(screen.height * density),
    }
    if (canvas.width !== pixels.width) canvas.width = pixels.width
    if (canvas.height !== pixels.height) canvas.height = pixels.height
    const pixelView = { ...view, scale: view.scale * density }
    paintQuilt(context, { quilt, library, prints, look }, pixelView, pixels, stamps.current)
    if (outline) paintOutline(context, outline, pixelView, density)
  }, [view, screen, quilt, library, prints, look, outline])

  const handleDrop = (event: DragEvent) => {
    event.preventDefault()
    if (view) onDropBlock(designPoint(event))
  }

  return (
    <div className="relative h-full w-full bg-white">
      <canvas
        ref={canvasRef}
        role="img"
        aria-label={label}
        className={`absolute inset-0 h-full w-full touch-none select-none ${look === 'gray' ? 'grayscale' : ''}`}
        onDragOver={(event) => event.preventDefault()}
        onDrop={handleDrop}
        {...handlers}
      />
    </div>
  )
}
