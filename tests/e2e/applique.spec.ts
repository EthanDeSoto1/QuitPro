import { readFile } from 'node:fs/promises'
import type { Page } from '@playwright/test'
import { PDFDocument } from 'pdf-lib'
import { fitViewport } from '../../src/ui/canvas/viewport'
import { expect, openApp, test, waitUntilReadyOffline } from './appTest'

type Point = { x: number; y: number }

const button = (page: Page, name: string | RegExp) =>
  page.getByRole('button', { name, exact: true })
const canvasOf = (page: Page) => page.getByRole('img', { name: /, \d+ pieces?$/ })
const layers = (page: Page) => page.getByRole('list', { name: 'Layers' })

async function startDesign(page: Page, name: string) {
  await page.getByRole('link', { name: 'Appliqué' }).tap()
  await button(page, 'New design').tap()
  await page.getByLabel('Design name').fill(name)
  await expect(canvasOf(page)).toBeVisible()
}

async function draw(page: Page, points: Point[]) {
  const box = (await canvasOf(page).boundingBox())!
  const view = fitViewport({ width: 80, height: 80 }, box)
  const places = points.map(({ x, y }) => ({
    x: box.x + (x * 8 - view.x) * view.scale,
    y: box.y + (y * 8 - view.y) * view.scale,
  }))
  await page.mouse.move(places[0]!.x, places[0]!.y)
  await page.mouse.down()
  for (const { x, y } of places.slice(1)) await page.mouse.move(x, y)
  await page.mouse.up()
}

function circle(center: Point, radius: number): Point[] {
  return Array.from({ length: 49 }, (_, index) => {
    const angle = (index / 48) * 2 * Math.PI
    return { x: center.x + radius * Math.cos(angle), y: center.y + radius * Math.sin(angle) }
  })
}

async function addLetters(page: Page, text: string) {
  await button(page, 'Draw').tap()
  await page.getByRole('button', { name: /Letters$/ }).tap()
  await page.getByLabel('Letters and numbers').fill(text)
  await button(page, 'Add letters').tap()
}

test('draws pieces, cuts a hole and keeps them offline', async ({ page, app, context }) => {
  await openApp(page, app.url)
  await waitUntilReadyOffline(page)
  await startDesign(page, 'Flower')

  await draw(page, circle({ x: 5, y: 5 }, 3))
  await expect(page.getByRole('img', { name: 'Flower, 1 piece' })).toBeVisible()

  await button(page, 'Draw').tap()
  await draw(page, [
    { x: 1, y: 1 },
    { x: 4, y: 4 },
    { x: 4, y: 1 },
    { x: 1, y: 4 },
  ])
  await expect(page.getByText('That line crosses itself')).toBeVisible()
  await expect(page.getByRole('img', { name: 'Flower, 1 piece' })).toBeVisible()

  await layers(page).getByRole('button').first().tap()
  await button(page, 'Hole').tap()
  await draw(page, circle({ x: 5, y: 5 }, 1))
  const drawnRings = canvasOf(page).locator('path[fill="#B7525A"], g[fill-rule] path').first()
  await expect(drawnRings).toHaveAttribute('d', /Z.*M.*Z/)

  await addLetters(page, 'Ro')
  await expect(layers(page).getByRole('button')).toHaveCount(3)
  await expect(page.getByText('Saved', { exact: true })).toBeVisible()

  const address = page.url()
  const reopened = await context.newPage()
  await page.close()
  await app.server.stop()
  await reopened.goto(address)
  await expect(layers(reopened).getByRole('button')).toHaveCount(3)
})

test('adds letters in a chosen font and remembers it', async ({ page, app }) => {
  await openApp(page, app.url)
  await startDesign(page, 'Name')
  await button(page, 'Draw').tap()
  await page.getByRole('button', { name: /Letters$/ }).tap()
  const fonts = page.getByRole('group', { name: 'Font' })
  await expect(fonts.getByRole('button')).toHaveCount(7)
  await expect(fonts.getByRole('button', { name: 'Plain' })).toHaveAttribute('aria-pressed', 'true')
  await fonts.getByRole('button', { name: 'Cursive' }).tap()
  await expect(page.getByText('Cursive has thin parts at this size')).toBeVisible()
  await page.getByLabel('Letters and numbers').fill('Eva')
  await button(page, 'Add letters').tap()
  await expect(layers(page).getByRole('button')).toHaveCount(3)

  await button(page, 'Draw').tap()
  await page.getByRole('button', { name: /Letters$/ }).tap()
  await expect(fonts.getByRole('button', { name: 'Cursive' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
})

test('traces over a photo', async ({ page, app }) => {
  await openApp(page, app.url)
  await startDesign(page, 'Traced')
  const picture = await page.screenshot({ type: 'jpeg' })
  await page.locator('input[type="file"]').setInputFiles({
    name: 'sketch.jpg',
    mimeType: 'image/jpeg',
    buffer: picture,
  })
  await expect(canvasOf(page).locator('image')).toHaveAttribute('href', /^blob:/)
  await expect(page.getByLabel('Photo width')).toBeVisible()
})

test('traces over an iPhone photo', async ({ page, app }) => {
  await openApp(page, app.url)
  await startDesign(page, 'Traced')
  await page.locator('input[type="file"]').setInputFiles('tests/e2e/fixtures/stripes.heic')
  await expect(canvasOf(page).locator('image')).toHaveAttribute('href', /^blob:/)
})

test('places a design on a block and a quilt', async ({ page, app }) => {
  await openApp(page, app.url)
  await startDesign(page, 'Name')
  await addLetters(page, 'Ro')
  await expect(page.getByText('Saved', { exact: true })).toBeVisible()

  await page.getByRole('link', { name: 'Blocks' }).tap()
  await button(page, 'Starter blocks').tap()
  await page.getByRole('dialog').getByRole('button', { name: /Sawtooth Star/ }).tap()
  await button(page, 'Appliqué').tap()
  await page.getByRole('group', { name: 'Designs to add' }).getByRole('button').tap()
  await expect(page.getByRole('region', { name: 'Selected appliqué' })).toBeVisible()
  await expect(page.getByLabel('Design width')).toHaveValue('9.6"')
  await button(page, 'Instructions').tap()
  await expect(page.getByRole('heading', { name: /Add the appliqué/ })).toBeVisible()

  await page.getByRole('link', { name: 'Quilts' }).tap()
  await button(page, 'New quilt').tap()
  await page.getByRole('button', { name: /^Baby/ }).tap()
  await button(page, 'Start planning').tap()
  await button(page, 'Appliqué').tap()
  await page.getByRole('group', { name: 'Designs to add' }).getByRole('button').tap()
  await expect(page.getByLabel('Design width')).toHaveValue('10"')
  await button(page, 'Remove').tap()
  await expect(page.getByRole('region', { name: 'Selected appliqué' })).toBeHidden()
  await button(page, 'Undo').tap()

  await page.getByRole('link', { name: 'Appliqué' }).tap()
  await button(page, 'Delete Name').tap()
  await expect(page.getByRole('dialog')).toContainText('Sawtooth Star')
})

test('prints templates and remembers the choices', async ({ page, app }) => {
  await openApp(page, app.url)
  await startDesign(page, 'Name')
  await addLetters(page, 'Ro')
  await button(page, 'Print').tap()
  await page.getByRole('button', { name: /back of the fabric/ }).tap()
  await expect(page.getByRole('heading', { name: 'Templates: Mirrored' })).toBeVisible()

  await page.getByLabel('Design width').fill('30')
  await page.getByLabel('Design width').press('Enter')
  await expect(page.getByText('Row 1, page 2 of 2').first()).toBeVisible()
  await expect(button(page, 'Share templates')).toBeEnabled()
  const downloading = page.waitForEvent('download')
  await button(page, 'Share templates').tap()
  const download = await downloading
  expect(download.suggestedFilename()).toMatch(/^Name[ _]templates\.pdf$/)
  const pdf = await PDFDocument.load(await readFile(await download.path()))
  expect(pdf.getPageCount()).toBe(await page.getByRole('img', { name: /^Template page/ }).count())

  const measured = page.getByLabel('The 6 inch line measures')
  await measured.fill('5')
  await measured.press('Enter')
  await expect(page.getByText('That is too far off.')).toBeVisible()
  await measured.fill('5 7/8')
  await measured.press('Enter')
  await expect(page.getByText('Prints are drawn at 102.1%')).toBeVisible()
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Templates: Mirrored' })).toBeVisible()
  await expect(page.getByText('Prints are drawn at 102.1%')).toBeVisible()
})
