import { expect, openApp, test, waitUntilReadyOffline } from './appTest'

for (let run = 0; run < 110; run++) {
  test(`reopens offline ${run}`, async ({ page, app, context }) => {
    const log: string[] = []
    page.on('console', (message) => log.push(message.text()))
    await page.addInitScript(() => {
      const add = (text: string) => console.log(`${Date.now()} ${text}`)
      document.addEventListener('input', (event) => add(`input ${(event.target as HTMLInputElement).value}`), true)
      addEventListener('pagehide', () => add('pagehide'))
      let last = ''
      new MutationObserver(() => {
        const text = document.querySelector('header [role=status]')?.textContent ?? 'none'
        if (text !== last) add(`status ${text}`)
        last = text
      }).observe(document, { childList: true, characterData: true, subtree: true })
      const put = IDBObjectStore.prototype.put
      IDBObjectStore.prototype.put = function (...args: [unknown]) {
        if (this.name === 'quilts') {
          const name = (args[0] as { name: string }).name
          add(`put ${name}`)
          this.transaction.addEventListener('complete', () => add(`complete ${name}`))
          this.transaction.addEventListener('abort', () => add(`abort ${name}`))
        }
        return put.apply(this, args)
      }
    })
    await openApp(page, app.url)
    await waitUntilReadyOffline(page)
    await page.getByRole('link', { name: 'Quilts' }).tap()
    await page.getByRole('button', { name: 'New quilt', exact: true }).tap()
    await page.getByRole('button', { name: /^Baby/ }).tap()
    await page.getByRole('button', { name: 'Start planning', exact: true }).tap()
    await page.getByRole('textbox', { name: 'Quilt name' }).fill('For the baby')
    log.push(`${Date.now()} TEST filled`)
    await expect(page.getByText('Saved', { exact: true })).toBeVisible()
    log.push(`${Date.now()} TEST saw Saved`)
    const reopened = await context.newPage()
    log.push(`${Date.now()} TEST closing`)
    await page.close()
    log.push(`${Date.now()} TEST closed`)
    await app.server.stop()
    const refused = await reopened.goto(`${app.url}/quilts`).then(() => '', (error) => String(error).slice(0, 90))
    if (refused) {
      const again = await reopened.goto(`${app.url}/quilts`).then(() => 'worked', () => 'refused again')
      console.log('PROBE', run, refused, 'second try', again)
    }
    const card = reopened.getByRole('link', { name: /For the baby/ })
    const isFound = await card.waitFor({ timeout: 4000 }).then(() => true, () => false)
    if (!isFound ) console.log('PROBE', run, isFound, JSON.stringify(log.sort(), null, 1))
    expect(isFound).toBe(true)
  })
}
