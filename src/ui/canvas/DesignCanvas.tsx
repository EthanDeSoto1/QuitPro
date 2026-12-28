import { type PointerEvent, type ReactNode, useEffect, useRef, useState } from 'react'
import { Button } from '../Button'
import {
  fitViewport,
  moveView,
  type ScreenPoint,
  type Size,
  toDesignPoint,
  type Viewport,
  zoomAt,
} from './viewport'

export type CanvasView = {
  movedView: Viewport | null
  setMovedView: (view: Viewport | null) => void
  isPencilMode: boolean
  setIsPencilMode: (isPencilMode: boolean) => void
}

type DesignCanvasProps = {
  canvasView: CanvasView
  design: Size
  label: string
  isGray?: boolean
  children: ReactNode
  onPress: (point: ScreenPoint) => void
  onDrag: (point: ScreenPoint) => void
  onRelease: () => void
  onCancel: () => void
}

type Activity = { kind: 'idle' } | { kind: 'edit'; pointerId: number } | { kind: 'navigate' }

const WHEEL_SPEED = 0.002

export function useCanvasView(): CanvasView {
  const [movedView, setMovedView] = useState<Viewport | null>(null)
  const [isPencilMode, setIsPencilMode] = useState(false)
  return { movedView, setMovedView, isPencilMode, setIsPencilMode }
}

export function CanvasControls({ canvasView }: { canvasView: CanvasView }) {
  const { movedView, setMovedView, isPencilMode, setIsPencilMode } = canvasView
  return (
    <>
      {isPencilMode && <Button onClick={() => setIsPencilMode(false)}>Use finger</Button>}
      <Button disabled={!movedView} onClick={() => setMovedView(null)}>
        Fit
      </Button>
    </>
  )
}

export function DesignCanvas(props: DesignCanvasProps) {
  const { movedView, setMovedView, isPencilMode, setIsPencilMode } = props.canvasView
  const { design, label, isGray = false, children, onPress, onDrag, onRelease, onCancel } = props
  const svgRef = useRef<SVGSVGElement>(null)
  const touches = useRef(new Map<number, ScreenPoint>())
  const activity = useRef<Activity>({ kind: 'idle' })
  const [screen, setScreen] = useState<Size | null>(null)

  const view = screen && (movedView ?? fitViewport(design, screen))
  const latest = useRef({ view, screen, design })
  latest.current = { view, screen, design }

  const navigate = (change: (view: Viewport, screen: Size) => Viewport) => {
    const { view: currentView, screen: currentScreen } = latest.current
    if (!currentView || !currentScreen) return
    const changed = change(currentView, currentScreen)
    latest.current.view = changed
    setMovedView(changed)
  }

  useEffect(() => {
    const svg = svgRef.current!
    const observer = new ResizeObserver(() => {
      const { width, height } = svg.getBoundingClientRect()
      if (width > 0 && height > 0) setScreen({ width, height })
      setMovedView(null)
    })
    observer.observe(svg)

    const zoomWithWheel = (event: WheelEvent) => {
      event.preventDefault()
      const point = screenPoint(event, svg)
      const factor = Math.exp(-event.deltaY * WHEEL_SPEED)
      navigate((current, size) => zoomAt(current, point, factor, latest.current.design, size))
    }
    svg.addEventListener('wheel', zoomWithWheel, { passive: false })
    return () => {
      observer.disconnect()
      svg.removeEventListener('wheel', zoomWithWheel)
    }
  }, [setMovedView])

  useEffect(() => setMovedView(null), [design.width, design.height, setMovedView])

  const designPoint = (event: { clientX: number; clientY: number }) =>
    toDesignPoint(latest.current.view!, screenPoint(event, svgRef.current!))

  const startEdit = (event: PointerEvent) => {
    activity.current = { kind: 'edit', pointerId: event.pointerId }
    onPress(designPoint(event))
  }

  const cancelEdit = () => {
    if (activity.current.kind === 'edit') onCancel()
  }

  const handleDown = (event: PointerEvent<SVGSVGElement>) => {
    if (!latest.current.view || event.button !== 0) return
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
    event.currentTarget.setPointerCapture(event.pointerId)

    if (event.pointerType !== 'touch') {
      if (event.pointerType === 'pen') setIsPencilMode(true)
      cancelEdit()
      touches.current.clear()
      startEdit(event)
      return
    }

    const isPencilDrawing =
      activity.current.kind === 'edit' && !touches.current.has(activity.current.pointerId)
    if (isPencilDrawing || touches.current.size === 2) return

    touches.current.set(event.pointerId, screenPoint(event, event.currentTarget))
    if (touches.current.size === 1 && !isPencilMode) {
      startEdit(event)
    } else {
      cancelEdit()
      activity.current = { kind: 'navigate' }
    }
  }

  const handleMove = (event: PointerEvent<SVGSVGElement>) => {
    const current = activity.current
    if (current.kind === 'edit' && current.pointerId === event.pointerId) {
      const steps = event.nativeEvent.getCoalescedEvents?.() ?? []
      for (const step of steps.length > 0 ? steps : [event.nativeEvent]) onDrag(designPoint(step))
      return
    }
    if (current.kind !== 'navigate' || !touches.current.has(event.pointerId)) return
    const from = [...touches.current.values()]
    touches.current.set(event.pointerId, screenPoint(event, event.currentTarget))
    const to = [...touches.current.values()]
    navigate((currentView, size) => moveView(currentView, from, to, latest.current.design, size))
  }

  const handleEnd = (event: PointerEvent<SVGSVGElement>) => {
    touches.current.delete(event.pointerId)
    const current = activity.current
    if (current.kind === 'edit' && current.pointerId === event.pointerId) {
      activity.current = { kind: 'idle' }
      if (event.type === 'pointerup') onRelease()
      else onCancel()
    } else if (current.kind === 'navigate' && touches.current.size === 0) {
      activity.current = { kind: 'idle' }
    }
  }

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
        onPointerDown={handleDown}
        onPointerMove={handleMove}
        onPointerUp={handleEnd}
        onPointerCancel={handleEnd}
      >
        {view && children}
      </svg>
    </div>
  )
}

function screenPoint(
  event: { clientX: number; clientY: number },
  element: Element,
): ScreenPoint {
  const { left, top } = element.getBoundingClientRect()
  return { x: event.clientX - left, y: event.clientY - top }
}
