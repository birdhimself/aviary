// Captures reference output from prototype/index.html into fixtures/baseline/.
//
// Each recipe in fixtures/recipes/ is loaded through the prototype's own
// "Load settings" input and exported with its "Export SVG" button, once as
// "Full logo" and once as "Bird only". The exported SVGs are then rasterised,
// and the close-ups in fixtures/closeups.json are rendered from the bird-only
// SVG with its viewBox narrowed to the region. Usage:
//
//   pnpm fixtures:baseline
//
// The browser is $CHROMIUM if set, otherwise /usr/bin/chromium if it exists,
// otherwise Playwright's own Chromium. Its version goes into the manifest,
// since rasters from another version may differ by a few pixels. The script
// refuses a browser other than the manifest's, which would change every
// file, unless it is run with --new-browser:
//
//   pnpm fixtures:baseline --new-browser

import { existsSync } from 'node:fs'
import {
  cp,
  mkdir,
  mkdtemp,
  readdir,
  readFile,
  rm,
  writeFile,
} from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import {
  chromium,
  type Browser,
  type LaunchOptions,
  type Page,
} from 'playwright'

const root = join(import.meta.dirname, '..')
const prototype = join(root, 'prototype', 'index.html')
const recipesDir = join(root, 'fixtures', 'recipes')
const baselineDir = join(root, 'fixtures', 'baseline')

/** Longest side of a full or bird-only raster, in pixels. */
const RASTER_SIZE = 512
/** Side of a close-up raster, in pixels. */
const CLOSEUP_SIZE = 720

const MODES = { full: 0, bird: 1 } as const
type Mode = keyof typeof MODES

interface Recipe {
  name: string
  color: string
  v: number[]
}

interface Closeups {
  size: number
  regions: Record<string, [number, number]>
  renders: Record<string, string[]>
}

function launchOptions(): LaunchOptions {
  const path =
    process.env.CHROMIUM ||
    (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined)
  return path ? { executablePath: path } : {}
}

/** Loads a recipe into a fresh prototype page and exports it in one mode. */
async function exportSvg(
  browser: Browser,
  name: string,
  recipe: string,
  mode: Mode,
): Promise<string> {
  const page = await browser.newPage()
  try {
    const failures: string[] = []
    page.on('pageerror', (error) => failures.push(error.message))
    page.on('dialog', (dialog) => {
      failures.push(`dialog: ${dialog.message()}`)
      void dialog.dismiss()
    })
    await page.goto(pathToFileURL(prototype).href)

    // The prototype reads the file asynchronously and clears the input once
    // it has applied the recipe or rejected it with an alert. The page starts
    // on the plumage preset, so its name alone cannot tell that the recipe
    // has loaded: the fields are compared with the whole recipe instead.
    const { name: label, color, v } = JSON.parse(recipe) as Recipe
    await page.setInputFiles('#file', {
      name: `${name}.json`,
      mimeType: 'application/json',
      buffer: Buffer.from(recipe),
    })
    await page.waitForFunction(
      () => (document.getElementById('file') as HTMLInputElement).value === '',
    )
    if (failures.length) throw new Error(failures.join('\n'))
    const shown = await page.evaluate(() => ({
      name: (document.getElementById('name') as HTMLInputElement).value,
      color: (document.getElementById('hex') as HTMLInputElement).value,
      v: [
        ...document.querySelectorAll<HTMLInputElement>('input[type=range]'),
      ].map((input) => Number(input.value)),
    }))
    const wanted = JSON.stringify({ name: label, color, v })
    if (JSON.stringify(shown) !== wanted) {
      throw new Error(`prototype shows ${JSON.stringify(shown)}, not ${wanted}`)
    }
    await page.locator('nav button').nth(MODES[mode]).click()

    const download = page.waitForEvent('download')
    await page.click('#export')
    const file = await (await download).path()
    if (failures.length) throw new Error(failures.join('\n'))
    return await readFile(file, 'utf8')
  } catch (error) {
    throw new Error(`${name} (${mode}): ${String(error)}`, { cause: error })
  } finally {
    await page.close()
  }
}

function viewBox(svg: string): [number, number, number, number] {
  const match = /viewBox="([^"]+)"/.exec(svg)
  const box = match?.[1]?.split(/[ ,]+/).map(Number)
  if (box?.length !== 4 || box.some((n) => !Number.isFinite(n))) {
    throw new Error('exported SVG has no valid viewBox')
  }
  return box as [number, number, number, number]
}

/** Renders an SVG at the given pixel size on a transparent background. */
async function rasterise(
  page: Page,
  svg: string,
  width: number,
  height: number,
): Promise<Buffer> {
  const src = `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`
  await page.setViewportSize({ width, height })
  await page.setContent(
    `<style>html,body{margin:0;background:transparent}img{display:block}</style>` +
      `<img src="${src}" width="${width}" height="${height}">`,
  )
  await page.locator('img').evaluate((img: HTMLImageElement) => img.decode())
  return await page.locator('img').screenshot({ omitBackground: true })
}

function fitted(svg: string): [number, number] {
  const [, , w, h] = viewBox(svg)
  const scale = RASTER_SIZE / Math.max(w, h)
  return [Math.round(w * scale), Math.round(h * scale)]
}

/** Refuses a browser other than the one the baseline was captured with. */
async function checkBrowser(browser: string): Promise<void> {
  const manifest = join(baselineDir, 'manifest.json')
  if (!existsSync(manifest) || process.argv.includes('--new-browser')) return
  const recorded = (
    JSON.parse(await readFile(manifest, 'utf8')) as { browser: string }
  ).browser
  if (recorded !== browser) {
    throw new Error(
      `The baseline was captured with ${recorded}, but this run uses ${browser}, ` +
        'which would change every file. Use the same browser (see $CHROMIUM), ' +
        'or pass --new-browser to recapture everything deliberately.',
    )
  }
}

async function main(): Promise<void> {
  const closeups = JSON.parse(
    await readFile(join(root, 'fixtures', 'closeups.json'), 'utf8'),
  ) as Closeups
  const names = (await readdir(recipesDir))
    .filter((file) => file.endsWith('.json'))
    .map((file) => file.slice(0, -'.json'.length))
    .sort()
  for (const [name, regions] of Object.entries(closeups.renders)) {
    if (!names.includes(name))
      throw new Error(`close-ups name ${name}, which has no recipe`)
    for (const region of regions) {
      if (!closeups.regions[region])
        throw new Error(`close-ups give ${name} unknown region ${region}`)
    }
  }

  // Capture into a staging directory, so that a failed run leaves the
  // committed baseline as it was.
  const staging = await mkdtemp(join(tmpdir(), 'aviary-baseline-'))
  const out = join(staging, 'baseline')
  const closeupsOut = join(out, 'closeups')
  await mkdir(closeupsOut, { recursive: true })
  const browser = await chromium.launch(launchOptions())
  try {
    await checkBrowser(`Chromium ${browser.version()}`)
    const raster = await browser.newPage()

    for (const [index, name] of names.entries()) {
      const started = Date.now()
      const recipe = await readFile(join(recipesDir, `${name}.json`), 'utf8')
      for (const mode of Object.keys(MODES) as Mode[]) {
        const svg = await exportSvg(browser, name, recipe, mode)
        await writeFile(join(out, `${name}.${mode}.svg`), svg)
        const png = await rasterise(raster, svg, ...fitted(svg))
        await writeFile(join(out, `${name}.${mode}.png`), png)

        if (mode !== 'bird') continue
        for (const region of closeups.renders[name] ?? []) {
          const center = closeups.regions[region]
          if (!center) throw new Error(`${name}: unknown region ${region}`)
          const half = closeups.size / 2
          const box = [
            center[0] - half,
            center[1] - half,
            closeups.size,
            closeups.size,
          ]
          const cropped = svg.replace(
            /viewBox="[^"]+"/,
            `viewBox="${box.join(' ')}"`,
          )
          const closeup = await rasterise(
            raster,
            cropped,
            CLOSEUP_SIZE,
            CLOSEUP_SIZE,
          )
          await writeFile(join(closeupsOut, `${name}.${region}.png`), closeup)
        }
      }
      console.log(
        `[${index + 1}/${names.length}] ${name} (${Date.now() - started} ms)`,
      )
    }

    const manifest = {
      prototype: 'prototype/index.html',
      browser: `Chromium ${browser.version()}`,
      rasterSize: RASTER_SIZE,
      closeupSize: CLOSEUP_SIZE,
      recipes: names,
    }
    await writeFile(
      join(out, 'manifest.json'),
      JSON.stringify(manifest, null, 2) + '\n',
    )
    await rm(baselineDir, { recursive: true, force: true })
    await cp(out, baselineDir, { recursive: true })
  } finally {
    await browser.close()
    await rm(staging, { recursive: true, force: true })
  }
}

await main()
