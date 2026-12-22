import { test, expect } from '@playwright/test'
import { PDFDocument, rgb } from 'pdf-lib'
import { readFile } from 'node:fs/promises'

test('marcações de corte e colagem aparecem na prévia e no PDF baixado', async ({ page }, testInfo) => {
  const original = await PDFDocument.create()
  original.addPage([300, 400]).drawRectangle({ x: 0, y: 0, width: 300, height: 400, color: rgb(0.8, 0.7, 0.9) })
  await page.goto('./')
  await page.locator('input[type=file]').setInputFiles({ name: 'arte.pdf', mimeType: 'application/pdf', buffer: Buffer.from(await original.save()) })
  await expect(page.locator('.source-info')).toContainText('arte.pdf')
  await page.getByRole('tab', { name: 'Prévia de impressão' }).click()
  await page.getByRole('button', { name: 'Visualizar folha 1', exact: true }).click()
  await expect(page.locator('.single-sheet .assembly-label')).toHaveText(['Corte aqui', 'Corte aqui', 'Cole aqui', 'Cole aqui'])
  await page.screenshot({ path: testInfo.outputPath('marcacoes-folha.png'), fullPage: true })
  await page.getByRole('button', { name: 'Fechar prévia' }).click()
  await page.getByRole('button', { name: 'Visualizar folha 6', exact: true }).click()
  await expect(page.locator('.single-sheet .assembly-label')).toHaveText(['Corte aqui', 'Corte aqui', 'Corte aqui', 'Corte aqui'])
  await page.getByRole('button', { name: 'Fechar prévia' }).click()
  await page.getByRole('button', { name: 'Gerar e baixar PDF' }).click()
  const downloading = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Baixar PDF', exact: true }).click()
  const bytes = await readFile(await (await downloading).path())
  page.on('dialog', (dialog) => dialog.accept()) // Explicitly leave the unsaved session for the test harness.
  await page.goto('http://localhost:5173/tests/harness.html')
  await page.waitForFunction(() => window.harnessReady)
  const texts = await page.evaluate((bytes) => window.readPdfText(bytes), Array.from(bytes))
  expect(texts[0].filter((text) => text === 'Cole aqui')).toHaveLength(2)
  expect(texts[0].filter((text) => text === 'Corte aqui')).toHaveLength(2)
  expect(texts[5].filter((text) => text === 'Cole aqui')).toHaveLength(0)
  expect(texts[5].filter((text) => text === 'Corte aqui')).toHaveLength(4)
})
