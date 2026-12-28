import { expect, test } from 'vitest'
import { fitViewport, moveView, toDesignPoint, zoomAt } from '../../src/ui/canvas/viewport'

const design = { width: 96, height: 96 }
const screen = { width: 800, height: 500 }
const fitted = fitViewport(design, screen)

test('the whole design fits in the middle of the screen', () => {
  const middle = toDesignPoint(fitted, { x: 400, y: 250 })
  expect(middle.x).toBeCloseTo(48)
  expect(middle.y).toBeCloseTo(48)
  expect(design.height * fitted.scale).toBeLessThanOrEqual(screen.height)
})

test('zooming keeps the same spot under the finger', () => {
  const finger = { x: 450, y: 300 }
  const zoomed = zoomAt(fitted, finger, 3, design, screen)
  expect(zoomed.scale).toBeCloseTo(fitted.scale * 3)
  expect(toDesignPoint(zoomed, finger).x).toBeCloseTo(toDesignPoint(fitted, finger).x)
  expect(toDesignPoint(zoomed, finger).y).toBeCloseTo(toDesignPoint(fitted, finger).y)
})

test('a pinch keeps both spots under both fingers', () => {
  const from = [
    { x: 380, y: 250 },
    { x: 420, y: 250 },
  ]
  const to = [
    { x: 330, y: 260 },
    { x: 450, y: 260 },
  ]
  const view = moveView(fitted, from, to, design, screen)
  from.forEach((start, index) => {
    const before = toDesignPoint(fitted, start)
    const after = toDesignPoint(view, to[index]!)
    expect(after.x).toBeCloseTo(before.x)
    expect(after.y).toBeCloseTo(before.y)
  })
})

test('the design can never be lost off screen or made smaller than the screen', () => {
  const far = moveView(fitted, [{ x: 0, y: 0 }], [{ x: 9000, y: 9000 }], design, screen)
  expect(toDesignPoint(far, { x: 400, y: 250 }).x).toBeGreaterThanOrEqual(0)
  expect(zoomAt(fitted, { x: 0, y: 0 }, 0.01, design, screen).scale).toBe(fitted.scale)
})
