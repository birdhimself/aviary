// Visual regression tests: every fixture recipe goes through the Studio as
// a user would take it, and what the Studio exports is compared with the
// prototype's baseline in fixtures/baseline/, as markup and as Chromium
// draws it. Rasters are drawn the way scripts/capture-baseline.ts drew the
// baseline, so a failure means the artwork changed, not the method.
//
// A failing raster comparison writes the expected, actual and diff images
// to the test's folder in test-results/ and attaches them to the report.

import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { generateLogo, type Recipe } from '@aviary/core'
import { expect, test, type Page, type TestInfo } from '@playwright/test'
import { PNG } from 'pngjs'
import {
  baseline,
  baselinePng,
  closeups,
  diffImage,
  difference,
  fixtures,
  manifest,
  normalise,
  recipe,
  viewBox,
  VIEWBOX_TOLERANCE,
} from '../../../packages/core/test/baseline.ts'
import { downloadFrom, loadSettings } from './helpers.ts'

/**
 * The share of pixels allowed to differ noticeably from the baseline.
 * Identical artwork drawn by the baseline's Chromium differs by no pixel,
 * and by a few along edges in another version, while a moved control
 * point or a wrong colour changes several percent.
 */
const TOLERANCE = 0.001

const VARIANTS = ['full', 'bird'] as const

/**
 * One element per line, and each path command on a line of its own, so
 * that a failing comparison shows the segment that changed instead of two
 * long lines.
 */
const elements = (svg: string): string =>
  svg
    .replace(/></g, '>\n<')
    .replace(
      / d="([^"]*)"/g,
      (_, d: string) => ` d="${d.replace(/(?!^)(?=[MLCQZ])/g, '\n    ')}"`,
    )

/** Renders an SVG at the given pixel size, as the baseline was captured. */
async function rasterise(
  page: Page,
  svg: string,
  width: number,
  height: number,
): Promise<PNG> {
  const src = `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`
  await page.setViewportSize({ width, height })
  await page.setContent(
    `<style>html,body{margin:0;background:transparent}img{display:block}</style>` +
      `<img src="${src}" width="${width}" height="${height}">`,
  )
  await page.locator('img').evaluate((img: HTMLImageElement) => img.decode())
  return PNG.sync.read(
    await page.locator('img').screenshot({ omitBackground: true }),
  )
}

/**
 * Fails when the raster differs from the baseline image, after attaching
 * both and an image of the differences to the report.
 */
async function expectRaster(
  testInfo: TestInfo,
  actual: PNG,
  file: string,
): Promise<void> {
  const expected = baselinePng(file)
  const sameSize =
    actual.width === expected.width && actual.height === expected.height
  // Images of different sizes cannot be compared pixel by pixel: they
  // are attached without a diff, and the size check below fails.
  const share = sameSize ? difference(actual, expected) : 1
  if (share >= TOLERANCE) {
    const name = file.replace(/\//g, '-').replace(/\.png$/, '')
    const images: [string, PNG][] = [
      ['expected', expected],
      ['actual', actual],
    ]
    if (sameSize) images.push(['diff', diffImage(expected, actual)])
    for (const [kind, image] of images) {
      const path = testInfo.outputPath(`${name}-${kind}.png`)
      writeFileSync(path, PNG.sync.write(image))
      await testInfo.attach(`${name}-${kind}.png`, {
        path,
        contentType: 'image/png',
      })
    }
  }
  expect([actual.width, actual.height], `${file}: size in pixels`).toEqual([
    expected.width,
    expected.height,
  ])
  expect(
    share,
    `${file}: share of differing pixels (see the attached diff)`,
  ).toBeLessThan(TOLERANCE)
}

test.describe.configure({ mode: 'parallel' })

for (const name of manifest.recipes) {
  test(name, async ({ page, context }, testInfo) => {
    const node: Recipe = recipe(name)
    const raster = await context.newPage()
    await page.goto('/')
    await loadSettings(
      page,
      `${name}.json`,
      readFileSync(join(fixtures, 'recipes', `${name}.json`), 'utf8'),
    )
    await expect(page.getByLabel('Logo name')).toHaveValue(node.name)
    // The Studio reads the file asynchronously and starts on the plumage
    // preset, so the name alone cannot tell that a recipe named plumage
    // has loaded: wait until the stage shows the recipe's full logo,
    // parsed by the browser as the stage parses it.
    await page.waitForFunction((expected) => {
      const parsed = document.createElement('div')
      parsed.innerHTML = expected
      return (
        document.querySelector('[data-testid="stage"] svg')?.outerHTML ===
        parsed.firstElementChild?.outerHTML
      )
    }, generateLogo(node))

    for (const variant of VARIANTS) {
      await test.step(variant, async () => {
        await page
          .getByRole('button', {
            name: variant === 'full' ? 'Full logo' : 'Bird only',
          })
          .click()
        const { text: svg } = await downloadFrom(page, 'Export SVG')

        // The browser's bundle of core draws what Node's does.
        expect(elements(svg), 'Studio export against Node').toBe(
          elements(generateLogo(node, { variant })),
        )

        // The prototype drew the same bird and fitted the same view. The
        // wordmark's placement carries the prototype's float rounding, so
        // core's tests compare it with a tolerance, and here the raster
        // covers it.
        const reference = baseline(`${name}.${variant}.svg`)
        if (variant === 'bird') {
          expect(
            elements(normalise(svg, /aviary-(\d+|clip)/g)),
            `${name}.bird.svg: elements`,
          ).toBe(elements(normalise(reference, /main(\d+|clip)/g)))
        }
        const mine = viewBox(svg)
        viewBox(reference).forEach((value, i) => {
          expect(
            Math.abs(mine[i]! - value),
            `${name}.${variant}.svg: viewBox[${i}]`,
          ).toBeLessThanOrEqual(VIEWBOX_TOLERANCE)
        })

        // Chromium draws it as it drew the prototype's export.
        const png = baselinePng(`${name}.${variant}.png`)
        await expectRaster(
          testInfo,
          await rasterise(raster, svg, png.width, png.height),
          `${name}.${variant}.png`,
        )

        if (variant !== 'bird') return
        for (const region of closeups.renders[name] ?? []) {
          const [x, y] = closeups.regions[region]!
          const half = closeups.size / 2
          const box = [x - half, y - half, closeups.size, closeups.size]
          const cropped = svg.replace(
            /viewBox="[^"]+"/,
            `viewBox="${box.join(' ')}"`,
          )
          const file = `closeups/${name}.${region}.png`
          const size = baselinePng(file).width
          await expectRaster(
            testInfo,
            await rasterise(raster, cropped, size, size),
            file,
          )
        }
      })
    }
  })
}
