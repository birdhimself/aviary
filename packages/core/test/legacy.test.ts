import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  FIELD_KEYS,
  getPreset,
  importLegacyRecipe,
  isLegacyRecipe,
  parseRecipe,
  PRESET_IDS,
  RecipeError,
  type LegacyRecipe,
} from '../src/index.ts'

const recipesDir = join(import.meta.dirname, '../../../fixtures/recipes')
const fixtures = readdirSync(recipesDir)
  .filter((file) => file.endsWith('.json'))
  .sort()

const legacy = (changes: Record<string, unknown> = {}): string =>
  JSON.stringify({
    name: 'plumage',
    color: '#00df76',
    preset: 0,
    v: [100, 100, 100, 100, 0, 0, 100, 23, 14],
    ...changes,
  })

describe('legacy importer', () => {
  it('imports the example from docs/migration.md', () => {
    const example = `{
      "name": "plumage",
      "color": "#00df76",
      "preset": 0,
      "v": [100, 100, 100, 100, 0, 0, 100, 23, 14]
    }`
    expect(parseRecipe(example)).toEqual({
      schemaVersion: 1,
      preset: 'plumage',
      name: 'plumage',
      color: '#00df76',
      bodyThickness: 100,
      tailLength: 100,
      tailFluffiness: 100,
      wingSpan: 100,
      wingAngle: 0,
      headAngle: 0,
      shading: 100,
      letterWeight: 23,
      letterSpacing: 14,
    })
  })

  it('finds every fixture recipe', () => {
    const manifest = JSON.parse(
      readFileSync(join(recipesDir, '../baseline/manifest.json'), 'utf8'),
    ) as { recipes: string[] }
    const names = fixtures.map((file) => file.replace(/\.json$/, ''))
    expect(names.sort()).toEqual([...manifest.recipes].sort())
  })

  it.each(fixtures)('imports fixtures/recipes/%s', (file) => {
    const text = readFileSync(join(recipesDir, file), 'utf8')
    const source = JSON.parse(text) as LegacyRecipe
    expect(isLegacyRecipe(source)).toBe(true)

    const recipe = parseRecipe(text)
    expect(recipe.schemaVersion).toBe(1)
    expect(recipe.preset).toBe(PRESET_IDS[source.preset ?? 0])
    expect(recipe.name).toBe(source.name)
    expect(recipe.color).toBe(source.color.toLowerCase())
    expect(FIELD_KEYS.map((key) => recipe[key])).toEqual(source.v)
  })

  it.each([
    [0, 'plumage'],
    [1, 'starling'],
    [2, 'dovecote'],
  ])('maps preset index %d to %s', (preset, id) => {
    expect(parseRecipe(legacy({ preset })).preset).toBe(id)
  })

  it.each([undefined, 3, -1, 1.5, '1', null])(
    'falls back to plumage for preset %j, as the prototype did',
    (preset) => {
      expect(parseRecipe(legacy({ preset })).preset).toBe('plumage')
    },
  )

  it('turns preset defaults into the same recipe as getPreset', () => {
    for (const [index, id] of PRESET_IDS.entries()) {
      const preset = getPreset(id)
      const v = FIELD_KEYS.map((key) => preset[key])
      expect(
        parseRecipe(
          legacy({ name: id, color: preset.color, preset: index, v }),
        ),
      ).toEqual(preset)
    }
  })

  it.each([
    ['a short v array', legacy({ v: [100, 100] }), /must hold 9 values, not 2/],
    [
      'a long v array',
      legacy({ v: Array(10).fill(0) }),
      /must hold 9 values, not 10/,
    ],
    [
      'an out-of-range value',
      legacy({ v: [69, 100, 100, 100, 0, 0, 100, 23, 14] }),
      /"bodyThickness" is 69/,
    ],
    [
      'a non-numeric value',
      legacy({ v: [100, '100', 100, 100, 0, 0, 100, 23, 14] }),
      /"tailLength" must be a number/,
    ],
    [
      'an invalid colour',
      legacy({ color: '#00df7' }),
      /"color" must be a six-digit hex/,
    ],
    ['a missing name', legacy({ name: undefined }), /"name" must be a string/],
  ])('rejects %s', (_, json, message) => {
    expect(() => parseRecipe(json)).toThrow(RecipeError)
    expect(() => parseRecipe(json)).toThrow(message)
  })

  it('does not treat a current recipe with a v array as legacy', () => {
    expect(isLegacyRecipe({ ...getPreset('plumage'), v: [] })).toBe(false)
  })

  it('reports a damaged v instead of a missing schema version', () => {
    expect(() => parseRecipe(legacy({ v: {} }))).toThrow(/"v" array/)
  })

  it('rejects a value without a v array', () => {
    expect(() => importLegacyRecipe({ name: 'x' })).toThrow(/"v" array/)
  })
})
