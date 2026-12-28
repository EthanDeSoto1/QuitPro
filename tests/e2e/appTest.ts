import { expect, type Page, test as base } from '@playwright/test'
import { AppServer } from './appServer'

export const test = base.extend<{ app: { server: AppServer; url: string } }>({
  app: async ({}, use) => {
    const server = new AppServer()
    const url = await server.start()
    await use({ server, url })
    await server.stop()
  },
})

export async function waitUntilReadyOffline(page: Page) {
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null)
}

export async function waitUntilSaved(page: Page) {
  const nextFrame = () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))
  await page.evaluate(nextFrame)
  await expect(page.getByText('Saved', { exact: true })).toBeVisible()
}

export async function openApp(page: Page, url: string) {
  await page.goto(url)
  const notNow = page.getByRole('button', { name: 'Not now' })
  if (await notNow.isVisible()) await notNow.click()
}

export { expect }
