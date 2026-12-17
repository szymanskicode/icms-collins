import { readFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'

test('the title page opens the project and both document views use the original downloadable PDFs', async ({ page }, testInfo) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/')
  const coverTitle = page.getByRole('heading', { name: 'Industrial Condition Monitoring System' })
  await expect(coverTitle).toBeVisible()
  const brand = page.getByRole('link', { name: 'ICMS — strona główna' })
  const homeBrandBounds = (await brand.boundingBox())!
  expect(homeBrandBounds.x + homeBrandBounds.width / 2).toBeCloseTo(720, 0)
  const coverNavigation = page.getByRole('navigation', { name: 'Sekcje projektu' })
  await expect(coverNavigation.getByRole('link')).toHaveText(['Schemat', 'Dokumentacja', 'Symulator'])
  await expect(coverNavigation.getByRole('link', { name: 'Symulator' })).toHaveAttribute('href', '#/symulacja')
  const illustration = page.getByRole('img', { name: /^Poglądowy rysunek pompy odśrodkowej/ })
  await expect.poll(() => illustration.evaluate((element: HTMLImageElement) => element.naturalWidth)).toBeGreaterThan(0)
  await expect(page.locator('.project-sensor-position')).toHaveCount(4)
  for (const width of [1920, 1440]) {
    await page.setViewportSize({ width, height: 900 })
    const titleLines = await coverTitle.evaluate((heading) => {
      const range = document.createRange()
      range.selectNodeContents(heading)
      return [...range.getClientRects()].filter((rect) => rect.width > 0).length
    })
    expect(titleLines).toBe(2)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
    await page.screenshot({ path: testInfo.outputPath(`strona-glowna-${width}.png`) })
  }
  await page.getByRole('link', { name: 'Przeglądaj projekt' }).click()
  const navigation = page.getByRole('navigation', { name: 'Sekcje projektu' })
  await expect(brand).toHaveText('ICMS')
  await expect(brand.locator('img')).toHaveCount(0)
  const navBounds = await navigation.boundingBox()
  expect(navBounds).not.toBeNull()
  expect(navBounds!.x + navBounds!.width / 2).toBeCloseTo(720, 0)
  const projectBrandBounds = (await brand.boundingBox())!
  const brandGap = navBounds!.x - (projectBrandBounds.x + projectBrandBounds.width)
  expect(brandGap).toBeGreaterThan(0)
  expect(brandGap).toBeLessThan(20)
  await expect(navigation.getByRole('link')).toHaveText(['Schemat', 'Dokumentacja', 'Symulator'])
  await expect(navigation.getByRole('link', { name: 'Schemat', exact: true })).toHaveCSS('background-color', 'rgb(11, 17, 28)')
  await page.screenshot({ path: testInfo.outputPath('zakladki-1440.png') })

  for (const [tab, title, filename] of [
    ['Schemat', 'Schemat techniczny', 'ICMS_schemat_techniczny_A3.pdf'],
    ['Dokumentacja', 'Dokumentacja techniczna', 'ICMS_dokument_techniczny_A4.pdf'],
  ]) {
    await expect(page.getByRole('heading', { name: title, exact: true })).toBeFocused()
    await expect(navigation.getByRole('link', { name: tab, exact: true })).toHaveAttribute('aria-current', 'page')
    await expect(navigation.getByRole('link', { name: tab, exact: true })).toHaveCSS('background-color', 'rgb(11, 17, 28)')
    const descriptionLines = await page.locator('.project-document-heading p').evaluate((description) => {
      const range = document.createRange()
      range.selectNodeContents(description)
      return range.getClientRects().length
    })
    expect(descriptionLines).toBe(1)
    const viewer = page.getByTitle(`Podgląd PDF: ${title}`)
    const downloadLink = page.getByRole('link', { name: 'Pobierz PDF' })
    const url = await downloadLink.getAttribute('href')
    expect(url).toBeTruthy()
    await expect(viewer).toHaveAttribute('src', `${url}#zoom=85&navpanes=0`)
    const [download] = await Promise.all([page.waitForEvent('download'), downloadLink.click()])
    expect(download.suggestedFilename()).toBe(filename)
    expect(await readFile((await download.path())!)).toEqual(await readFile(new URL(`../../output/pdf/${filename}`, import.meta.url)))
    if (tab === 'Schemat') await navigation.getByRole('link', { name: 'Dokumentacja', exact: true }).click()
  }

  await page.goBack()
  await expect(navigation.getByRole('link', { name: 'Schemat', exact: true })).toHaveAttribute('aria-current', 'page')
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
  const schematicPages = page.getByRole('img', { name: /^Schemat techniczny – strona/ })
  await expect(schematicPages).toHaveCount(2)
  await expect.poll(() => schematicPages.first().evaluate((element: HTMLImageElement) => element.naturalWidth)).toBeGreaterThan(0)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360)

  await navigation.getByRole('link', { name: 'Dokumentacja', exact: true }).click()
  const docPages = page.getByRole('img', { name: /^Dokumentacja techniczna – strona/ })
  await expect(docPages).toHaveCount(11)
  await expect.poll(() => docPages.first().evaluate((element: HTMLImageElement) => element.naturalWidth)).toBeGreaterThan(0)
  await page.screenshot({ path: testInfo.outputPath('dokumentacja-360.png') })
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360)

  await navigation.getByRole('link', { name: 'Symulator' }).click()
  await page.locator('.fault-disclosure > summary').click()
  const wear = page.getByRole('slider', { name: 'Zużycie łożyska silnika' })
  await wear.focus()
  await page.keyboard.press('End')
  await page.getByRole('button', { name: 'Wstrzymaj symulację' }).click()
  await navigation.getByRole('link', { name: 'Dokumentacja' }).click()
  await expect(wear).toHaveCount(0)
  await navigation.getByRole('link', { name: 'Symulator' }).click()
  await page.locator('.fault-disclosure > summary').click()
  await expect(wear).toHaveValue('100')
  await expect(page.getByRole('button', { name: 'Wznów symulację' })).toBeVisible()
})
