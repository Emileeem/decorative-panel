import { test, expect } from '@playwright/test'

test('centralização padrão atualiza as duas prévias sem mudar o enquadramento', async ({ page }, testInfo) => {
  await page.goto('./')
  const toggle = page.getByLabel('Centralizar distribuição das folhas')
  await expect(toggle).toBeChecked()
  await page.getByRole('button', { name: /Experimentar/ }).click()
  await expect(page.getByText('arte-de-exemplo.svg', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Girar 90°', exact: true }).click()
  await page.getByRole('button', { name: 'Aumentar zoom', exact: true }).click()
  await page.getByRole('button', { name: 'Espelhar na vertical', exact: true }).click()
  await page.getByRole('tab', { name: 'Prévia de impressão' }).click()
  const firstRect = page.locator('.preview-art .preview-tile rect[fill="transparent"]').first()
  await expect(firstRect).toHaveAttribute('x', '-45')
  await expect(firstRect).toHaveAttribute('y', '-34.5')
  const framing = await page.locator('.preview-art image').getAttribute('transform')
  await page.getByRole('button', { name: 'Visualizar folha 1', exact: true }).click()
  await expect(page.locator('.single-sheet svg > g > g')).toHaveAttribute('transform', 'translate(50 39.5)')
  await expect(page.locator('.single-sheet .assembly-label')).toHaveText(['Corte aqui', 'Corte aqui', 'Cole aqui', 'Cole aqui'])
  await page.screenshot({ path: testInfo.outputPath('folha-centralizada.png'), fullPage: true })
  await page.getByRole('button', { name: 'Fechar prévia' }).click()
  await toggle.uncheck()
  await expect(firstRect).toHaveAttribute('x', '0')
  await expect(firstRect).toHaveAttribute('y', '0')
  await expect(page.locator('.preview-art image')).toHaveAttribute('transform', framing)
  await page.getByRole('button', { name: 'Visualizar folha 1', exact: true }).click()
  await expect(page.locator('.single-sheet svg > g > g')).toHaveAttribute('transform', 'translate(5 5)')
  await page.getByRole('button', { name: 'Fechar prévia' }).click()
  await toggle.check()
  await expect(page.locator('.preview-art image')).toHaveAttribute('transform', framing)
  await expect(firstRect).toHaveAttribute('x', '-45')
  await expect(page.locator('.print-summary')).toContainText('50 × 50')
})

test('PDF centralizado e original mantêm pixels e escala para PNG e SVG com zoom e giro', async ({ page }) => {
  await page.goto('http://localhost:5173/tests/harness.html')
  await page.waitForFunction(() => window.harnessReady)
  for (const svg of [false, true]) for (const centerGrid of [false, true]) {
    const options = { svg, centerGrid, shape: 'roman', transform: { rotation: 37, zoom: 1.3, flipX: true, x: 0.63, y: 0.4 } }
    const result = await page.evaluate((options) => window.testPdfPixels(options), options)
    expect(result.errors / result.samples, JSON.stringify({ options, result })).toBeLessThan(0.015)
  }
})
