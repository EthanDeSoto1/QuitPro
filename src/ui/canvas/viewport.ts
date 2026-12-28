export type ScreenPoint = { x: number; y: number }
export type Size = { width: number; height: number }
export type Viewport = { x: number; y: number; scale: number }

const MARGIN = 0.94
const MAX_ZOOM = 12

export function fitViewport(design: Size, screen: Size): Viewport {
  const scale =
    Math.min(screen.width / design.width, screen.height / design.height) * MARGIN
  return {
    x: design.width / 2 - screen.width / scale / 2,
    y: design.height / 2 - screen.height / scale / 2,
    scale,
  }
}

export function toDesignPoint(view: Viewport, point: ScreenPoint): ScreenPoint {
  return { x: view.x + point.x / view.scale, y: view.y + point.y / view.scale }
}

function limit(value: number, low: number, high: number): number {
  return Math.min(Math.max(value, low), high)
}

function keepInSight(view: Viewport, design: Size, screen: Size): Viewport {
  const width = screen.width / view.scale
  const height = screen.height / view.scale
  return {
    ...view,
    x: limit(view.x, -width / 2, design.width - width / 2),
    y: limit(view.y, -height / 2, design.height - height / 2),
  }
}

export function zoomAt(
  view: Viewport,
  point: ScreenPoint,
  factor: number,
  design: Size,
  screen: Size,
): Viewport {
  const fitted = fitViewport(design, screen).scale
  const scale = limit(view.scale * factor, fitted, fitted * MAX_ZOOM)
  const anchor = toDesignPoint(view, point)
  return keepInSight(
    { x: anchor.x - point.x / scale, y: anchor.y - point.y / scale, scale },
    design,
    screen,
  )
}

export function moveView(
  view: Viewport,
  from: ScreenPoint[],
  to: ScreenPoint[],
  design: Size,
  screen: Size,
): Viewport {
  const start = middleOf(from)
  const end = middleOf(to)
  const moved = {
    ...view,
    x: view.x - (end.x - start.x) / view.scale,
    y: view.y - (end.y - start.y) / view.scale,
  }
  const startSpread = spreadOf(from)
  const factor = startSpread > 0 ? spreadOf(to) / startSpread : 1
  return zoomAt(moved, end, factor || 1, design, screen)
}

function middleOf(points: ScreenPoint[]): ScreenPoint {
  const total = points.reduce((sum, { x, y }) => ({ x: sum.x + x, y: sum.y + y }), { x: 0, y: 0 })
  return { x: total.x / points.length, y: total.y / points.length }
}

function spreadOf(points: ScreenPoint[]): number {
  const [first, second] = points
  return first && second ? Math.hypot(first.x - second.x, first.y - second.y) : 0
}
