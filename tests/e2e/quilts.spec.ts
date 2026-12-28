import type { Page } from '@playwright/test'
import { fitViewport } from '../../src/ui/canvas/viewport'
import { expect, openApp, test, waitUntilReadyOffline, waitUntilSaved } from './appTest'

const canvasOf = (page: Page) => page.getByRole('img', { name: /blocks across/ })
const button = (page: Page, name: string | RegExp) =>
  page.getByRole('button', { name, exact: true })

type Grid = { rows: number; cols: number; block: number }

const baby: Grid = { rows: 4, cols: 3, block: 96 }

async function placePoint(page: Page, { rows, cols, block }: Grid, row: number, col: number) {
  const box = (await canvasOf(page).boundingBox())!
  const view = fitViewport({ width: cols * block, height: rows * block }, box)
  return {
    x: box.x + ((col + 0.5) * block - view.x) * view.scale,
    y: box.y + ((row + 0.5) * block - view.y) * view.scale,
  }
}

async function colorAt(page: Page, point: { x: number; y: number }) {
  return canvasOf(page).evaluate((element, { x, y }) => {
    const canvas = element as HTMLCanvasElement
    const box = canvas.getBoundingClientRect()
    const density = canvas.width / box.width
    const pixel = canvas
      .getContext('2d')!
      .getImageData((x - box.x) * density, (y - box.y) * density, 1, 1).data
    return [...pixel.slice(0, 3)].join(',')
  }, point)
}

async function addStarter(page: Page, name: RegExp) {
  await page.getByRole('link', { name: 'Blocks' }).tap()
  await button(page, 'Starter blocks').tap()
  await page.getByRole('dialog').getByRole('button', { name }).tap()
  await expect(page.getByRole('img', { name: /by \d grid/ })).toBeVisible()
}

async function startBabyQuilt(page: Page) {
  await page.getByRole('link', { name: 'Quilts' }).tap()
  await button(page, 'New quilt').tap()
  await page.getByRole('button', { name: /^Baby/ }).tap()
  await button(page, 'Start planning').tap()
  await expect(page.getByText('12 empty places')).toBeVisible()
}

const tile = (page: Page, name: RegExp) =>
  page.getByRole('group', { name: 'Blocks to place' }).getByRole('button', { name })

test('plans a quilt by touch and finds it again offline', async ({ page, app, context }) => {
  await openApp(page, app.url)
  await waitUntilReadyOffline(page)
  await addStarter(page, /Sawtooth Star/)
  await startBabyQuilt(page)
  await expect(page.getByText('36" × 48" finished')).toBeVisible()

  await tile(page, /Sawtooth Star/).tap()
  const first = await placePoint(page, baby, 0, 0)
  expect(await colorAt(page, first)).toBe('255,255,255')
  await page.touchscreen.tap(first.x, first.y)
  await expect(page.getByText('11 empty places')).toBeVisible()
  await expect.poll(() => colorAt(page, first)).not.toBe('255,255,255')

  const dragged = await placePoint(page, baby, 3, 1)
  const canvasBox = (await canvasOf(page).boundingBox())!
  await tile(page, /Sawtooth Star/).dragTo(canvasOf(page), {
    targetPosition: { x: dragged.x - canvasBox.x, y: dragged.y - canvasBox.y },
  })
  await expect(page.getByText('10 empty places')).toBeVisible()
  await button(page, 'Undo').tap()

  await button(page, 'Fill row').tap()
  const second = await placePoint(page, baby, 1, 2)
  await page.touchscreen.tap(second.x, second.y)
  await expect(page.getByText('8 empty places')).toBeVisible()
  await button(page, 'Undo').tap()
  await expect(page.getByText('11 empty places')).toBeVisible()

  await button(page, 'Fill the whole quilt').tap()
  await button(page, 'Use only Sawtooth Star').tap()
  await expect(page.getByText('Every place is filled')).toBeVisible()

  await button(page, 'Layout').tap()
  await page.getByLabel('Sashing width').selectOption({ label: '2"' })
  await page.getByRole('dialog').getByRole('button', { name: /^Use / }).tap()
  await expect(page.getByText('40" × 54" finished')).toBeVisible()
  await button(page, 'Add a border').tap()
  await expect(page.getByText('48" × 62" finished')).toBeVisible()

  await button(page, 'Options').tap()
  await page.getByLabel('Where is this quilt now?').selectOption('Sewing')
  await button(page, 'Close').tap()
  await page.getByRole('textbox', { name: 'Quilt name' }).fill('For the baby')
  await waitUntilSaved(page)

  const reopened = await context.newPage()
  await app.server.stop()
  await reopened.goto(`${app.url}/quilts`)
  const card = reopened.getByRole('link', { name: /For the baby/ })
  await expect(card).toContainText('48" × 62"')
  await expect(card).toContainText('Sewing')
  await card.tap()
  await expect(reopened.getByText('Every place is filled')).toBeVisible()
})

test('swaps a fabric everywhere and recolors one block', async ({ page, app }) => {
  await openApp(page, app.url)
  await addStarter(page, /Sawtooth Star/)
  await startBabyQuilt(page)
  await tile(page, /Sawtooth Star/).tap()
  await button(page, 'Fill the whole quilt').tap()
  await button(page, 'Use only Sawtooth Star').tap()

  const chooseColor = async (name: string) => {
    const picker = page.getByRole('dialog').last()
    await picker.getByRole('button', { name, exact: true }).first().tap()
    await picker.getByRole('button', { name: `Use ${name}`, exact: true }).tap()
  }
  await button(page, 'Fabrics').tap()
  const inQuilt = page.getByRole('group', { name: 'Fabrics in this quilt' }).getByRole('button')
  await expect(inQuilt).toHaveCount(2)
  await inQuilt.first().tap()
  await chooseColor('Navy')
  const [first, last] = [
    await placePoint(page, baby, 0, 0),
    await placePoint(page, baby, 3, 2),
  ]
  await expect.poll(() => colorAt(page, first)).toBe('39,54,79')
  expect(await colorAt(page, last)).toBe('39,54,79')

  await button(page, 'Blocks').tap()
  await button(page, 'Recolor').tap()
  await page.touchscreen.tap(first.x, first.y)
  await page.getByRole('dialog').getByRole('button', { name: /Navy/ }).tap()
  await chooseColor('Teal')
  await button(page, 'Change this one').tap()
  await expect.poll(() => colorAt(page, first)).toBe('47,111,111')
  expect(await colorAt(page, last)).toBe('39,54,79')
})

test('a block of another size is copied in the right size', async ({ page, app }) => {
  await openApp(page, app.url)
  await addStarter(page, /Sawtooth Star/)
  await startBabyQuilt(page)
  await tile(page, /Sawtooth Star/).tap()
  await button(page, 'Fill the whole quilt').tap()
  await button(page, 'Use only Sawtooth Star').tap()
  await button(page, 'Layout').tap()
  await page.getByLabel('Finished block size').selectOption({ label: '10"' })
  await expect(page.getByText('30" × 40" finished')).toBeVisible()
  await button(page, 'Fix sizes').tap()
  await button(page, 'Make 10" copy').tap()
  await expect(page.getByText(/different size/)).toBeHidden()

  await page.getByLabel('Finished block size').selectOption({ label: '10½"' })
  await button(page, 'Fix sizes').tap()
  await expect(page.getByText('Sizes that work:')).toBeVisible()
  await expect(button(page, 'Make 10½" copy')).toBeHidden()
  await button(page, 'OK').tap()

  await page.getByRole('link', { name: 'Blocks' }).tap()
  await button(page, 'Delete Sawtooth Star 10"').tap()
  await expect(page.getByRole('dialog')).toContainText('New baby quilt')
  await button(page, 'Keep it').tap()
  await expect(page.getByRole('link', { name: /Sawtooth Star 10"/ })).toBeVisible()
})

async function slowFrameTime(page: Page) {
  return canvasOf(page).evaluate(async (canvas) => {
    const { left, top, width, height } = canvas.getBoundingClientRect()
    const frame = () => new Promise<number>((resolve) => requestAnimationFrame(resolve))
    const frameTimes: number[] = []
    let previous = await frame()
    for (let step = 0; step < 60; step++) {
      canvas.dispatchEvent(
        new WheelEvent('wheel', {
          deltaY: step < 30 ? -60 : 60,
          clientX: left + width * (0.3 + step / 150),
          clientY: top + height / 2,
          cancelable: true,
        }),
      )
      const now = await frame()
      frameTimes.push(now - previous)
      previous = now
    }
    return frameTimes.sort((a, b) => a - b)[Math.floor(frameTimes.length * 0.9)]!
  })
}

test('a king quilt of 81 blocks pans and zooms smoothly', async ({ page, app }) => {
  await openApp(page, app.url)
  await addStarter(page, /Sawtooth Star/)
  await page.getByRole('link', { name: 'Quilts' }).tap()
  await button(page, 'New quilt').tap()
  await page.getByRole('button', { name: /^King/ }).tap()
  await button(page, 'Start planning').tap()
  await expect(page.getByText('108" × 108" finished')).toBeVisible()
  const empty = await slowFrameTime(page)
  await tile(page, /Sawtooth Star/).tap()
  await button(page, 'Fill the whole quilt').tap()
  await button(page, 'Use only Sawtooth Star').tap()
  await expect(page.getByText('Every place is filled')).toBeVisible()

  const filled = await slowFrameTime(page)
  console.log(`king quilt frames: ${empty.toFixed(1)} ms empty, ${filled.toFixed(1)} ms filled`)
  expect(filled).toBeLessThan(Math.max(50, empty * 1.5))
})

test('keeps a change made just before the app is closed', async ({ page, app, context }) => {
  await openApp(page, app.url)
  await startBabyQuilt(page)
  await page.getByRole('textbox', { name: 'Quilt name' }).fill('Last moment')
  const reopened = await context.newPage()
  await page.close({ runBeforeUnload: true })
  await reopened.goto(`${app.url}/quilts`)
  await expect(reopened.getByRole('link', { name: /Last moment/ })).toBeVisible()
})
