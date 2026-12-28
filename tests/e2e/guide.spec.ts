import { readFile } from 'node:fs/promises'
import type { Page } from '@playwright/test'
import { expect, openApp, test, waitUntilReadyOffline } from './appTest'

async function openStarterGuide(page: Page, url: string, name: RegExp) {
  await page.addInitScript(() => Object.assign(navigator, { canShare: () => false }))
  await openApp(page, url)
  await page.getByRole('button', { name: 'Starter blocks' }).tap()
  await page.getByRole('button', { name }).tap()
  await page.getByRole('button', { name: 'Instructions' }).tap()
}

test('shows cuts and steps, changes the quantity and makes a PDF offline', async ({
  page,
  app,
}) => {
  await openStarterGuide(page, app.url, /Sawtooth Star/)
  await waitUntilReadyOffline(page)
  await app.server.stop()

  await expect(page.getByText('10 pieces in all')).toBeVisible()
  await expect(page.getByText('Make 4 flying geese, four at a time')).toBeVisible()
  await page.getByLabel('Or type a number').fill('30')
  await page.getByLabel('Or type a number').press('Enter')
  await expect(page.getByText('300 pieces in all')).toBeVisible()
  await expect(page.getByText('Make 120 flying geese, four at a time')).toBeVisible()

  const downloading = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Share PDF' }).tap()
  const download = await downloading
  expect(download.suggestedFilename()).toMatch(/^Sawtooth[ _]Star[ _]guide\.pdf$/)
  expect((await readFile(await download.path())).subarray(0, 5).toString()).toBe('%PDF-')
})

test('ticked steps are still ticked after the app is reopened', async ({ page, app }) => {
  await openStarterGuide(page, app.url, /Nine Patch/)
  await page.getByRole('button', { name: 'Start sewing' }).tap()
  await expect(page.getByText('0 of 6 done')).toBeVisible()
  await page.getByRole('checkbox').first().tap()
  await page.getByRole('checkbox').last().tap()
  await expect(page.getByText('2 of 6 done')).toBeVisible()
  await page.reload()
  await expect(page.getByText('2 of 6 done')).toBeVisible()
  await page.getByRole('button', { name: 'Start over' }).tap()
  await expect(page.getByText('0 of 6 done')).toBeVisible()
})

test('ticking everything brings up congratulations and what to do next', async ({ page, app }) => {
  await openStarterGuide(page, app.url, /Nine Patch/)
  await page.getByRole('button', { name: 'Start sewing' }).tap()
  const boxes = page.getByRole('checkbox')
  await expect(boxes).toHaveCount(6)
  for (let index = 0; index < 6; index++) {
    await expect(page.getByRole('dialog')).toBeHidden()
    await boxes.nth(index).tap()
  }
  const dialog = page.getByRole('dialog', { name: 'Congratulations!' })
  await expect(dialog).toContainText('Your Nine Patch block is finished.')
  await dialog.getByRole('button', { name: 'Close' }).tap()
  await expect(page.getByText('6 of 6 done')).toBeVisible()

  await page.reload()
  const finished = page.getByRole('region', { name: 'Finished' })
  await expect(finished).toBeVisible()
  await expect(dialog).toBeHidden()
  await finished.getByRole('button', { name: 'Sew it again' }).tap()
  await expect(page.getByText('0 of 6 done')).toBeVisible()
  await expect(finished).toBeHidden()

  for (let index = 0; index < 6; index++) await boxes.nth(index).tap()
  await dialog.getByRole('button', { name: 'Back to my blocks' }).tap()
  await expect(page.getByRole('link', { name: /Nine Patch/ })).toBeVisible()
})

test('an unfinished block says what is missing', async ({ page, app }) => {
  await openApp(page, app.url)
  await page.getByRole('button', { name: 'New block' }).tap()
  await page.getByRole('button', { name: 'Start designing' }).tap()
  await page.getByRole('button', { name: 'Instructions' }).tap()
  await expect(page.getByText('16 cells are still empty')).toBeVisible()
})
