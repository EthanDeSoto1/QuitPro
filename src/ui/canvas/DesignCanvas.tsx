import { type ReactNode, useRef } from 'react'
import { type CanvasGestures, type CanvasView, useCanvasGestures } from './useCanvasGestures'
import type { Size } from './viewport'

type DesignCanvasProps = CanvasGestures & {
  canvasView: CanvasView
  design: Size
  label: string
  isGray?: boolean
  children: ReactNode | ((scale: number) => ReactNode)
}

export function DesignCanvas(props: DesignCanvasProps) {
  const { canvasView, design, label, isGray = false, children } = props
  const svgRef = useRef<SVGSVGElement>(null)
  const { view, screen, handlers } = useCanvasGestures(svgRef, canvasView, design, props)

  const viewBox =
    view && screen
      ? `${view.x} ${view.y} ${screen.width / view.scale} ${screen.height / view.scale}`
      : undefined

  return (
    <div className="relative h-full w-full bg-white">
      <svg
        ref={svgRef}
        role="img"
        aria-label={label}
        viewBox={viewBox}
        className={`absolute inset-0 h-full w-full touch-none select-none ${isGray ? 'grayscale' : ''}`}
        {...handlers}
      >
        {view && (typeof children === 'function' ? children(view.scale) : children)}
      </svg>
    </div>
  )
}
