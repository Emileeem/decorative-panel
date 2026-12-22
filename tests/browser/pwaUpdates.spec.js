import { test, expect } from '@playwright/test'
import { createUpdateServer } from '../helpers/updateServer.js'

let server
const version = (page) => page.locator('meta[name="application-version"]')
const banner = (page) => page.getByText('Uma nova versão do Painelê está disponível', { exact: true })
async function openInstalled(page) {
  await page.goto(server.url)
  await page.evaluate(async () => { await navigator.serviceWorker.ready })
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null)
  await expect(version(page)).toHaveAttribute('content', 'pwa-test-v1')
}
async function foreground(page) {
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
}
async function edit(page) {
  await page.getByRole('button', { name: /Experimentar/ }).click()
  await expect(page.getByText('arte-de-exemplo.svg', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Girar 90°', exact: true }).click()
}
async function installCandidate(page) {
  return page.evaluate(async () => {
    const registration = await navigator.serviceWorker.getRegistration()
    let worker = registration.installing
    const found = () => { worker = registration.installing }
    registration.addEventListener('updatefound', found)
    try {
      await registration.update()
      worker ||= registration.installing
      if (!worker) return 'unchanged'
      const finished = ['redundant', 'installed', 'activated']
      if (!finished.includes(worker.state)) await new Promise((resolve) => worker.addEventListener('statechange', () => { if (finished.includes(worker.state)) resolve() }))
      return worker.state
    } finally { registration.removeEventListener('updatefound', found) }
  })
}

test.beforeAll(async () => { test.setTimeout(180_000); server = await createUpdateServer() })
test.afterAll(async () => { await server?.close() })
test.beforeEach(() => { Object.assign(server.state, { version: 'v1', broken: false, failedRequests: 0, staleHtml: false }) })

test('PWA atualiza automaticamente em subpasta, sem loop, e continua offline', async ({ page, context }) => {
  await openInstalled(page)
  const oldEntry = await page.locator('script[type="module"]').getAttribute('src')
  let loads = 0
  page.on('load', () => { loads++ })
  server.state.version = 'v2'
  await foreground(page)
  await expect(version(page)).toHaveAttribute('content', 'pwa-test-v2', { timeout: 25_000 })
  await expect(page.getByRole('heading', { name: /Grandes ideias/ })).toBeVisible()
  await foreground(page); await page.evaluate(() => window.dispatchEvent(new Event('focus')))
  await page.waitForTimeout(700) // Observe a complete extra check without a second navigation.
  expect(loads).toBe(1)
  const cachedUrls = await page.evaluate(async () => {
    const registration = await navigator.serviceWorker.getRegistration()
    const urls = []
    for (const name of await caches.keys()) if (name.includes(registration.scope)) {
      urls.push(...(await (await caches.open(name)).keys()).map((entry) => entry.url))
    }
    return urls
  })
  expect(cachedUrls.some((url) => new URL(url).pathname === oldEntry)).toBe(false)
  expect(cachedUrls.filter((url) => new URL(url).pathname.endsWith('/index.html'))).toHaveLength(1)
  await context.setOffline(true)
  await page.reload()
  await expect(version(page)).toHaveAttribute('content', 'pwa-test-v2')
  await page.getByRole('button', { name: /Experimentar/ }).click()
  await expect(page.getByText('arte-de-exemplo.svg', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Gerar e baixar PDF' }).click()
  const downloading = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Baixar PDF', exact: true }).click()
  expect((await downloading).suggestedFilename()).toMatch(/\.pdf$/)
})

test('edição adia a atualização e exige confirmação antes de descartar o painel', async ({ page }, testInfo) => {
  await openInstalled(page); await edit(page)
  server.state.version = 'v2'; await foreground(page)
  await expect(banner(page)).toBeVisible({ timeout: 25_000 })
  await expect(version(page)).toHaveAttribute('content', 'pwa-test-v1')
  await page.getByRole('button', { name: 'Depois', exact: true }).click()
  await expect(banner(page)).toBeHidden()
  await expect(page.locator('.rotation-setting')).toContainText('90°')
  await foreground(page); await expect(banner(page)).toBeVisible()
  await page.getByRole('button', { name: 'Atualizar agora', exact: true }).click()
  await expect(page.getByRole('dialog')).toContainText('Existe trabalho não salvo')
  await page.getByRole('button', { name: 'Continuar editando', exact: true }).click()
  await expect(version(page)).toHaveAttribute('content', 'pwa-test-v1')
  await expect(page.getByText('arte-de-exemplo.svg', { exact: true })).toBeVisible()
  await page.screenshot({ path: testInfo.outputPath('atualizacao-com-edicao.png'), fullPage: true })
  await page.getByRole('button', { name: 'Atualizar agora', exact: true }).click()
  await page.getByRole('button', { name: 'Atualizar e recarregar', exact: true }).click()
  await expect(version(page)).toHaveAttribute('content', 'pwa-test-v2', { timeout: 25_000 })
  await expect(page.getByText('arte-de-exemplo.svg', { exact: true })).toHaveCount(0)
  await expect(banner(page)).toBeHidden()
})

test('uma janela sem edição não força atualização de outra janela com painel aberto', async ({ page, context }) => {
  await openInstalled(page); await edit(page)
  const idle = await context.newPage()
  await openInstalled(idle)
  server.state.version = 'v2'; await foreground(idle)
  await expect(banner(page)).toBeVisible({ timeout: 25_000 })
  await expect(idle.getByText(/Há outra janela do Painelê/)).toBeVisible()
  await expect(version(page)).toHaveAttribute('content', 'pwa-test-v1')
  await expect(version(idle)).toHaveAttribute('content', 'pwa-test-v1')
  await expect(page.getByText('arte-de-exemplo.svg', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Atualizar agora', exact: true }).click()
  await page.getByRole('button', { name: 'Atualizar e recarregar', exact: true }).click()
  await expect(version(page)).toHaveAttribute('content', 'pwa-test-v2', { timeout: 25_000 })
  await expect(version(idle)).toHaveAttribute('content', 'pwa-test-v2', { timeout: 25_000 })
})

test('reconexão encontra e aplica a nova versão', async ({ page, context }) => {
  await openInstalled(page)
  await context.setOffline(true)
  server.state.version = 'v2'; await foreground(page)
  await expect(version(page)).toHaveAttribute('content', 'pwa-test-v1')
  await expect(banner(page)).toBeHidden()
  await context.setOffline(false)
  await foreground(page)
  await expect(version(page)).toHaveAttribute('content', 'pwa-test-v2', { timeout: 25_000 })
})

test('publicação incompleta não ativa nem apaga o aplicativo offline em uso', async ({ page, context }) => {
  await openInstalled(page)
  server.state.version = 'v2'; server.state.broken = true
  const state = await installCandidate(page)
  expect(state).toBe('redundant')
  expect(server.state.failedRequests).toBeGreaterThan(0)
  await expect(version(page)).toHaveAttribute('content', 'pwa-test-v1')
  await expect(banner(page)).toBeHidden()
  await context.setOffline(true); await page.reload()
  await expect(version(page)).toHaveAttribute('content', 'pwa-test-v1')
  await expect(page.getByRole('heading', { name: /Grandes ideias/ })).toBeVisible()
})

test('recarregamento manual avisa antes de perder uma edição', async ({ page }) => {
  await openInstalled(page); await edit(page)
  const dialogPromise = page.waitForEvent('dialog')
  await page.evaluate(() => { setTimeout(() => window.location.reload(), 0) })
  const dialog = await dialogPromise
  expect(dialog.type()).toBe('beforeunload')
  await dialog.dismiss()
  await expect(page.getByText('arte-de-exemplo.svg', { exact: true })).toBeVisible()
  await expect(page.locator('.rotation-setting')).toContainText('90°')
})

test('HTML antigo da CDN é rejeitado e a próxima verificação recupera a atualização', async ({ page }) => {
  await openInstalled(page)
  server.state.version = 'v2'; server.state.staleHtml = true
  const state = await installCandidate(page)
  expect(state).toBe('redundant')
  await expect(version(page)).toHaveAttribute('content', 'pwa-test-v1')
  server.state.staleHtml = false
  await foreground(page)
  await expect(version(page)).toHaveAttribute('content', 'pwa-test-v2', { timeout: 25_000 })
})
