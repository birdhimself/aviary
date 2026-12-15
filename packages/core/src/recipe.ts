import { FIELDS, type FieldKey } from './fields.ts'
import { isPresetId, PRESET_IDS, type PresetId } from './presets.ts'

/** The only recipe format this version reads and writes. */
export const SCHEMA_VERSION = 1

/** A complete, validated description of one logo. */
export type Recipe = {
  schemaVersion: typeof SCHEMA_VERSION
  /** The preset the editor resets to. Every value below is stored explicitly. */
  preset: PresetId
  /** The wordmark. Empty for no lettering. */
  name: string
  /** Six-digit hex colour, lowercase, such as `#00df76`. */
  color: string
} & Record<FieldKey, number>

/** A recipe that cannot be read. The message says what to fix. */
export class RecipeError extends Error {
  override name = 'RecipeError'
}

const HEX_COLOR = /^#[0-9a-f]{6}$/i

/**
 * Shows a value in an error message. Never throws, so that a value JSON
 * cannot hold, such as a bigint or a circular object, still gets a
 * RecipeError rather than a TypeError.
 */
function showValue(value: unknown): string {
  try {
    return JSON.stringify(value) ?? 'undefined'
  } catch {
    return `a ${typeof value}`
  }
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function checkName(value: unknown): string {
  if (typeof value !== 'string') {
    throw new RecipeError('"name" must be a string; use "" for no lettering.')
  }
  return value
}

export function checkColor(value: unknown): string {
  if (typeof value !== 'string' || !HEX_COLOR.test(value)) {
    throw new RecipeError(
      `"color" must be a six-digit hex colour such as "#00df76", not ${showValue(value)}.`,
    )
  }
  return value.toLowerCase()
}

/** Checks one field's value against its bounds. */
export function checkField(key: FieldKey, value: unknown): number {
  const field = FIELDS.find((f) => f.key === key)
  if (!field) throw new RecipeError(`Unknown field "${key}".`)
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new RecipeError(
      `"${key}" must be a number from ${field.min} to ${field.max}, not ${showValue(value)}.`,
    )
  }
  if (value < field.min || value > field.max) {
    throw new RecipeError(
      `"${key}" is ${value}, outside its range of ${field.min} to ${field.max}.`,
    )
  }
  return value
}

/**
 * Validates a parsed recipe in the current format and returns a clean copy
 * that holds only the recipe's own fields, with the colour in lowercase.
 */
export function validateRecipe(value: unknown): Recipe {
  if (!isRecord(value)) throw new RecipeError('A recipe must be a JSON object.')
  if (value.schemaVersion !== SCHEMA_VERSION) {
    throw new RecipeError(
      typeof value.schemaVersion === 'number' &&
        value.schemaVersion > SCHEMA_VERSION
        ? `This recipe uses schema version ${value.schemaVersion}, but this version of Aviary reads only version ${SCHEMA_VERSION}. Update Aviary to open it.`
        : `Unsupported schema version ${showValue(value.schemaVersion)}: Aviary reads recipes with "schemaVersion": ${SCHEMA_VERSION}.`,
    )
  }
  if (!isPresetId(value.preset)) {
    throw new RecipeError(
      `"preset" must be one of ${PRESET_IDS.map((id) => `"${id}"`).join(', ')}, not ${showValue(value.preset)}.`,
    )
  }
  const recipe = {
    schemaVersion: SCHEMA_VERSION,
    preset: value.preset,
    name: checkName(value.name),
    color: checkColor(value.color),
  } as Recipe
  for (const { key } of FIELDS) recipe[key] = checkField(key, value[key])
  return recipe
}

/** Writes a recipe as JSON, with its fields in a fixed order. */
export function serializeRecipe(recipe: Recipe): string {
  const clean = validateRecipe(recipe)
  return JSON.stringify(clean, null, 2) + '\n'
}
