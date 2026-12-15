import { describe, expect, it } from 'vitest'
import { generateLogo } from '../src/index.ts'
import {
  baseline,
  baselinePng,
  closeups,
  difference,
  expectViewBox,
  manifest,
  normalise,
  rasterise,
  recipe,
  viewBox,
} from './baseline.ts'

/**
 * Raster tolerance: the share of pixels allowed to differ noticeably from
 * the baseline. The baseline was drawn by Chromium and these renders by
 * resvg, whose anti-aliasing differs along edges; identical artwork
 * differs by up to about 0.03 % of pixels, while a moved control point or
 * a wrong colour changes several percent.
 */
const TOLERANCE = 0.001

describe.each(manifest.recipes)('%s, bird only', (name) => {
  const svg = generateLogo(recipe(name), {
    variant: 'bird',
    idPrefix: 'test',
  })
  const reference = baseline(`${name}.bird.svg`)

  it('draws exactly what the prototype drew', () => {
    expect(normalise(svg, /test-(\d+|clip)/g)).toBe(
      normalise(reference, /main(\d+|clip)/g),
    )
  })

  it('fits the viewBox as the browser did', () => {
    expectViewBox(svg, reference)
  })

  it('rasterises like the baseline', () => {
    const png = baselinePng(`${name}.bird.png`)
    const rendered = rasterise(svg, png.width, png.height)
    expect(difference(rendered, png)).toBeLessThan(TOLERANCE)
  })

  it.each(closeups.renders[name] ?? [])('matches the %s close-up', (region) => {
    const [x, y] = closeups.regions[region]!
    const half = closeups.size / 2
    const cropped = svg.replace(
      /viewBox="[^"]+"/,
      `viewBox="${x - half} ${y - half} ${closeups.size} ${closeups.size}"`,
    )
    const png = baselinePng(`closeups/${name}.${region}.png`)
    const rendered = rasterise(cropped, png.width, png.height)
    expect(difference(rendered, png)).toBeLessThan(TOLERANCE)
  })
})

describe('the raster comparison', () => {
  it('notices a changed shape', () => {
    const png = baselinePng('plumage.bird.png')
    const changed = generateLogo(
      { ...recipe('plumage'), wingAngle: 4 },
      { variant: 'bird' },
    )
    const rendered = rasterise(
      changed.replace(
        /viewBox="[^"]+"/,
        `viewBox="${viewBox(baseline('plumage.bird.svg')).join(' ')}"`,
      ),
      png.width,
      png.height,
    )
    expect(difference(rendered, png)).toBeGreaterThan(TOLERANCE * 10)
  })

  it('notices a changed colour', () => {
    const png = baselinePng('plumage.bird.png')
    const rendered = rasterise(
      generateLogo(
        { ...recipe('plumage'), color: '#ff7914' },
        { variant: 'bird' },
      ),
      png.width,
      png.height,
    )
    expect(difference(rendered, png)).toBeGreaterThan(TOLERANCE * 10)
  })
})
