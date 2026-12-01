import { readFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'

test('the title page opens the project and both document views use the original downloadable PDFs', async ({ page }, testInfo) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/')
  await expect(page.getByRole('heading', { name: /Industrial Condition.*Monitoring System/ })).toBeVisible()
  const brand = page.getByRole('link', { name: 'ICMS — strona główna' })
  const homeBrandBounds = (await brand.boundingBox())!
  expect(homeBrandBounds.x + homeBrandBounds.width / 2).toBeCloseTo(720, 0)
  await page.screenshot({ path: testInfo.outputPath('strona-glowna-1440.png') })
  await page.getByRole('link', { name: 'Przeglądaj projekt' }).click()
  const navigation = page.getByRole('navigation', { name: 'Sekcje projektu' })
  const navBounds = await navigation.boundingBox()
  expect(navBounds).not.toBeNull()
  expect(navBounds!.x + navBounds!.width / 2).toBeCloseTo(720, 0)
  const projectBrandBounds = (await brand.boundingBox())!
  const brandGap = navBounds!.x - (projectBrandBounds.x + projectBrandBounds.width)
  expect(brandGap).toBeGreaterThan(0)
  expect(brandGap).toBeLessThan(20)
  await expect(navigation.getByRole('link', { name: 'Dokumentacja', exact: true })).toHaveCSS('background-color', 'rgb(11, 17, 28)')
  await page.screenshot({ path: testInfo.outputPath('zakladki-1440.png') })

  for (const [tab, title, filename] of [
    ['Dokumentacja', 'Dokumentacja techniczna', 'ICMS_dokument_techniczny_A4.pdf'],
    ['Schemat', 'Schemat techniczny', 'ICMS_schemat_techniczny_A3.pdf'],
  ]) {
    await expect(page.getByRole('heading', { name: title, exact: true })).toBeFocused()
    await expect(navigation.getByRole('link', { name: tab, exact: true })).toHaveAttribute('aria-current', 'page')
    await expect(navigation.getByRole('link', { name: tab, exact: true })).toHaveCSS('background-color', 'rgb(11, 17, 28)')
    const viewer = page.getByTitle(`Podgląd PDF: ${title}`)
    const downloadLink = page.getByRole('link', { name: 'Pobierz PDF' })
    const url = await downloadLink.getAttribute('href')
    expect(url).toBeTruthy()
    await expect(viewer).toHaveAttribute('src', url!)
    const [download] = await Promise.all([page.waitForEvent('download'), downloadLink.click()])
    expect(download.suggestedFilename()).toBe(filename)
    expect(await readFile((await download.path())!)).toEqual(await readFile(new URL(`../../output/pdf/${filename}`, import.meta.url)))
    if (tab === 'Dokumentacja') await navigation.getByRole('link', { name: 'Schemat', exact: true }).click()
  }

  await page.goBack()
  await expect(navigation.getByRole('link', { name: 'Dokumentacja', exact: true })).toHaveAttribute('aria-current', 'page')
  await page.getByRole('link', { name: 'ICMS — strona główna' }).click()
  await expect(page.getByRole('link', { name: 'Przeglądaj projekt' })).toBeVisible()
  expect(errors).toEqual([])
})

test('mobile document previews fit the screen and switching views preserves the simulator settings', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 360, height: 800 })
  await page.goto('/')
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360)
  await page.screenshot({ path: testInfo.outputPath('strona-glowna-360.png') })
  await page.getByRole('link', { name: 'Przeglądaj projekt' }).click()
  const navigation = page.getByRole('navigation', { name: 'Sekcje projektu' })
  const docPages = page.getByRole('img', { name: /^Dokumentacja techniczna – strona/ })
  await expect(docPages).toHaveCount(11)
  await expect.poll(() => docPages.first().evaluate((element: HTMLImageElement) => element.naturalWidth)).toBeGreaterThan(0)
  await page.screenshot({ path: testInfo.outputPath('dokumentacja-360.png') })
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360)
  await navigation.getByRole('link', { name: 'Schemat', exact: true }).click()
  const schematicPages = page.getByRole('img', { name: /^Schemat techniczny – strona/ })
  await expect(schematicPages).toHaveCount(2)
  await expect.poll(() => schematicPages.first().evaluate((element: HTMLImageElement) => element.naturalWidth)).toBeGreaterThan(0)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360)

  await navigation.getByRole('link', { name: 'Symulator' }).click()
  const wear = page.getByRole('slider', { name: 'Zużycie łożyska silnika' })
  await wear.focus()
  await page.keyboard.press('End')
  await page.getByRole('button', { name: 'Wstrzymaj symulację' }).click()
  await navigation.getByRole('link', { name: 'Dokumentacja' }).click()
  await expect(wear).toHaveCount(0)
  await navigation.getByRole('link', { name: 'Symulator' }).click()
  await expect(wear).toHaveValue('100')
  await expect(page.getByRole('button', { name: 'Wznów symulację' })).toBeVisible()
})
