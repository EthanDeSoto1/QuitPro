import { expect, test as base, type Page } from '@playwright/test'
import { AppServer } from './appServer'

const test = base.extend<{ app: { server: AppServer; url: string } }>({
  app: async ({}, use) => {
    const server = new AppServer()
    const url = await server.start()
    await use({ server, url })
    await server.stop()
  },
})

const tabs = [
  { name: 'Blocks', path: '/blocks' },
  { name: 'Appliqué', path: '/applique' },
  { name: 'Quilts', path: '/quilts' },
  { name: 'Fabric', path: '/fabric' },
  { name: 'Settings', path: '/settings' },
]

async function waitUntilReadyOffline(page: Page) {
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null)
}

test('opens on Blocks and reaches all five tabs', async ({ page, app }) => {
  await page.goto(app.url)
  await expect(page).toHaveURL(/\/blocks$/)
  for (const tab of tabs) {
    await page.getByRole('link', { name: tab.name }).click()
    await expect(page.getByRole('heading', { level: 1, name: tab.name })).toBeVisible()
    await expect(page).toHaveURL(new RegExp(`${tab.path}$`))
  }
})

test('tabs are at least 44 pixels and the page never scrolls sideways', async ({ page, app }) => {
  await page.goto(app.url)
  for (const tab of tabs) {
    const box = await page.getByRole('link', { name: tab.name }).boundingBox()
    expect(box!.width).toBeGreaterThanOrEqual(44)
    expect(box!.height).toBeGreaterThanOrEqual(44)
  }
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  )
  expect(overflow).toBe(0)
})

test('opens every tab with the server switched off', async ({ page, app }) => {
  await page.goto(app.url)
  await waitUntilReadyOffline(page)
  await app.server.stop()
  for (const tab of tabs) {
    await page.goto(app.url + tab.path)
    await expect(page.getByRole('heading', { level: 1, name: tab.name })).toBeVisible()
  }
  const fontsLoaded = await page.evaluate(async () => {
    const fonts = await Promise.all([
      document.fonts.load('400 16px "Nunito Sans"'),
      document.fonts.load('700 16px "Cormorant Garamond"'),
    ])
    return fonts.every((faces) => faces.length > 0)
  })
  expect(fontsLoaded).toBe(true)
})

test('offers a new version and reloads only when asked', async ({ page, app }) => {
  await page.goto(app.url)
  await waitUntilReadyOffline(page)
  await page.evaluate(() => Object.assign(window, { isOriginalPage: true }))
  const isOriginalPage = () => page.evaluate(() => 'isOriginalPage' in window)

  app.server.deployNewVersion()
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
  await expect(page.getByText('Update available')).toBeVisible()
  expect(await isOriginalPage()).toBe(true)

  await page.getByRole('button', { name: 'Update now' }).click()
  await expect.poll(() => isOriginalPage().catch(() => true)).toBe(false)
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await expect(page.getByText('Update available')).toBeHidden()
})

test('shows an install guide in an Apple browser tab that can be closed', async ({ page, app }) => {
  await page.goto(app.url)
  const guide = page.getByRole('region', { name: 'Install the app' })
  await expect(guide).toBeVisible()
  await guide.getByRole('button', { name: 'Not now' }).click()
  await expect(guide).toBeHidden()
})
