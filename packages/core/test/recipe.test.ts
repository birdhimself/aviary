import { describe, expect, it } from 'vitest'
import {
  FIELD_KEYS,
  FIELDS,
  getPreset,
  parseRecipe,
  PRESET_IDS,
  RecipeError,
  serializeRecipe,
  validateRecipe,
  type FieldKey,
  type Recipe,
} from '../src/index.ts'

const recipe = (changes: Record<string, unknown> = {}): string =>
  JSON.stringify({ ...getPreset('plumage'), ...changes })

const without = (key: string): string =>
  JSON.stringify(
    Object.fromEntries(
      Object.entries(getPreset('plumage')).filter(([k]) => k !== key),
    ),
  )

const rejects = (json: string, message: RegExp): void => {
  expect(() => parseRecipe(json)).toThrow(RecipeError)
  expect(() => parseRecipe(json)).toThrow(message)
}

describe('fields', () => {
  // The ranges and units of docs/migration.md, in the prototype's order.
  const documented: [FieldKey, number, number, string][] = [
    ['bodyThickness', 70, 140, 'percent'],
    ['tailLength', 55, 125, 'percent'],
    ['tailFluffiness', 50, 150, 'percent'],
    ['wingSpan', 75, 125, 'percent'],
    ['wingAngle', -15, 15, 'degrees'],
    ['headAngle', -20, 20, 'degrees'],
    ['shading', 0, 130, 'percent'],
    ['letterWeight', 0, 45, 'glyphUnits'],
    ['letterSpacing', -30, 120, 'glyphUnits'],
  ]

  it('match the documented ranges, units and order', () => {
    expect(FIELDS.map((f) => [f.key, f.min, f.max, f.unit])).toEqual(documented)
    expect(FIELDS.map((f) => f.key)).toEqual(FIELD_KEYS)
  })

  it('group the shape and finish controls as the prototype did', () => {
    expect(FIELDS.filter((f) => f.group === 'shape')).toHaveLength(6)
    expect(FIELDS.slice(6).every((f) => f.group === 'finish')).toBe(true)
  })

  describe.each(FIELDS.map((f) => [f.key, f] as const))('%s', (key, field) => {
    it.each([field.min, field.max, (field.min + field.max) / 2])(
      'accepts %d',
      (value) => {
        expect(parseRecipe(recipe({ [key]: value }))[key]).toBe(value)
      },
    )

    it.each([
      field.min - 1,
      field.min - 0.001,
      field.max + 0.001,
      field.max + 1,
    ])('rejects %d as out of range', (value) =>
      rejects(recipe({ [key]: value }), new RegExp(`"${key}" is .*outside`)),
    )

    it.each([null, '100', true, [100]])('rejects %j as not a number', (value) =>
      rejects(
        recipe({ [key]: value }),
        new RegExp(`"${key}" must be a number`),
      ),
    )

    it('rejects a missing value', () => {
      rejects(without(key), new RegExp(`"${key}" must be a number`))
    })
  })

  it('rejects non-finite numbers', () => {
    // JSON has no NaN or Infinity, so they only reach validateRecipe directly.
    for (const value of [Number.NaN, Infinity, -Infinity]) {
      expect(() =>
        validateRecipe({ ...getPreset('plumage'), shading: value }),
      ).toThrow(/"shading" must be a number/)
    }
  })
})

describe('values JSON cannot hold', () => {
  it('get a RecipeError, not a TypeError from the message', () => {
    const circular: Record<string, unknown> = {}
    circular.self = circular
    for (const changes of [
      { shading: 10n },
      { color: circular },
      { preset: 1n },
      { schemaVersion: circular },
    ]) {
      expect(() =>
        validateRecipe({ ...getPreset('plumage'), ...changes }),
      ).toThrow(RecipeError)
    }
  })
})

describe('colour', () => {
  it.each(['#00df76', '#00DF76', '#AbCdEf'])('accepts %s', (color) => {
    expect(parseRecipe(recipe({ color })).color).toBe(color.toLowerCase())
  })

  it.each(['00df76', '#0df', '#00df7', '#00df760', '#00df7g', 'green', '', 7])(
    'rejects %j',
    (color) => rejects(recipe({ color }), /"color" must be a six-digit hex/),
  )
})

describe('schema version', () => {
  it('rejects a newer version and says to update', () =>
    rejects(recipe({ schemaVersion: 2 }), /version 2.*Update Aviary/))

  it.each([0, '1', null])('rejects %j', (schemaVersion) =>
    rejects(recipe({ schemaVersion }), /Unsupported schema version/),
  )

  it('rejects a missing version on a file that is not a legacy recipe', () => {
    rejects(without('schemaVersion'), /Unsupported schema version undefined/)
  })
})

describe('recipe', () => {
  it.each([
    ['not JSON', '{', /not valid JSON/],
    ['an array', '[]', /must be a JSON object/],
    ['null', 'null', /must be a JSON object/],
    [
      'an unknown preset',
      recipe({ preset: 'robin' }),
      /"preset" must be one of/,
    ],
    ['a preset index', recipe({ preset: 0 }), /"preset" must be one of/],
    [
      'a name that is not a string',
      recipe({ name: 7 }),
      /"name" must be a string/,
    ],
  ])('rejects %s', (_, json, message) => rejects(json, message))

  it('accepts an empty name', () => {
    expect(parseRecipe(recipe({ name: '' })).name).toBe('')
  })

  it('drops fields it does not know', () => {
    expect(parseRecipe(recipe({ extra: true }))).toEqual(getPreset('plumage'))
  })

  it('survives serialisation unchanged', () => {
    const edited: Recipe = {
      ...getPreset('dovecote'),
      name: 'aviary',
      color: '#9744ed',
      tailFluffiness: 120,
      headAngle: -5,
    }
    expect(parseRecipe(serializeRecipe(edited))).toEqual(edited)
  })

  it('serialises with a fixed field order', () => {
    const shuffled = Object.fromEntries(
      Object.entries(getPreset('starling')).reverse(),
    ) as Recipe
    expect(serializeRecipe(shuffled)).toBe(
      serializeRecipe(getPreset('starling')),
    )
    expect(Object.keys(JSON.parse(serializeRecipe(shuffled)))).toEqual([
      'schemaVersion',
      'preset',
      'name',
      'color',
      ...FIELD_KEYS,
    ])
  })
})

describe('presets', () => {
  it('match the prototype', () => {
    expect(PRESET_IDS).toEqual(['plumage', 'starling', 'dovecote'])
    const values = (id: (typeof PRESET_IDS)[number]): number[] => {
      const preset = getPreset(id)
      return FIELD_KEYS.map((key) => preset[key])
    }
    expect(values('plumage')).toEqual([100, 100, 100, 100, 0, 0, 100, 23, 14])
    expect(values('starling')).toEqual([76, 91, 57, 108, -10, -9, 100, 23, 14])
    expect(values('dovecote')).toEqual([132, 61, 143, 94, 8, 7, 100, 23, 14])
    expect(PRESET_IDS.map((id) => getPreset(id).color)).toEqual([
      '#00df76',
      '#00b9d1',
      '#ff7914',
    ])
  })

  it.each(PRESET_IDS)('%s is a valid recipe named after itself', (id) => {
    const preset = getPreset(id)
    expect(validateRecipe(preset)).toEqual(preset)
    expect(preset).toMatchObject({ schemaVersion: 1, preset: id, name: id })
  })

  it('returns a new object each time', () => {
    const preset = getPreset('plumage')
    preset.bodyThickness = 70
    expect(getPreset('plumage').bodyThickness).toBe(100)
  })

  it.each(['robin', 'toString', '__proto__', 'constructor'])(
    'rejects the unknown preset %s',
    (id) => {
      expect(() => getPreset(id as never)).toThrow(/Unknown preset/)
    },
  )
})
