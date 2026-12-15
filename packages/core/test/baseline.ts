// Helpers for comparing output with the prototype's baseline in fixtures/.

import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { Resvg } from '@resvg/resvg-js'
import pixelmatch from 'pixelmatch'
import { expect } from 'vitest'
import { PNG } from 'pngjs'
import { parseRecipe, type Recipe } from '../src/index.ts'
import { hslToHex } from '../src/bird/shading.ts'

export const fixtures = join(import.meta.dirname, '../../../fixtures')

export const manifest = JSON.parse(
  readFileSync(join(fixtures, 'baseline/manifest.json'), 'utf8'),
) as { recipes: string[] }

export const closeups = JSON.parse(
  readFileSync(join(fixtures, 'closeups.json'), 'utf8'),
) as {
  size: number
  regions: Record<string, [number, number]>
  renders: Record<string, string[]>
}

export const recipe = (name: string): Recipe =>
  parseRecipe(readFileSync(join(fixtures, 'recipes', `${name}.json`), 'utf8'))

export const baseline = (file: string): string =>
  readFileSync(join(fixtures, 'baseline', file), 'utf8')

export const baselinePng = (file: string): PNG =>
  PNG.sync.read(readFileSync(join(fixtures, 'baseline', file)))

export function viewBox(svg: string): number[] {
  const match = /viewBox="([^"]+)"/.exec(svg)
  if (!match?.[1]) throw new Error('SVG has no viewBox')
  return match[1].split(' ').map(Number)
}

/**
 * Rewrites an SVG into a form in which the prototype's export and the port
 * compare equal when they draw the same: the prototype's browser wrote
 * `<stop …></stop>` where the port writes `<stop …/>`, `hsl()` where the
 * port writes the same colour in hex, and its own IDs. The viewBox is
 * compared separately, since the browser measured it in single precision.
 */
export function normalise(svg: string, idPrefix: RegExp): string {
  return svg
    .replace(/<\/(stop|path)>/g, '')
    .replace(/<(stop|path) ([^>]*?)\/?>/g, '<$1 $2/>')
    .replace(/hsl\(([-\d.e]+) ([\d.e]+)% ([\d.e]+)%\)/g, (_, h, s, l) =>
      hslToHex(Number(h), Number(s), Number(l)),
    )
    .replace(idPrefix, 'ID-$1')
    .replace(/viewBox="[^"]*"/, 'viewBox=""')
}

/** Rasterises an SVG at exactly `width` × `height` pixels. */
export function rasterise(svg: string, width: number, height: number): PNG {
  const sized = svg.replace(
    '<svg ',
    `<svg width="${width}" height="${height}" `,
  )
  return PNG.sync.read(new Resvg(sized).render().asPng())
}

/**
 * The share of pixels, from 0 to 1, that differ noticeably between two
 * images of the same size. pixelmatch's threshold of 0.1 ignores the
 * small colour differences of anti-aliasing.
 */
export function difference(a: PNG, b: PNG): number {
  if (a.width !== b.width || a.height !== b.height) {
    throw new Error(
      `Sizes differ: ${a.width}×${a.height} and ${b.width}×${b.height}`,
    )
  }
  const different = pixelmatch(a.data, b.data, null, a.width, a.height, {
    threshold: 0.1,
  })
  return different / (a.width * a.height)
}

/**
 * How far a viewBox number may be from the baseline's: the port writes
 * the viewBox to three decimals, which alone is off by up to 0.0005, and
 * the browser measured in single precision, about 0.00005 more.
 */
export const VIEWBOX_TOLERANCE = 0.001

/** Fails unless both SVGs have the same viewBox within the tolerance. */
export function expectViewBox(svg: string, reference: string): void {
  const mine = viewBox(svg)
  const theirs = viewBox(reference)
  expect(mine).toHaveLength(4)
  theirs.forEach((value, i) => {
    expect(Math.abs(mine[i]! - value), `viewBox[${i}]`).toBeLessThanOrEqual(
      VIEWBOX_TOLERANCE,
    )
  })
}

/**
 * An image of where two images of the same size differ, for a failure
 * report: differing pixels in red over a faded copy of the first image.
 */
export function diffImage(a: PNG, b: PNG): PNG {
  const out = new PNG({ width: a.width, height: a.height })
  pixelmatch(a.data, b.data, out.data, a.width, a.height, { threshold: 0.1 })
  return out
}
