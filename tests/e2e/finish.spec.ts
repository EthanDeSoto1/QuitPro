import { readFile } from 'node:fs/promises'
import type { Page } from '@playwright/test'
import { PDFDocument } from 'pdf-lib'
import { expect, openApp, test } from './appTest'

const button = (page: Page, name: string | RegExp) =>
  page.getByRole('button', { name, exact: true })

async function planBabyQuilt(page: Page) {
  await page.getByRole('link', { name: 'Blocks' }).tap()
  await button(page, 'Starter blocks').tap()
  await page.getByRole('dialog').getByRole('button', { name: /Sawtooth Star/ }).tap()
  await expect(page.getByRole('img', { name: /by \d grid/ })).toBeVisible()
  await page.getByRole('link', { name: 'Quilts' }).tap()
  await button(page, 'New quilt').tap()
  await page.getByRole('button', { name: /^Baby/ }).tap()
  await button(page, 'Start planning').tap()
}

async function fillQuilt(page: Page) {
  await page
    .getByRole('group', { name: 'Blocks to place' })
    .getByRole('button', { name: /Sawtooth Star/ })
    .tap()
  await button(page, 'Fill the whole quilt').tap()
  await page.getByRole('dialog').getByRole('button', { name: /^Use only/ }).tap()
}

test('plans and prints a complete baby quilt', async ({ page, app }) => {
  await openApp(page, app.url)
  await planBabyQuilt(page)
  await button(page, 'Instructions').tap()
  await expect(page.getByText('12 places are still empty')).toBeVisible()
  await expect(page.getByText(/show here once every place/)).toBeVisible()
  await button(page, 'Go back').tap()

  await fillQuilt(page)
  await button(page, 'Instructions').tap()
  await expect(page.getByRole('heading', { name: 'Put the quilt together' })).toBeVisible()
  await expect(page.getByRole('heading', { name: '2. Sew the blocks into 4 rows' })).toBeVisible()
  await page.getByText('Show the steps').tap()
  await expect(page.getByRole('heading', { name: /Make 48 flying geese/ })).toBeVisible()

  await expect(button(page, 'Share PDF')).toBeEnabled()
  const downloading = page.waitForEvent('download')
  await button(page, 'Share PDF').tap()
  const download = await downloading
  const pdf = await PDFDocument.load(await readFile(await download.path()))
  expect(pdf.getTitle()).toBe('New baby quilt guide')
  expect(pdf.getPageCount()).toBeGreaterThanOrEqual(5)
})

async function findLayoutProblems(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const problems: string[] = []
    const root = document.documentElement
    const main = document.querySelector('main')!
    if (root.scrollWidth > root.clientWidth) problems.push('page scrolls sideways')
    if (main.scrollWidth > main.clientWidth) problems.push('content scrolls sideways')
    for (const control of document.querySelectorAll('button, a, input, select')) {
      const box = control.getBoundingClientRect()
      if (box.width === 0) continue
      const name =
        control.getAttribute('aria-label') ||
        control.textContent?.trim() ||
        control.closest('label')?.textContent?.trim()
      if (!name) problems.push(`no name: ${control.outerHTML.slice(0, 80)}`)
      const target = control.closest('label') ?? control
      const { height } = target.getBoundingClientRect()
      const isTextLink = control.tagName === 'A' && getComputedStyle(control).display === 'inline'
      if (height < 43.5 && !isTextLink) problems.push(`only ${height} high: ${name}`)
      if (box.right > root.clientWidth + 1 && !control.closest('ul')) {
        problems.push(`off the screen: ${name}`)
      }
    }
    return problems
  })
}

const screens = [
  { name: 'small phone', width: 320, height: 568 },
  { name: 'phone on its side', width: 844, height: 390 },
  { name: 'computer', width: 1440, height: 900 },
]

for (const { name, width, height } of screens) {
  test(`every screen fits on a ${name}`, async ({ page, app }) => {
    await openApp(page, app.url)
    await planBabyQuilt(page)
    await fillQuilt(page)
    await expect(page.getByText('Saved', { exact: true })).toBeVisible()
    const quilt = page.url()
    await page.getByRole('link', { name: 'Appliqué' }).tap()
    await button(page, 'New design').tap()
    await expect(page.getByLabel('Design name')).toBeVisible()
    const design = page.url()
    await page.getByRole('link', { name: 'Blocks' }).tap()
    await page.getByRole('link', { name: /Sawtooth Star/ }).tap()
    await expect(page.getByLabel('Block name')).toBeVisible()
    const block = page.url()

    await page.setViewportSize({ width, height })
    const tabs = ['/blocks', '/applique', '/quilts', '/fabric', '/settings']
    const addresses = [
      ...tabs.map((path) => app.url + path),
      block,
      `${block}/guide`,
      `${block}/sew`,
      design,
      quilt,
      `${quilt}/guide`,
    ]
    for (const address of addresses) {
      await page.goto(address)
      await expect(page.getByRole('heading').or(page.getByRole('textbox')).first()).toBeVisible()
      await expect.poll(() => findLayoutProblems(page), { message: address }).toEqual([])
      const picture = page.getByRole('img', { name: /grid$|pieces?$|blocks across/ })
      if (address === block || address === design || address === quilt) {
        const box = (await picture.boundingBox())!
        expect(Math.min(box.width, box.height), address).toBeGreaterThan(130)
      }
    }
  })
}

test('says what to do when saved designs cannot be opened', async ({ page, app }) => {
  await page.addInitScript(() => {
    IDBFactory.prototype.open = () => {
      throw new DOMException('Blocked for this test', 'UnknownError')
    }
  })
  await page.goto(`${app.url}/blocks`)
  await expect(page.getByRole('heading', { name: 'Something went wrong' })).toBeVisible()
  await expect(button(page, 'Open the app again')).toBeVisible()
})
