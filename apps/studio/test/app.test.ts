import { FIELDS, generateLogo, getPreset, type Recipe } from '@aviary/core'
import ui from '@nuxt/ui/vue-plugin'
import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import App from '../src/App.vue'

function mountApp() {
  return mount(App, { global: { plugins: [ui] }, attachTo: document.body })
}

const stage = () => document.querySelector('[data-testid="stage"] svg')!

/** Checks that the preview shows exactly what core draws for the recipe. */
function expectPreview(recipe: Recipe) {
  const svg = generateLogo(recipe, { idPrefix: 'preview' })
  expect(stage().outerHTML).toBe(
    new DOMParser().parseFromString(svg, 'image/svg+xml').documentElement
      .outerHTML,
  )
}

afterEach(() => {
  document.body.innerHTML = ''
})

function button(name: string) {
  const found = [...document.querySelectorAll('button')].find(
    (el) => el.textContent?.trim() === name,
  )
  if (!found) throw new Error(`No button "${name}"`)
  return found
}

describe('Studio', () => {
  it('previews generateLogo for the current recipe', async () => {
    const app = mountApp()
    await flushPromises()
    expectPreview(getPreset('plumage'))
    app.unmount()
  })

  it('updates the preview as the name changes', async () => {
    const app = mountApp()
    const name = document.querySelector<HTMLInputElement>(
      'input[aria-label="Logo name"]',
    )!
    name.value = 'aviary'
    name.dispatchEvent(new Event('input'))
    await flushPromises()
    expectPreview({ ...getPreset('plumage'), name: 'aviary' })
    app.unmount()
  })

  it('builds a labelled slider for every field and applies its changes', async () => {
    const app = mountApp()
    await flushPromises()
    const sliders = document.querySelectorAll('[role="slider"]')
    expect(
      [...sliders].map((el) => el.getAttribute('aria-labelledby')),
    ).toEqual(FIELDS.map((field) => `${field.key}-label`))
    const wing = document.querySelector<HTMLElement>(
      '[role="slider"][aria-labelledby="wingAngle-label"]',
    )!
    for (let press = 0; press < 2; press++) {
      wing.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }),
      )
      await flushPromises()
    }
    await flushPromises()
    expect(wing.getAttribute('aria-valuenow')).toBe('2')
    expect(document.body.textContent).toContain('Wing angle2°')
    expectPreview({ ...getPreset('plumage'), wingAngle: 2 })
    app.unmount()
  })

  it('switches presets at once while nothing is edited', async () => {
    const app = mountApp()
    button('starling').click()
    await flushPromises()
    expect(document.body.textContent).not.toContain('Discard your changes?')
    expectPreview(getPreset('starling'))
    expect(
      document.querySelector('input[aria-label="Logo name"]'),
    ).toHaveProperty('value', 'starling')
    app.unmount()
  })

  it('asks before a preset discards edits, and keeps them on cancel', async () => {
    const app = mountApp()
    const name = document.querySelector<HTMLInputElement>(
      'input[aria-label="Logo name"]',
    )!
    name.value = 'aviary'
    name.dispatchEvent(new Event('input'))
    await flushPromises()

    button('dovecote').click()
    await flushPromises()
    expect(document.body.textContent).toContain('Discard your changes?')
    button('Keep editing').click()
    await flushPromises()
    expect(name.value).toBe('aviary')

    button('dovecote').click()
    await flushPromises()
    button('Start from dovecote').click()
    await flushPromises()
    expect(name.value).toBe('dovecote')
    expectPreview(getPreset('dovecote'))
    app.unmount()
  })

  it('resets to the current preset, asking first when edited', async () => {
    const app = mountApp()
    const hex = document.querySelector<HTMLInputElement>(
      'input[aria-label="Hex colour"]',
    )!
    hex.value = '#9744ed'
    hex.dispatchEvent(new Event('input'))
    // A browser renders between typing and committing.
    await flushPromises()
    hex.dispatchEvent(new Event('change'))
    await flushPromises()
    expectPreview({ ...getPreset('plumage'), color: '#9744ed' })

    button('Reset').click()
    await flushPromises()
    button('Start from plumage').click()
    await flushPromises()
    expect(hex.value).toBe('#00df76')
    expectPreview(getPreset('plumage'))
    app.unmount()
  })

  it('reverts an invalid hex colour', async () => {
    const app = mountApp()
    const hex = document.querySelector<HTMLInputElement>(
      'input[aria-label="Hex colour"]',
    )!
    hex.value = '#12'
    hex.dispatchEvent(new Event('input'))
    // A browser renders between typing and committing.
    await flushPromises()
    hex.dispatchEvent(new Event('change'))
    await flushPromises()
    expect(hex.value).toBe('#00df76')
    app.unmount()
  })
})
