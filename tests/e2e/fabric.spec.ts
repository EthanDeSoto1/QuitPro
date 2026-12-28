import type { Page } from '@playwright/test'
import { expect, openApp, test, waitUntilReadyOffline } from './appTest'

const button = (page: Page, name: string | RegExp) =>
  page.getByRole('button', { name, exact: true })

const PIXELS_PER_INCH = 100

async function stripedPhoto(page: Page): Promise<Buffer> {
  const bytes = await page.evaluate(async (inch) => {
    const canvas = document.createElement('canvas')
    canvas.width = 12 * inch
    canvas.height = 9 * inch
    const context = canvas.getContext('2d')!
    for (let stripe = 0; stripe < 12; stripe++) {
      context.fillStyle = stripe % 2 === 0 ? '#202080' : '#F0E0C0'
      context.fillRect(stripe * inch, 0, inch, canvas.height)
    }
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', 0.9))
    return [...new Uint8Array(await blob!.arrayBuffer())]
  }, PIXELS_PER_INCH)
  return Buffer.from(bytes)
}

async function choosePhoto(page: Page) {
  await page.getByRole('link', { name: 'Fabric' }).tap()
  await page.getByLabel('Photo of the fabric').setInputFiles({
    name: 'stripes.jpg',
    mimeType: 'image/jpeg',
    buffer: await stripedPhoto(page),
  })
  await expect(page.getByRole('heading', { name: 'Measure the photo' })).toBeVisible()
}

async function startBabyQuilt(page: Page) {
  await page.getByRole('link', { name: 'Quilts' }).tap()
  await button(page, 'New quilt').tap()
  await page.getByRole('button', { name: /^Baby/ }).tap()
  await button(page, 'Start planning').tap()
  await expect(page.getByText('12 empty places')).toBeVisible()
}

async function countStripes(page: Page) {
  return page.getByRole('img', { name: /blocks across/ }).evaluate((element) => {
    const canvas = element as HTMLCanvasElement
    const context = canvas.getContext('2d')!
    const row = context.getImageData(0, canvas.height / 2 + 9, canvas.width, 1).data
    let changes = 0
    let isDark: boolean | null = null
    for (let x = 0; x < canvas.width; x++) {
      const [red = 0, , , alpha = 0] = row.slice(x * 4, x * 4 + 4)
      const next = red < 90 ? true : red > 200 ? false : null
      if (alpha < 200 || next === null || next === isDark) continue
      if (isDark !== null) changes++
      isDark = next
    }
    return changes
  })
}

test('a measured photo shows its print at the right size in a quilt', async ({ page, app }) => {
  await openApp(page, app.url)
  await choosePhoto(page)
  await expect(button(page, 'Next')).toBeDisabled()
  await page.getByLabel('Distance between the markers').fill('6')
  await page.getByLabel('Distance between the markers').press('Enter')
  await button(page, 'Next').tap()
  await button(page, 'Use this part').tap()
  await expect(page.getByLabel('Real width of this part')).toHaveValue('7.2"')
  await page.getByLabel('Name', { exact: true }).fill('Stripes')
  await button(page, 'Yards owned: more').tap()
  await button(page, 'Save fabric').tap()
  await expect(page.getByRole('button', { name: /Stripes 1 yd owned/ })).toBeVisible()
  await expect(page.getByText('Size not set')).toBeHidden()

  await startBabyQuilt(page)
  await button(page, 'Plain fabric').tap()
  await page.getByRole('dialog').getByRole('button', { name: 'Stripes' }).tap()
  await button(page, 'Fill the whole quilt').tap()
  await page.getByRole('dialog').getByRole('button', { name: /^Use only/ }).tap()
  await expect.poll(() => countStripes(page)).toBeGreaterThan(28)
  expect(await countStripes(page)).toBeLessThan(44)
})

test('opens an iPhone photo with no network, the right way up', async ({ page, app }) => {
  await openApp(page, app.url)
  await waitUntilReadyOffline(page)
  await app.server.stop()
  await page.getByRole('link', { name: 'Fabric' }).tap()
  await page.getByLabel('Photo of the fabric').setInputFiles('tests/e2e/fixtures/stripes.heic')
  await expect(page.getByRole('heading', { name: 'Measure the photo' })).toBeVisible()
  const photo = page.getByRole('dialog').locator('svg image')
  await expect(photo).toHaveAttribute('width', '1200')
  await expect(photo).toHaveAttribute('height', '900')
  const colors = await photo.evaluate(async (element) => {
    const image = new Image()
    image.src = element.getAttribute('href')!
    await image.decode()
    const canvas = document.createElement('canvas')
    canvas.width = image.width
    canvas.height = image.height
    const context = canvas.getContext('2d')!
    context.drawImage(image, 0, 0)
    return [50, 150, 1150].map((x) => context.getImageData(x, 450, 1, 1).data[0]!)
  })
  expect(colors[0]).toBeLessThan(60)
  expect(colors[1]).toBeGreaterThan(220)
  expect(colors[2]).toBeGreaterThan(220)
})

test('says so when a file is not a picture', async ({ page, app }) => {
  await openApp(page, app.url)
  await page.getByRole('link', { name: 'Fabric' }).tap()
  await page.getByLabel('Photo of the fabric').setInputFiles({
    name: 'broken.heic',
    mimeType: 'image/heic',
    buffer: Buffer.from('\0\0\0\x18ftypheic\0\0\0\0not a picture'),
  })
  await expect(page.getByText('That picture could not be opened')).toBeVisible()
  await expect(button(page, 'Add a photo')).toBeEnabled()
})

test('a photo without a ruler works as a preview until its size is set', async ({ page, app }) => {
  await openApp(page, app.url)
  await choosePhoto(page)
  await button(page, 'There is no ruler').tap()

  const stage = page.getByRole('img', { name: 'Photo with the part to keep' })
  const box = (await stage.boundingBox())!
  await page.mouse.move(box.x + box.width * 0.8, box.y + box.height * 0.8)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width * 0.6, box.y + box.height * 0.6, { steps: 4 })
  await page.mouse.up()
  await button(page, 'Use this part').tap()
  await page.getByLabel('Name', { exact: true }).fill('Stripes')
  await button(page, 'Save fabric').tap()
  await expect(page.getByText('Size not set')).toBeVisible()

  await page.getByRole('button', { name: /^Stripes/ }).tap()
  await page.getByLabel('Real width of this part').fill('4 3/4')
  await page.getByLabel('Real width of this part').press('Enter')
  await expect(page.getByText('How it looks on a 12" square')).toBeVisible()
  await button(page, 'Save fabric').tap()
  await expect(page.getByText('Size not set')).toBeHidden()
})

test('shows what to buy and takes used fabric off the stash', async ({ page, app }) => {
  await openApp(page, app.url)
  await page.getByRole('link', { name: 'Fabric' }).tap()
  await button(page, 'Add a solid color').tap()
  await page.getByLabel('Name', { exact: true }).fill('Barn red')
  await button(page, 'Yards owned: more').tap()
  await button(page, 'Save fabric').tap()

  await page.getByRole('link', { name: 'Blocks' }).tap()
  await button(page, 'Starter blocks').tap()
  await page.getByRole('dialog').getByRole('button', { name: /Sawtooth Star/ }).tap()
  await startBabyQuilt(page)
  await page
    .getByRole('group', { name: 'Blocks to place' })
    .getByRole('button', { name: /Sawtooth Star/ })
    .tap()
  await button(page, 'Fill the whole quilt').tap()
  await page.getByRole('dialog').getByRole('button', { name: /^Use only/ }).tap()
  await button(page, 'Fabrics').tap()
  await page.getByRole('button', { name: /^Star.*Swap/ }).tap()
  await page.getByRole('dialog').getByRole('button', { name: 'Barn red' }).tap()

  await button(page, 'See how much fabric to buy').tap()
  await expect(page.getByRole('row', { name: /Barn red 1 yd 1 yd Nothing/ })).toBeVisible()
  await expect(page.getByRole('row', { name: /Background.* 1\s*¼ yd 0 yd 1\s*¼ yd/ })).toBeVisible()
  await expect(page.getByRole('row', { name: /Backing.* 2\s*½ yd/ })).toBeVisible()
  await expect(page.getByText(/^44" × 56"/)).toBeVisible()

  await button(page, 'Go back').tap()
  await button(page, 'Options').tap()
  await page.getByLabel('Where is this quilt now?').selectOption('cutting')
  await expect(page.getByRole('dialog')).toContainText('Barn red')
  await button(page, 'Take it off').tap()
  const message = page.getByRole('status').filter({ hasText: 'Taken off the fabric you own' })
  await message.getByRole('button', { name: 'Undo' }).tap()
  await page.getByRole('link', { name: 'Fabric' }).tap()
  await expect(page.getByRole('button', { name: /Barn red 1 yd owned/ })).toBeVisible()
})
