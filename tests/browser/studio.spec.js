import { test, expect } from '@playwright/test'
import { PDFDocument, rgb } from 'pdf-lib'
import { readFile } from 'node:fs/promises'

test('fluxo desktop: SVG, ferramentas, prévia individual e download real', async ({ page }, testInfo) => {
  const errors = []; page.on('pageerror', (error) => errors.push(error.message))
  await page.goto('./')
  await expect(page.getByRole('heading', { name: /Grandes ideias/ })).toBeVisible()
  await page.getByRole('button', { name: /Experimentar/ }).click()
  await expect(page.getByText('arte-de-exemplo.svg', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Girar 90°', exact: true }).click()
  await expect(page.locator('.rotation-setting')).toContainText('90°')
  await page.getByRole('button', { name: 'Espelhar na horizontal', exact: true }).click()
  await page.getByRole('button', { name: 'Imagem inteira', exact: true }).click()
  await page.getByRole('button', { name: 'Restaurar enquadramento', exact: true }).click()
  await page.screenshot({ path: testInfo.outputPath('desktop-editor.png'), fullPage: true })
  await page.getByRole('tab', { name: 'Prévia de impressão' }).click()
  await page.getByRole('button', { name: 'Visualizar folha 2', exact: true }).click()
  await expect(page.getByRole('dialog')).toContainText('Folha 2 de 6')
  await page.getByRole('button', { name: 'Próxima', exact: true }).click()
  await expect(page.getByRole('dialog')).toContainText('Folha 3 de 6')
  await page.getByRole('button', { name: 'Fechar prévia' }).click()
  await page.getByRole('button', { name: 'Gerar e baixar PDF' }).click()
  const downloading = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Baixar PDF', exact: true }).click()
  const download = await downloading
  const bytes = await readFile(await download.path())
  const document = await PDFDocument.load(bytes)
  expect(document.getPageCount()).toBe(6)
  expect(document.getPage(0).getWidth()).toBeCloseTo(210 * 72 / 25.4, 6)
  await expect(page.getByText(/PDF pronto!/)).toBeVisible()
  expect(errors).toEqual([])
})

test('celular: sem overflow, entrada decimal, formatos e rotação', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('./')
  await page.getByRole('button', { name: /Experimentar/ }).click()
  await expect(page.getByText('arte-de-exemplo.svg', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Romano', exact: true }).click()
  const width = page.getByRole('textbox', { name: 'Largura', exact: true })
  await width.fill('60,5'); await width.blur()
  await page.getByRole('textbox', { name: 'Altura', exact: true }).fill('100')
  await page.getByRole('textbox', { name: 'Altura', exact: true }).blur()
  // Mobile display order follows the workflow, even though the desktop uses a sidebar.
  const editorBox = await page.locator('.workspace-card').boundingBox()
  const printBox = await page.locator('.print-settings').boundingBox()
  expect(editorBox.y).toBeLessThan(printBox.y)
  await expect(page.locator('.print-summary')).toContainText('60,5')
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await page.getByRole('button', { name: 'Girar 90°', exact: true }).click()
  await page.locator('.workspace-card').scrollIntoViewIfNeeded()
  await page.screenshot({ path: testInfo.outputPath('mobile-editor.png'), fullPage: true })
  for (const size of [320, 768, 1024]) {
    await page.setViewportSize({ width: size, height: 900 })
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  }
})

test('PDF multipágina: seleção e exportação vetorial', async ({ page }) => {
  const original = await PDFDocument.create()
  for (const color of [rgb(1, 0, 0), rgb(0, 0, 1)]) { const p = original.addPage([300, 400]); p.drawRectangle({ x: 0, y: 0, width: 300, height: 400, color }) }
  await page.goto('./')
  await page.locator('input[type=file]').setInputFiles({ name: 'duas-paginas.pdf', mimeType: 'application/pdf', buffer: Buffer.from(await original.save()) })
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.getByRole('spinbutton', { name: 'Página para usar' }).fill('2')
  await page.getByRole('button', { name: 'Usar esta página' }).click()
  await expect(page.locator('.source-info')).toContainText('página 2')
  await page.getByRole('button', { name: 'Gerar e baixar PDF' }).click()
  const downloading = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Baixar PDF', exact: true }).click()
  const bytes = await readFile(await (await downloading).path())
  expect((await PDFDocument.load(bytes)).getPageCount()).toBe(6)
  expect(bytes.toString('latin1')).not.toContain('/Subtype /Image')
})

test('PWA: cache completo, recarregamento e exportação offline', async ({ page, context }) => {
  await page.goto('./')
  await page.evaluate(async () => { await navigator.serviceWorker.ready })
  await page.reload()
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null)
  await context.setOffline(true)
  await page.reload()
  await expect(page.getByRole('heading', { name: /Grandes ideias/ })).toBeVisible()
  await page.getByRole('button', { name: /Experimentar/ }).click()
  await expect(page.getByText('arte-de-exemplo.svg', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Gerar e baixar PDF' }).click()
  const downloading = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Baixar PDF', exact: true }).click()
  expect((await downloading).suggestedFilename()).toMatch(/\.pdf$/)
  const offlinePdf = await PDFDocument.create()
  offlinePdf.addPage([300, 400]).drawText('PDF local offline', { x: 30, y: 200, size: 20 })
  await page.locator('input[type=file]').setInputFiles({ name: 'offline.pdf', mimeType: 'application/pdf', buffer: Buffer.from(await offlinePdf.save()) })
  await expect(page.locator('.source-info')).toContainText('offline.pdf')
  await context.setOffline(false)
})

test('pixels do PDF correspondem à fonte enquadrada, incluindo EXIF e curvas', async ({ page }) => {
  await page.goto('http://localhost:5173/tests/harness.html')
  await page.waitForFunction(() => window.harnessReady)
  for (const options of [
    {}, { shape: 'circle', transform: { rotation: 37, flipX: true, zoom: 1.3 } },
    { shape: 'roman', transform: { rotation: 90, flipY: true, x: .4, y: .6 } },
    ...[2,3,4,5,6,7,8].map((exif) => ({ jpeg: true, exif })),
  ]) {
    const result = await page.evaluate((options) => window.testPdfPixels(options), options)
    expect(result.errors / result.samples, JSON.stringify({ options, result })).toBeLessThan(0.015)
    if (options.exif) expect(result.exif).toBe(options.exif)
  }
})

test('toque: arrastar e ampliar com dois dedos no celular', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
  const page = await context.newPage()
  try {
    await page.goto('http://localhost:5173')
    await page.getByRole('button', { name: /Experimentar/ }).click()
    await expect(page.getByText('arte-de-exemplo.svg', { exact: true })).toBeVisible()
    await page.locator('.canvas-container').scrollIntoViewIfNeeded()
    const box = await page.locator('.canvas-container').boundingBox()
    const x = box.x + box.width / 2, y = box.y + box.height / 2
    const cdp = await context.newCDPSession(page)
    const touch = (id, px, py) => ({ id, x: px, y: py })
    const beforeDrag = await page.locator('.canvas-container canvas').first().evaluate((canvas) => canvas.toDataURL())
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [touch(1, x, y)] })
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [touch(1, x + 15, y + 10)] })
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [touch(1, x + 25, y + 20)] })
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await expect.poll(() => page.locator('.canvas-container canvas').first().evaluate((canvas) => canvas.toDataURL())).not.toBe(beforeDrag)
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [touch(1, x - 30, y), touch(2, x + 30, y)] })
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [touch(1, x - 40, y), touch(2, x + 40, y)] })
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [touch(1, x - 60, y), touch(2, x + 60, y)] })
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await expect.poll(async () => Number((await page.locator('.zoom-tools > span:last-child').textContent()).replace('%', ''))).toBeGreaterThan(110)
  } finally { await context.close() }
})

test('WEBP, baixa resolução e dimensões de papel personalizado', async ({ page }) => {
  await page.goto('./')
  const bytes = await page.evaluate(async () => {
    const canvas = document.createElement('canvas'); canvas.width = 100; canvas.height = 150
    const ctx = canvas.getContext('2d'); ctx.fillStyle = '#bba1df'; ctx.fillRect(0, 0, 100, 150)
    return Array.from(new Uint8Array(await (await new Promise((r) => canvas.toBlob(r, 'image/webp'))).arrayBuffer()))
  })
  await page.locator('input[type=file]').setInputFiles({ name: 'imagem.webp', mimeType: 'image/webp', buffer: Buffer.from(bytes) })
  await expect(page.locator('.quality-bar')).toContainText('Resolução baixa')
  await page.getByRole('combobox', { name: 'Papel', exact: true }).click()
  await page.getByRole('option', { name: 'Personalizado' }).click()
  await page.getByRole('textbox', { name: 'Largura do papel' }).fill('220')
  await page.getByRole('textbox', { name: 'Altura do papel' }).fill('330')
  await page.getByRole('textbox', { name: 'Altura do papel' }).blur()
  await page.getByRole('button', { name: 'Opções de acabamento' }).click()
  await page.getByLabel('Incluir guia de montagem').check()
  await page.getByRole('button', { name: 'Gerar e baixar PDF' }).click()
  await expect(page.getByRole('dialog')).toContainText('A resolução atual é')
  const downloading = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Baixar PDF', exact: true }).click()
  const result = await PDFDocument.load(await readFile(await (await downloading).path()))
  expect(result.getPageCount()).toBe(7)
  for (const p of result.getPages()) { expect(p.getWidth()).toBeCloseTo(220 * 72 / 25.4); expect(p.getHeight()).toBeCloseTo(330 * 72 / 25.4) }
})
