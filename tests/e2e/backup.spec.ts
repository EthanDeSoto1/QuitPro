import { readFile } from 'node:fs/promises'
import { expect, openApp, test } from './appTest'

test('a backup restores onto a second device', async ({ page, app, browser }) => {
  await page.addInitScript(() => Object.assign(navigator, { canShare: () => false }))
  await openApp(page, app.url)
  await page.getByRole('button', { name: 'Starter blocks' }).tap()
  await page.getByRole('button', { name: /Card Trick/ }).tap()
  await page.getByRole('link', { name: 'Settings' }).tap()
  await expect(page.getByText('No backup yet')).toBeVisible()
  const downloading = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Back up now' }).tap()
  const file = await (await downloading).path()
  await expect(page.getByText(/Last backup:/)).toBeVisible()

  const second = await browser.newContext({ viewport: { width: 1280, height: 800 } })
  const otherPage = await second.newPage()
  await otherPage.goto(`${app.url}/settings`)
  const input = otherPage.getByLabel('Backup file')

  await input.setInputFiles({
    name: 'notes.zip',
    mimeType: 'application/zip',
    buffer: Buffer.from('hello'),
  })
  await expect(otherPage.getByText('This is not a QuiltPro backup')).toBeVisible()
  await otherPage.getByRole('button', { name: 'Close' }).click()

  await input.setInputFiles({
    name: 'backup.zip',
    mimeType: 'application/zip',
    buffer: await readFile(file),
  })
  await expect(otherPage.getByRole('row', { name: 'Blocks 1 1 0' })).toBeVisible()
  await otherPage.getByRole('button', { name: 'Merge' }).click()
  await expect(otherPage.getByText('Backup restored')).toBeVisible()
  await otherPage.getByRole('link', { name: 'Blocks' }).click()
  await expect(otherPage.getByRole('link', { name: /Card Trick/ })).toBeVisible()

  await otherPage.getByRole('button', { name: 'Copy Card Trick' }).click()
  await expect(otherPage.getByRole('link', { name: /Card Trick/ })).toHaveCount(2)
  await otherPage.getByRole('link', { name: 'Settings' }).click()
  await input.setInputFiles(file)
  await otherPage.getByRole('button', { name: 'Replace everything' }).click()
  await expect(otherPage.getByText('2 blocks, 0 appliqué designs, 0 quilts, 0 fabrics')).toBeVisible()
  await otherPage.getByRole('button', { name: 'Remove and replace' }).click()
  await otherPage.getByRole('link', { name: 'Blocks' }).click()
  await expect(otherPage.getByRole('link', { name: /Card Trick/ })).toHaveCount(1)
  await second.close()
})
