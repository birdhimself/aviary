import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { generateLogo, getPreset } from '../src/index.ts'
import { GLYPHS } from '../src/wordmark/glyphs.ts'
import { layoutWordmark } from '../src/wordmark/layout.ts'
import {
  baseline,
  baselinePng,
  difference,
  expectViewBox,
  manifest,
  normalise,
  rasterise,
  recipe,
  viewBox,
} from './baseline.ts'

/** See bird.test.ts: the same raster tolerance applies to the full logo. */
const TOLERANCE = 0.001

/** How far each placement number may be from the baseline's, relatively. */
const PLACEMENT_TOLERANCE = 1e-6

const GROUP =
  /<g transform="translate\(([^ ]+) ([^)]+)\) scale\(([^ ]+) ([^)]+)\) translate\(([^ ]+) 0\)"/

/**
 * The numbers in the wordmark's transform. The prototype derived them from
 * the browser's single-precision measurement of the bird, so they are
 * compared numerically rather than as text.
 */
function placement(svg: string): number[] {
  return GROUP.exec(svg)?.slice(1).map(Number) ?? []
}

/**
 * Brings the prototype's full logo into the port's form, on top of
 * {@link normalise}: the port writes the lettering's colour in hex and
 * leaves out the empty paths of spaces.
 */
function normaliseFull(svg: string, idPrefix: RegExp): string {
  return normalise(svg, idPrefix)
    .replace(/rgb\((\d+),(\d+),(\d+)\)/g, (_, ...channels: string[]) =>
      channels
        .slice(0, 3)
        .reduce((hex, c) => hex + Number(c).toString(16).padStart(2, '0'), '#'),
    )
    .replace(/<path transform="[^"]*" d=""\/>/g, '')
    .replace(GROUP, '<g transform=""')
}

describe.each(manifest.recipes)('%s, full logo', (name) => {
  const svg = generateLogo(recipe(name), { variant: 'full', idPrefix: 'test' })
  const reference = baseline(`${name}.full.svg`)

  it('draws exactly what the prototype drew', () => {
    expect(normaliseFull(svg, /test-(\d+|clip)/g)).toBe(
      normaliseFull(reference, /main(\d+|clip)/g),
    )
  })

  it('places the lettering as the prototype did', () => {
    const mine = placement(svg)
    const theirs = placement(reference)
    expect(mine).toHaveLength(theirs.length)
    // Relative, so that the scale, which can be as small as 0.02, is held
    // as tightly as the translations: single precision is good to about
    // 1e-7 of each value.
    theirs.forEach((value, i) => {
      expect(Math.abs(mine[i]! - value), `placement[${i}]`).toBeLessThanOrEqual(
        PLACEMENT_TOLERANCE * Math.abs(value),
      )
    })
  })

  it('fits the viewBox as the browser did', () => {
    expectViewBox(svg, reference)
  })

  it('rasterises like the baseline', () => {
    const png = baselinePng(`${name}.full.png`)
    const rendered = rasterise(svg, png.width, png.height)
    expect(difference(rendered, png)).toBeLessThan(TOLERANCE)
  })
})

describe('the wordmark', () => {
  const plumage = getPreset('plumage')
  const bird = { minX: 0, minY: 0, maxX: 500, maxY: 400 }

  it('uses the glyphs embedded in the prototype', () => {
    const prototype = readFileSync(
      join(import.meta.dirname, '../../../prototype/index.html'),
      'utf8',
    )
    const start = prototype.indexOf('const glyphs=') + 'const glyphs='.length
    const end = prototype.indexOf(']}, lines=[', start) + 2
    const theirs = JSON.parse(prototype.slice(start, end)) as Record<
      string,
      [number, string]
    >
    expect(Object.fromEntries(GLYPHS)).toEqual(theirs)
    expect(GLYPHS.size).toBe(95)
  })

  it('is left out for a blank name', () => {
    for (const name of ['', '   ', '\t\n']) {
      const blank = { ...plumage, name }
      expect(layoutWordmark(blank, bird)).toBeNull()
      expect(generateLogo(blank)).toBe(generateLogo(blank, { variant: 'bird' }))
    }
  })

  it('trims the name', () => {
    const trimmed = layoutWordmark({ ...plumage, name: 'jay' }, bird)
    expect(layoutWordmark({ ...plumage, name: '  jay \n' }, bird)).toEqual(
      trimmed,
    )
  })

  it('draws unsupported characters as a question mark', () => {
    const glyphs = (name: string) =>
      layoutWordmark({ ...plumage, name }, bird)?.glyphs
    expect(glyphs('aé☕')).toEqual(glyphs('a??'))
    // A character outside the BMP is one character, not two.
    expect(glyphs('a🐦')).toEqual(glyphs('a?'))
  })

  it('advances by each glyph plus the tracking', () => {
    const name = 'Ab c'
    const wordmark = layoutWordmark(
      { ...plumage, name, letterSpacing: -30 },
      bird,
    )!
    const advances = [...name].map((c) => GLYPHS.get(c)![0] - 30)
    expect(wordmark.width).toBe(advances.reduce((a, b) => a + b))
    // The space draws nothing, so it has no path.
    expect(wordmark.glyphs.map((g) => g.offset)).toEqual([
      0,
      advances[0],
      advances[0]! + advances[1]! + advances[2]!,
    ])
  })

  it('is centred under the bird and, at the preset tracking, no wider', () => {
    for (const name of ['a', 'featherweight songbirds and more!']) {
      const wordmark = layoutWordmark({ ...plumage, name }, bird)!
      expect(wordmark.x).toBe(250)
      expect(wordmark.size).toBeLessThanOrEqual(0.124)
      expect(wordmark.width * wordmark.size).toBeLessThanOrEqual(500 + 1e-9)
      expect(wordmark.bounds.minX).toBeGreaterThanOrEqual(0)
      expect(wordmark.bounds.maxX).toBeLessThanOrEqual(500)
      expect(wordmark.bounds.minY).toBeGreaterThan(bird.maxY)
    }
  })

  it('takes its weight and a darker colour from the recipe', () => {
    const wordmark = layoutWordmark(
      { ...plumage, name: 'a', color: '#ff7914', letterWeight: 45 },
      bird,
    )!
    expect(wordmark.strokeWidth).toBe(45)
    // 255, 121 and 20, each times 0.44 and rounded.
    expect(wordmark.color).toBe('#703509')
  })

  it('extends the viewBox below descenders', () => {
    const box = (name: string) =>
      viewBox(generateLogo({ ...plumage, name: name }))
    const [, y, , height] = box('ace') as [number, number, number, number]
    const [, y2, , height2] = box('gjp') as [number, number, number, number]
    expect(y2).toBe(y)
    expect(height2).toBeGreaterThan(height)
  })
})
