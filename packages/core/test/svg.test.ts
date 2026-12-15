import { DOMParser, type Element } from '@xmldom/xmldom'
import { describe, expect, it } from 'vitest'
import { pathBounds } from '../src/bounds.ts'
import { hslToHex } from '../src/bird/shading.ts'
import {
  FIELDS,
  generateLogo,
  getPreset,
  PADDING,
  PRESET_IDS,
  RecipeError,
  type Recipe,
} from '../src/index.ts'
import { manifest, recipe } from './baseline.ts'

const NUMBER = /^-?\d+(\.\d+)?(e-?\d+)?$/

/** Fails unless the SVG parses, every number is finite and every reference resolves. */
function checkSvg(svg: string, idPrefix: string): void {
  expect(svg).not.toMatch(/NaN|Infinity|undefined/)
  const errors: string[] = []
  const document = new DOMParser({
    onError: (level, message) => {
      if (level !== 'warning') errors.push(message)
    },
  }).parseFromString(svg, 'image/svg+xml')
  expect(errors).toEqual([])

  const elements = [...document.getElementsByTagName('*')] as Element[]
  const ids = elements
    .map((e) => e.getAttribute('id'))
    .filter((id) => id !== null)
  expect(new Set(ids).size).toBe(ids.length)
  for (const id of ids) expect(id.startsWith(`${idPrefix}-`)).toBe(true)

  for (const element of elements) {
    for (const attribute of [...element.attributes]) {
      const { name, value } = attribute
      for (const [, ref] of value.matchAll(/url\(#([^)]+)\)/g)) {
        expect(ids, `${name}="${value}"`).toContain(ref)
      }
      if (['x1', 'y1', 'x2', 'y2', 'offset', 'stop-opacity'].includes(name)) {
        expect(value, name).toMatch(NUMBER)
      }
      if (name === 'viewBox') {
        const box = value.split(' ')
        expect(box).toHaveLength(4)
        for (const n of box) expect(n, name).toMatch(NUMBER)
      }
      if (name === 'd') {
        for (const n of value.match(/[^A-Za-z ]+/g) ?? [])
          expect(n, name).toMatch(NUMBER)
      }
      if (
        ['stop-color', 'fill', 'stroke'].includes(name) &&
        !/^url/.test(value)
      ) {
        expect(value, name).toMatch(/^#[0-9a-f]{6}$/)
      }
      if (name === 'stroke-width') expect(value, name).toMatch(NUMBER)
      if (name === 'transform') {
        expect(value, name).toMatch(
          /^((translate|scale)\(-?[\d.e-]+ -?[\d.e-]+\) ?)+$/,
        )
        for (const n of value.match(/-?[\d.]+(e-?\d+)?/g) ?? [])
          expect(n, name).toMatch(NUMBER)
      }
    }
  }
}

/** A small deterministic generator, so a failing recipe can be reproduced. */
function random(seed: number): () => number {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 2 ** 32
    return seed / 2 ** 32
  }
}

describe('generated SVG', () => {
  it.each(manifest.recipes)('is well-formed for %s', (name) => {
    checkSvg(generateLogo(recipe(name), { idPrefix: 'fixture' }), 'fixture')
  })

  it('is well-formed across the whole range of every field', () => {
    const next = random(1)
    for (let i = 0; i < 200; i++) {
      const fuzzed: Recipe = {
        ...getPreset(PRESET_IDS[i % 3]!),
        name: Array.from({ length: Math.floor(next() * 30) }, () =>
          String.fromCodePoint(
            next() < 0.9
              ? 32 + Math.floor(next() * 95)
              : Math.floor(next() * 0x1ffff),
          ),
        ).join(''),
        color: `#${Math.floor(next() * 0xffffff)
          .toString(16)
          .padStart(6, '0')}`,
      }
      for (const { key, min, max } of FIELDS) {
        // A quarter of the values sit exactly on a bound.
        const r = next()
        fuzzed[key] =
          r < 0.125 ? min : r < 0.25 ? max : min + next() * (max - min)
      }
      checkSvg(generateLogo(fuzzed, { idPrefix: 'fuzz' }), 'fuzz')
    }
  })

  it('handles black, white and grey', () => {
    for (const color of ['#000000', '#ffffff', '#808080']) {
      checkSvg(generateLogo({ ...getPreset('starling'), color }), 'aviary')
    }
  })

  it('keeps the IDs of differently prefixed SVGs apart', () => {
    const ids = (svg: string): string[] =>
      [...svg.matchAll(/id="([^"]+)"/g)].map((m) => m[1]!)
    const a = ids(generateLogo(getPreset('plumage'), { idPrefix: 'a' }))
    const b = ids(generateLogo(getPreset('plumage'), { idPrefix: 'a1' }))
    expect(a.filter((id) => b.includes(id))).toEqual([])
  })

  it('is deterministic', () => {
    const recipe = getPreset('dovecote')
    expect(generateLogo(recipe)).toBe(generateLogo(structuredClone(recipe)))
  })

  it('pads the bird in its viewBox', () => {
    const svg = generateLogo(getPreset('plumage'), { variant: 'bird' })
    const [x, y, width, height] = /viewBox="([^"]+)"/
      .exec(svg)![1]!
      .split(' ')
      .map(Number) as [number, number, number, number]
    const art = pathBounds(/<clipPath[^>]*><path d="([^"]+)"/.exec(svg)![1]!)
    expect(art.minX - x).toBeCloseTo(PADDING, 2)
    expect(art.minY - y).toBeCloseTo(PADDING, 2)
    expect(x + width - art.maxX).toBeCloseTo(PADDING, 2)
    expect(y + height - art.maxY).toBeCloseTo(PADDING, 2)
  })

  it('has no background and no fixed size', () => {
    const svg = generateLogo(getPreset('plumage'))
    expect(svg).toMatch(
      /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="[^"]+">/,
    )
    expect(svg).not.toMatch(/<rect|\swidth=|\sheight=/)
  })
})

describe('generateLogo', () => {
  it('validates the recipe', () => {
    expect(() =>
      generateLogo({ ...getPreset('plumage'), wingAngle: 90 }),
    ).toThrow(RecipeError)
  })

  it.each(['', '1abc', 'a b', 'a"b', 'é'])(
    'rejects the idPrefix %j',
    (idPrefix) => {
      expect(() => generateLogo(getPreset('plumage'), { idPrefix })).toThrow(
        /Invalid idPrefix/,
      )
    },
  )

  it('rejects variants it does not know', () => {
    expect(() =>
      generateLogo(getPreset('plumage'), { variant: 'mono' as 'bird' }),
    ).toThrow(/Unsupported logo variant "mono"/)
  })

  it('draws the full logo by default', () => {
    const recipe = getPreset('plumage')
    expect(generateLogo(recipe)).toBe(generateLogo(recipe, { variant: 'full' }))
    expect(generateLogo(recipe)).not.toBe(
      generateLogo(recipe, { variant: 'bird' }),
    )
  })
})

describe('pathBounds', () => {
  it('covers lines', () => {
    expect(pathBounds('M1 2L5 -3L-4 0Z')).toEqual({
      minX: -4,
      minY: -3,
      maxX: 5,
      maxY: 2,
    })
  })

  it('finds the extremum inside a cubic curve', () => {
    // Peaks at t = 0.5, y = 7.5, beyond both end points.
    const box = pathBounds('M0 0C0 10 10 10 10 0')
    expect(box.maxY).toBeCloseTo(7.5, 10)
    expect(box).toMatchObject({ minX: 0, minY: 0, maxX: 10 })
  })

  it('finds the extremum inside a quadratic curve', () => {
    expect(pathBounds('M0 0Q5 10 10 0').maxY).toBeCloseTo(5, 10)
  })

  it('ignores control points outside the curve', () => {
    expect(pathBounds('M0 0C-10 0 20 0 10 0')).toMatchObject({
      minY: 0,
      maxY: 0,
    })
    expect(pathBounds('M0 0C-10 0 20 0 10 0').minX).toBeGreaterThan(-10)
  })

  it('reads implicitly repeated commands and exponents', () => {
    expect(pathBounds('M0 0L1 1 2 3e1')).toMatchObject({ maxX: 2, maxY: 30 })
  })

  it('reads horizontal and vertical lines', () => {
    expect(pathBounds('M1 1H-4V7 8H2Z')).toEqual({
      minX: -4,
      minY: 1,
      maxX: 2,
      maxY: 8,
    })
  })

  it('rejects numbers after Z instead of looping', () => {
    expect(() => pathBounds('M0 0Z5 5')).toThrow(/Unsupported path command ""/)
  })

  it('rejects commands it does not support', () => {
    expect(() => pathBounds('M0 0A1 1 0 0 1 2 2')).toThrow(
      /Unsupported path command "A"/,
    )
  })
})

describe('hslToHex', () => {
  it.each([
    [0, 100, 50, '#ff0000'],
    [120, 100, 25, '#008000'],
    [240, 100, 50, '#0000ff'],
    [-120, 100, 50, '#0000ff'],
    [480, 100, 50, '#00ff00'],
    [0, 0, 50, '#808080'],
    [200, 50, 100, '#ffffff'],
    [200, 50, 0, '#000000'],
  ])('converts hsl(%d %d%% %d%%) to %s', (h, s, l, hex) => {
    expect(hslToHex(h, s, l)).toBe(hex)
  })

  // Colours from the baseline, with the values Chromium computed for them.
  // The baseline comparison converts its hsl() with hslToHex itself, so
  // only these check the conversion against the browser.
  it.each([
    [-10.784175824175824, 76.47058823529413, 61.06666666666667, '#e8506b'],
    [146.14887892376683, 100, 21.890196078431373, '#007031'],
    [156.78887892376682, 100, 46.89019607843137, '#00ef93'],
    [196.96995215311006, 100, 76.7921568627451, '#89deff'],
    [35.86723404255319, 92.15686274509804, 80.4, '#fbd69f'],
  ])('converts hsl(%d %d%% %d%%) to %s as Chromium does', (h, s, l, hex) => {
    expect(hslToHex(h, s, l)).toBe(hex)
  })
})
