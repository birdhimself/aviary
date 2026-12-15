import {
  generateLogo,
  getPreset,
  importLegacyRecipe,
  PRESET_IDS,
  serializeRecipe,
  type LegacyRecipe,
  type Recipe,
} from '@aviary/core'
import { expect, test, type Page } from '@playwright/test'
import {
  baseline,
  baselinePng,
  difference,
  rasterise,
  viewBox,
  VIEWBOX_TOLERANCE,
} from '../../../packages/core/test/baseline.ts'

/** A settings file saved by the prototype, with edits to every kind of field. */
const LEGACY: LegacyRecipe = {
  name: 'aviary',
  color: '#9744ed',
  preset: 1,
  v: [88, 104, 120, 96, -6, 5, 115, 30, 20],
}

/** The share of differing pixels the baseline comparison allows, as in core. */
const TOLERANCE = 0.001

async function loadSettings(page: Page, name: string, contents: string) {
  await page.getByTestId('settings-file').setInputFiles({
    name,
    mimeType: 'application/json',
    buffer: Buffer.from(contents),
  })
}

/** Clicks a button that downloads a file, and returns the file's name and text. */
async function downloadFrom(page: Page, button: string) {
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: button }).click(),
  ])
  const chunks: Buffer[] = []
  for await (const chunk of await file.createReadStream()) chunks.push(chunk)
  return {
    name: file.suggestedFilename(),
    text: Buffer.concat(chunks).toString(),
  }
}

async function choosePreset(page: Page, id: string) {
  await page.getByRole('button', { name: id, exact: true }).click()
}

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await expect(page.getByTestId('stage').locator('svg')).toBeVisible()
})

test('exports a loaded legacy recipe unchanged by pan, zoom and inspection', async ({
  page,
}) => {
  await loadSettings(page, 'aviary.json', JSON.stringify(LEGACY))
  await expect(page.getByLabel('Logo name')).toHaveValue('aviary')
  await expect(page.getByLabel('Hex colour')).toHaveValue('#9744ed')
  await expect(
    page.getByRole('button', { name: 'starling', exact: true }),
  ).toHaveAttribute('aria-pressed', 'true')

  const stage = page.getByTestId('stage')
  const box = (await stage.boundingBox())!
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.down()
  await page.mouse.move(
    box.x + box.width / 2 + 60,
    box.y + box.height / 2 + 25,
    {
      steps: 5,
    },
  )
  await page.mouse.up()
  await page.getByRole('button', { name: 'Zoom in' }).click()
  await page.getByRole('button', { name: 'Zoom in' }).click()
  await expect(
    page.getByRole('button', { name: 'Reset zoom and pan' }),
  ).toHaveText('196%')
  const logo = stage.locator('.logo')
  await expect(logo).toHaveCSS(
    'transform',
    /^matrix\(1\.96, 0, 0, 1\.96, 60, 25\)$/,
  )
  await page.getByRole('button', { name: 'Dark canvas' }).click()
  await expect(stage).toHaveCSS('background-color', 'rgb(25, 34, 31)')

  const recipe = importLegacyRecipe(LEGACY)
  const full = await downloadFrom(page, 'Export SVG')
  expect(full.name).toBe('aviary.svg')
  expect(full.text).toBe(generateLogo(recipe))

  await page.getByRole('button', { name: 'Bird only' }).click()
  await expect(
    page.getByRole('button', { name: 'Reset zoom and pan' }),
  ).toHaveText('100%')
  await page.getByLabel('Inspect detail').click()
  await page.getByRole('option', { name: 'Head' }).click()
  await expect(stage.locator('svg')).toHaveAttribute(
    'viewBox',
    '363 72 180 180',
  )
  const bird = await downloadFrom(page, 'Export SVG')
  expect(bird.name).toBe('aviary-bird.svg')
  expect(bird.text).toBe(generateLogo(recipe, { variant: 'bird' }))
})

test('saves settings that load back to the same design', async ({ page }) => {
  await loadSettings(page, 'aviary.json', JSON.stringify(LEGACY))
  const saved = await downloadFrom(page, 'Save settings')
  expect(saved.name).toBe('aviary.json')
  expect(saved.text).toBe(serializeRecipe(importLegacyRecipe(LEGACY)))

  await choosePreset(page, 'dovecote')
  await page.getByRole('button', { name: 'Start from dovecote' }).click()
  await loadSettings(page, 'aviary.json', saved.text)
  const exported = await downloadFrom(page, 'Export SVG')
  expect(exported.text).toBe(generateLogo(importLegacyRecipe(LEGACY)))
})

test('shows why settings cannot be loaded and keeps the design', async ({
  page,
}) => {
  await loadSettings(
    page,
    'broken.json',
    JSON.stringify({ ...LEGACY, color: 'purple' }),
  )
  await expect(page.getByRole('alert')).toContainText('broken.json')
  await expect(page.getByRole('alert')).toContainText('colour')
  await expect(page.getByLabel('Logo name')).toHaveValue('plumage')

  await loadSettings(page, 'empty.json', '')
  await expect(page.getByRole('alert')).toContainText('empty.json')
  await loadSettings(page, 'aviary.json', JSON.stringify(LEGACY))
  await expect(page.getByRole('alert')).toBeHidden()
})

for (const id of PRESET_IDS) {
  for (const variant of ['full', 'bird'] as const) {
    test(`exports the ${id} preset's ${variant} variant as in the baseline`, async ({
      page,
    }) => {
      await choosePreset(page, id)
      if (variant === 'bird') {
        await page.getByRole('button', { name: 'Bird only' }).click()
      }
      const { name, text } = await downloadFrom(page, 'Export SVG')
      expect(name).toBe(variant === 'bird' ? `${id}-bird.svg` : `${id}.svg`)
      const recipe: Recipe = getPreset(id)
      expect(text).toBe(generateLogo(recipe, { variant }))

      // The same comparison with the prototype's export as core's tests.
      const png = baselinePng(`${id}.${variant}.png`)
      expect(
        difference(rasterise(text, png.width, png.height), png),
      ).toBeLessThan(TOLERANCE)
      const mine = viewBox(text)
      viewBox(baseline(`${id}.${variant}.svg`)).forEach((value, i) => {
        expect(Math.abs(mine[i]! - value)).toBeLessThanOrEqual(
          VIEWBOX_TOLERANCE,
        )
      })
    })
  }
}

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true })

  test('keeps the preview in view while the controls scroll', async ({
    page,
  }) => {
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    )
    expect(overflow).toBeLessThanOrEqual(0)
    await expect(page.getByRole('button', { name: 'Export SVG' })).toBeVisible()
    await page
      .getByRole('button', { name: 'Load settings' })
      .scrollIntoViewIfNeeded()
    await expect(page.getByTestId('stage')).toBeInViewport()
  })
})
