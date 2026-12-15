// Generates Aviary's own logo from logos/aviary.json into the Studio's
// assets: the full logo, the bird alone, and the favicon. Usage:
//
//   pnpm logos           write the files
//   pnpm logos --check   fail if a committed file differs from its output
//
// The favicon is the bird alone with its viewBox widened to a square around
// the same centre, so that browsers show it at full height in a tab.

import { readFile, writeFile } from 'node:fs/promises'
import { join, relative } from 'node:path'
import { generateLogo, parseRecipe } from '@aviary/core'

const root = join(import.meta.dirname, '..')
const source = join(root, 'logos', 'aviary.json')
const assets = join(root, 'apps', 'studio', 'src', 'assets')

/** Widens an SVG's viewBox to a square with the same centre. */
function squareViewBox(svg: string): string {
  const match = /viewBox="([^"]+)"/.exec(svg)
  const box =
    match?.[1]
      ?.trim()
      .split(/[\s,]+/)
      .map(Number) ?? []
  if (box.length !== 4 || !box.every(Number.isFinite)) {
    throw new Error(
      `Cannot square the viewBox of ${JSON.stringify(match?.[0])}.`,
    )
  }
  const [x = 0, y = 0, width = 0, height = 0] = box
  const side = Math.max(width, height)
  const square = [x - (side - width) / 2, y - (side - height) / 2, side, side]
  return svg.replace(
    /viewBox="[^"]+"/,
    `viewBox="${square.map((n) => String(+n.toFixed(3))).join(' ')}"`,
  )
}

const recipe = parseRecipe(await readFile(source, 'utf8'))
const bird = generateLogo(recipe, { variant: 'bird' })
const files: Record<string, string> = {
  'aviary.svg': generateLogo(recipe, { variant: 'full' }),
  'aviary-bird.svg': bird,
  'favicon.svg': squareViewBox(bird),
}

const args = process.argv.slice(2)
const unknown = args.filter((arg) => arg !== '--check')
if (unknown.length > 0) {
  console.error(`Unknown argument ${unknown.join(', ')}: use --check or none.`)
  process.exit(2)
}
const check = args.includes('--check')
const stale: string[] = []
for (const [name, svg] of Object.entries(files)) {
  const path = join(assets, name)
  const content = svg + '\n'
  if (check) {
    const current = await readFile(path, 'utf8').catch((error: unknown) => {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null
      throw error
    })
    // A checkout with core.autocrlf has CRLF line endings.
    if (current?.replace(/\r\n/g, '\n') !== content) {
      stale.push(relative(root, path))
    }
  } else {
    await writeFile(path, content)
    console.log(`Wrote ${relative(root, path)}`)
  }
}
if (stale.length > 0) {
  console.error(
    `Out of date with ${relative(root, source)}: ${stale.join(', ')}.\nRun pnpm logos and commit the result.`,
  )
  process.exitCode = 1
}
