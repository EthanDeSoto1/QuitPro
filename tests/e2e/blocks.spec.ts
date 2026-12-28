import type { Page } from '@playwright/test'
import { expect, openApp, test, waitUntilReadyOffline } from './appTest'

const canvasOf = (page: Page) => page.getByRole('img', { name: /by \d grid/ })
const patchesOf = (page: Page) => canvasOf(page).locator('polygon')

async function cellPoint(page: Page, gridSize: number, row: number, col: number) {
  return canvasOf(page).evaluate(
    (element, cell) => {
      const svg = element as SVGSVGElement
      const lines = svg.querySelector('g')!.getBBox()
      const step = lines.width / cell.gridSize
      const point = new DOMPoint((cell.col + 0.5) * step, (cell.row + 0.4) * step)
      const { x, y } = point.matrixTransform(svg.getScreenCTM()!)
      return { x, y }
    },
    { gridSize, row, col },
  )
}

async function tapCell(page: Page, row: number, col: number, gridSize = 4) {
  const { x, y } = await cellPoint(page, gridSize, row, col)
  await page.touchscreen.tap(x, y)
}

async function startBlock(page: Page, url: string) {
  await openApp(page, url)
  await page.getByRole('button', { name: 'New block' }).tap()
  await page.getByRole('button', { name: 'Start designing' }).tap()
  await expect(canvasOf(page).locator('path').first()).toBeAttached()
}

type FakePointer = { type: string; id: number; pointerType: string; x: number; y: number }

async function sendPointers(page: Page, pointers: FakePointer[]) {
  await canvasOf(page).evaluate((element, events) => {
    element.setPointerCapture = () => {}
    for (const { type, id, pointerType, x, y } of events) {
      element.dispatchEvent(
        new PointerEvent(type, {
          pointerId: id,
          pointerType,
          clientX: x,
          clientY: y,
          button: type === 'pointermove' ? -1 : 0,
          bubbles: true,
          cancelable: true,
        }),
      )
    }
  }, pointers)
}

test('builds a Sawtooth Star by touch and finds it again offline', async ({
  page,
  app,
  context,
}) => {
  await startBlock(page, app.url)
  await waitUntilReadyOffline(page)
  const fabric = (name: string) =>
    page.getByRole('group', { name: 'Fabrics' }).getByRole('button', { name, exact: true })
  const piece = (name: string) => page.getByRole('button', { name, exact: true })

  await fabric('Background').tap()
  for (const [row, col] of [
    [0, 0],
    [0, 3],
    [3, 0],
    [3, 3],
  ] as const) {
    await tapCell(page, row, col)
  }

  await piece('Flying geese').tap()
  await tapCell(page, 3, 1)
  await piece('Turn piece').tap()
  await tapCell(page, 1, 0)
  await piece('Turn piece').tap()
  await tapCell(page, 0, 1)
  await piece('Turn piece').tap()
  await tapCell(page, 1, 3)

  await piece('Square').tap()
  await fabric('Main').tap()
  await piece('Size: more').tap()
  await tapCell(page, 1, 1)

  await expect(page.getByText('Every cell is filled')).toBeVisible()
  await expect(patchesOf(page)).toHaveCount(17)
  await page.getByRole('textbox', { name: 'Block name' }).fill('My star')
  await expect(page.getByText('Saved', { exact: true })).toBeVisible()

  await page.close()
  await app.server.stop()
  const reopened = await context.newPage()
  await reopened.goto(app.url)
  await reopened.getByRole('link', { name: /My star/ }).tap()
  await expect(patchesOf(reopened)).toHaveCount(17)
  await expect(reopened.getByText('Every cell is filled')).toBeVisible()
})

test('undo, redo and every tool work', async ({ page, app }) => {
  await startBlock(page, app.url)
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await button('Fill row').tap()
  await button('Half-square triangle').tap()
  await tapCell(page, 0, 2)
  await expect(patchesOf(page)).toHaveCount(8)

  const firstPatch = patchesOf(page).first()
  const before = await firstPatch.getAttribute('points')
  await button('Turn').tap()
  await tapCell(page, 0, 0)
  await expect(firstPatch).not.toHaveAttribute('points', before!)

  await button('Erase').tap()
  await tapCell(page, 0, 1)
  await expect(patchesOf(page)).toHaveCount(6)

  await button('Undo').tap()
  await expect(patchesOf(page)).toHaveCount(8)
  await button('Undo').tap()
  await expect(firstPatch).toHaveAttribute('points', before!)
  await button('Undo').tap()
  await expect(patchesOf(page)).toHaveCount(0)
  await expect(button('Undo')).toBeDisabled()
  await button('Redo').tap()
  await expect(patchesOf(page)).toHaveCount(8)

  await button('Options').tap()
  await button('Mirror it').tap()
  await expect(patchesOf(page)).toHaveCount(16)
})

test('two fingers zoom without drawing, and a resting palm draws nothing', async ({
  page,
  app,
}) => {
  await startBlock(page, app.url)
  const start = await cellPoint(page, 4, 1, 1)
  const other = await cellPoint(page, 4, 2, 2)
  const viewBox = () => canvasOf(page).getAttribute('viewBox')
  const fitted = await viewBox()

  await sendPointers(page, [
    { type: 'pointerdown', id: 1, pointerType: 'touch', ...start },
    { type: 'pointerdown', id: 2, pointerType: 'touch', ...other },
    { type: 'pointermove', id: 1, pointerType: 'touch', x: start.x - 60, y: start.y - 60 },
    { type: 'pointerup', id: 1, pointerType: 'touch', x: start.x - 60, y: start.y - 60 },
    { type: 'pointerup', id: 2, pointerType: 'touch', ...other },
  ])
  await expect(patchesOf(page)).toHaveCount(0)
  expect(await viewBox()).not.toBe(fitted)
  await page.getByRole('button', { name: 'Fit', exact: true }).tap()
  expect(await viewBox()).toBe(fitted)

  await sendPointers(page, [
    { type: 'pointerdown', id: 3, pointerType: 'touch', ...other },
    { type: 'pointerdown', id: 4, pointerType: 'pen', ...start },
    { type: 'pointerup', id: 4, pointerType: 'pen', ...start },
    { type: 'pointerup', id: 3, pointerType: 'touch', ...other },
  ])
  await expect(patchesOf(page)).toHaveCount(1)
  await tapCell(page, 3, 3)
  await expect(patchesOf(page)).toHaveCount(1)
  await page.getByRole('button', { name: 'Use finger' }).tap()
  await tapCell(page, 3, 3)
  await expect(patchesOf(page)).toHaveCount(2)
})

test('starter blocks open as copies, and delete can be undone', async ({ page, app }) => {
  await openApp(page, app.url)
  await page.getByRole('button', { name: 'Starter blocks' }).tap()
  await expect(page.getByRole('dialog').getByRole('listitem')).toHaveCount(14)
  await page.getByRole('button', { name: /Ohio Star/ }).tap()
  await expect(patchesOf(page)).toHaveCount(21)
  await page.getByRole('button', { name: 'Options' }).tap()
  await page.getByRole('button', { name: 'Delete block' }).tap()
  await expect(page.getByText('No blocks yet')).toBeVisible()
  await page.getByRole('button', { name: 'Undo' }).tap()
  await expect(page.getByRole('link', { name: /Ohio Star/ })).toBeVisible()
})

test('changing a fabric color changes every block that uses it', async ({ page, app }) => {
  await openApp(page, app.url)
  await page.getByRole('link', { name: 'Fabric' }).tap()
  await page.getByRole('button', { name: 'Add a solid color' }).tap()
  await page.getByRole('button', { name: 'Navy' }).tap()
  await page.getByRole('button', { name: 'Save fabric' }).tap()

  await page.getByRole('link', { name: 'Blocks' }).tap()
  await page.getByRole('button', { name: 'Starter blocks' }).tap()
  await page.getByRole('button', { name: /Nine Patch/ }).tap()
  await page.getByRole('button', { name: 'Change color' }).tap()
  await page.getByRole('dialog').getByRole('button', { name: 'Navy' }).first().tap()
  await page.getByRole('button', { name: 'Done' }).tap()
  await expect(patchesOf(page).first()).toHaveAttribute('fill', '#27364F')

  await page.getByRole('link', { name: 'Fabric' }).tap()
  await page.getByRole('button', { name: /Navy/ }).tap()
  await page.getByRole('button', { name: 'Teal' }).tap()
  await page.getByRole('button', { name: 'Save fabric' }).tap()
  await page.getByRole('link', { name: 'Blocks' }).tap()
  await expect(page.getByRole('listitem').locator('polygon').first()).toHaveAttribute(
    'fill',
    '#2F6F6F',
  )
})
