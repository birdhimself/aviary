import type { FieldKey } from './fields.ts'
import type { Recipe } from './recipe.ts'

/** The presets, in the order the prototype numbered them (0, 1, 2). */
export const PRESET_IDS = ['plumage', 'starling', 'dovecote'] as const

export type PresetId = (typeof PRESET_IDS)[number]

type Values = Record<FieldKey, number>

/** Values every preset shares. */
const FINISH = { shading: 100, letterWeight: 23, letterSpacing: 14 }

/** The prototype's presets, unchanged: the baseline fixtures depend on them. */
const PRESETS: Record<PresetId, { color: string; values: Values }> = {
  plumage: {
    color: '#00df76',
    values: {
      bodyThickness: 100,
      tailLength: 100,
      tailFluffiness: 100,
      wingSpan: 100,
      wingAngle: 0,
      headAngle: 0,
      ...FINISH,
    },
  },
  starling: {
    color: '#00b9d1',
    values: {
      bodyThickness: 76,
      tailLength: 91,
      tailFluffiness: 57,
      wingSpan: 108,
      wingAngle: -10,
      headAngle: -9,
      ...FINISH,
    },
  },
  dovecote: {
    color: '#ff7914',
    values: {
      bodyThickness: 132,
      tailLength: 61,
      tailFluffiness: 143,
      wingSpan: 94,
      wingAngle: 8,
      headAngle: 7,
      ...FINISH,
    },
  },
}

export function isPresetId(value: unknown): value is PresetId {
  return (PRESET_IDS as readonly unknown[]).includes(value)
}

/**
 * Returns a new recipe with the preset's shape, colour and finish, named
 * after the preset.
 */
export function getPreset(id: PresetId): Recipe {
  // Checked against PRESET_IDS, not PRESETS, so that keys inherited from
  // Object.prototype such as "toString" are not taken for presets.
  if (!isPresetId(id)) throw new RangeError(`Unknown preset "${String(id)}".`)
  const preset = PRESETS[id]
  return {
    schemaVersion: 1,
    preset: id,
    name: id,
    color: preset.color,
    ...preset.values,
  }
}
