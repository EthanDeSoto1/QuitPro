import { type PointerEvent, type RefObject, useEffect, useRef, useState } from 'react'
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

export type CanvasGestures = {
  onPress: (point: ScreenPoint, scale: number) => void
  onDrag: (point: ScreenPoint, scale: number) => void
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

export function useCanvasGestures<T extends HTMLElement | SVGElement>(
  elementRef: RefObject<T | null>,
  canvasView: CanvasView,
  design: Size,
  gestures: CanvasGestures,
) {
  const { movedView, setMovedView, isPencilMode, setIsPencilMode } = canvasView
  const { onPress, onDrag, onRelease, onCancel } = gestures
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
    const element = elementRef.current!
    const observer = new ResizeObserver(() => {
      const { width, height } = element.getBoundingClientRect()
      if (width > 0 && height > 0) setScreen({ width, height })
      setMovedView(null)
    })
    observer.observe(element)

    const zoomWithWheel = (event: Event) => {
      if (!(event instanceof WheelEvent)) return
      event.preventDefault()
      const point = screenPoint(event, element)
      const factor = Math.exp(-event.deltaY * WHEEL_SPEED)
      navigate((current, size) => zoomAt(current, point, factor, latest.current.design, size))
    }
    element.addEventListener('wheel', zoomWithWheel, { passive: false })
    return () => {
      observer.disconnect()
      element.removeEventListener('wheel', zoomWithWheel)
    }
  }, [elementRef, setMovedView])

  useEffect(() => setMovedView(null), [design.width, design.height, setMovedView])

  const designPoint = (event: { clientX: number; clientY: number }) =>
    toDesignPoint(latest.current.view!, screenPoint(event, elementRef.current!))

  const startEdit = (event: PointerEvent) => {
    activity.current = { kind: 'edit', pointerId: event.pointerId }
    onPress(designPoint(event), latest.current.view!.scale)
  }

  const cancelEdit = () => {
    if (activity.current.kind === 'edit') onCancel()
  }

  const handleDown = (event: PointerEvent<T>) => {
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

  const handleMove = (event: PointerEvent<T>) => {
    const current = activity.current
    if (current.kind === 'edit' && current.pointerId === event.pointerId) {
      const steps = event.nativeEvent.getCoalescedEvents?.() ?? []
      for (const step of steps.length > 0 ? steps : [event.nativeEvent]) {
        onDrag(designPoint(step), latest.current.view!.scale)
      }
      return
    }
    if (current.kind !== 'navigate' || !touches.current.has(event.pointerId)) return
    const from = [...touches.current.values()]
    touches.current.set(event.pointerId, screenPoint(event, event.currentTarget))
    const to = [...touches.current.values()]
    navigate((currentView, size) => moveView(currentView, from, to, latest.current.design, size))
  }

  const handleEnd = (event: PointerEvent<T>) => {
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

  return {
    view,
    screen,
    designPoint,
    handlers: {
      onPointerDown: handleDown,
      onPointerMove: handleMove,
      onPointerUp: handleEnd,
      onPointerCancel: handleEnd,
    },
  }
}

function screenPoint(
  event: { clientX: number; clientY: number },
  element: Element,
): ScreenPoint {
  const { left, top } = element.getBoundingClientRect()
  return { x: event.clientX - left, y: event.clientY - top }
}
