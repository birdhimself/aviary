import { getPreset } from '@aviary/core'
import { describe, expect, it } from 'vitest'
import { fileName } from '../src/files'
import {
  createViewport,
  MAX_SCALE,
  MIN_SCALE,
} from '../src/composables/viewport'

describe('createViewport', () => {
  it('zooms in steps of 1.4 within its limits', () => {
    const viewport = createViewport()
    viewport.zoomIn()
    expect(viewport.scale.value).toBeCloseTo(1.4)
    for (let i = 0; i < 20; i++) viewport.zoomIn()
    expect(viewport.scale.value).toBe(MAX_SCALE)
    for (let i = 0; i < 40; i++) viewport.zoomOut()
    expect(viewport.scale.value).toBe(MIN_SCALE)
  })

  it('pans and fits', () => {
    const viewport = createViewport()
    viewport.zoomIn()
    viewport.panBy(10, -4)
    viewport.panBy(5, 1)
    expect(viewport.transform.value).toBe('translate(15px, -3px) scale(1.4)')
    viewport.fit()
    expect(viewport.transform.value).toBe('translate(0px, 0px) scale(1)')
  })

  it('shows a 180-unit square around an inspected detail, from the start', () => {
    const viewport = createViewport()
    expect(viewport.focusBox.value).toBeUndefined()
    viewport.zoomIn()
    viewport.inspect('tail')
    expect(viewport.focusBox.value).toBe('189 239 180 180')
    expect(viewport.scale.value).toBe(1)
    viewport.inspect('wing')
    expect(viewport.focusBox.value).toBe('265 152 180 180')
    viewport.inspect('head')
    expect(viewport.focusBox.value).toBe('363 72 180 180')
    viewport.inspect('fit')
    expect(viewport.focusBox.value).toBeUndefined()
  })
})

describe('fileName', () => {
  const named = (name: string) => ({ ...getPreset('plumage'), name })

  it('keeps letters, digits, underscores and hyphens', () => {
    expect(fileName(named('My bird_2-x!'), '.svg')).toBe('Mybird_2-x.svg')
  })

  it('falls back to "logo"', () => {
    expect(fileName(named(' ?! '), '-bird.svg')).toBe('logo-bird.svg')
    expect(fileName(named(''), '.json')).toBe('logo.json')
  })
})
