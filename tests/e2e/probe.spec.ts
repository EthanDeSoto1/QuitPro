import { expect, openApp, test, waitUntilReadyOffline } from './appTest'

for (let run = 0; run < 160; run++) {
  test(`reopens offline ${run}`, async ({ page, app, context }) => {
    await openApp(page, app.url)
    await waitUntilReadyOffline(page)
    await page.getByRole('link', { name: 'Quilts' }).tap()
    await page.getByRole('button', { name: 'New quilt', exact: true }).tap()
    await page.getByRole('button', { name: /^Baby/ }).tap()
    await page.getByRole('button', { name: 'Start planning', exact: true }).tap()
    await expect(page.getByRole('textbox', { name: 'Quilt name' })).toBeVisible()
    await page.evaluate(() => {
      const log: string[] = []
      ;(window as any).log = log
      const start = performance.now()
      const add = (text: string) => log.push(`${Math.round(performance.now() - start)} ${text}`)
      const status = document.querySelector('header [role=status]')!
      new MutationObserver(() => add(`status ${status.textContent}`)).observe(status, {
        childList: true, characterData: true, subtree: true,
      })
      document.addEventListener('input', (e) => add(`input ${(e.target as HTMLInputElement).value}`), true)
      ;(window as any).add = add
    })
    await page.getByRole('textbox', { name: 'Quilt name' }).fill('For the baby')
    await expect(page.getByText('Saved', { exact: true })).toBeVisible()
    const before = await page.evaluate(async () => {
      ;(window as any).add('checked')
      const log = [...(window as any).log]
      const value = document.querySelector<HTMLInputElement>('header input')!.value
      const status = document.querySelector('header [role=status]')!.textContent
      const names = await new Promise((done) => {
        const request = indexedDB.open('quiltpro')
        request.onsuccess = () => {
          const all = request.result.transaction('quilts').objectStore('quilts').getAll()
          all.onsuccess = () => { done(all.result.map((q) => q.name)); request.result.close() }
        }
      })
      return { log, value, status, names }
    })
    const reopened = await context.newPage()
    const events: string[] = []
    reopened.on('console', (message) => events.push(`console ${message.text()}`))
    reopened.on('pageerror', (error) => events.push(`error ${error.message}`))
    reopened.on('requestfailed', (r) => events.push(`failed ${r.url()} ${r.failure()?.errorText}`))
    reopened.on('response', (r) => events.push(`${r.status()} sw=${r.fromServiceWorker()} ${r.url()}`))
    await page.close()
    await app.server.stop()
    await reopened.goto(`${app.url}/quilts`)
    const card = reopened.getByRole('link', { name: /For the baby/ })
    const isFound = await card.waitFor({ timeout: 5000 }).then(() => true, () => false)
    if (isFound) return
    const state = await reopened.evaluate(async () => {
      const waitFor = <T,>(work: Promise<T>) =>
        Promise.race([work, new Promise<string>((done) => setTimeout(() => done('hangs'), 3000))])
      const opened = new Promise<string>((done) => {
        const request = indexedDB.open('quiltpro')
        request.onsuccess = () => {
          const all = request.result.transaction('quilts').objectStore('quilts').getAll()
          all.onsuccess = () => done(JSON.stringify(all.result.map((quilt) => quilt.name)))
          all.onerror = () => done(`read error ${all.error}`)
        }
        request.onerror = () => done(`open error ${request.error}`)
        request.onblocked = () => done('blocked')
      })
      return {
        text: document.body.innerText,
        root: document.getElementById('root')?.innerHTML.length,
        ready: document.readyState,
        controlled: navigator.serviceWorker.controller?.state,
        styles: document.styleSheets.length,
        databases: JSON.stringify(await waitFor(indexedDB.databases())),
        quilts: await waitFor(opened),
      }
    })
    await reopened.waitForTimeout(3000)
    const isLate = await card.isVisible()
    console.log('PROBE', run, JSON.stringify({ before, state, isLate }, null, 1))
    expect(isFound).toBe(true)
  })
}
