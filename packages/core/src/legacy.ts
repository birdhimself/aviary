import { FIELDS } from './fields.ts'
import { PRESET_IDS } from './presets.ts'
import {
  checkColor,
  checkField,
  checkName,
  isRecord,
  RecipeError,
  SCHEMA_VERSION,
  type Recipe,
} from './recipe.ts'

/** A settings file as the prototype (Plumage Studio) saved it. */
export interface LegacyRecipe {
  name: string
  color: string
  /** Index into `PRESET_IDS`: 0 plumage, 1 starling, 2 dovecote. */
  preset?: number
  /** The field values, in the order of `FIELD_KEYS`. */
  v: number[]
}

/**
 * Whether a parsed file looks like a prototype settings file: an object
 * with a "v" key and no "schemaVersion". A damaged "v" counts too, so that
 * the importer says what is wrong with it.
 */
export function isLegacyRecipe(value: unknown): boolean {
  return isRecord(value) && !('schemaVersion' in value) && 'v' in value
}

/**
 * Converts a prototype settings file into a current recipe. It accepts what
 * the prototype accepted: a missing or unknown preset index falls back to
 * plumage, as it did there.
 */
export function importLegacyRecipe(value: unknown): Recipe {
  if (!isRecord(value) || !Array.isArray(value.v)) {
    throw new RecipeError(
      'A Plumage Studio settings file must be a JSON object with a "v" array.',
    )
  }
  const v: unknown[] = value.v
  if (v.length !== FIELDS.length) {
    throw new RecipeError(
      `The "v" array of a Plumage Studio settings file must hold ${FIELDS.length} values, not ${v.length}.`,
    )
  }
  const index = value.preset
  const preset =
    typeof index === 'number' && Number.isInteger(index)
      ? (PRESET_IDS[index] ?? PRESET_IDS[0])
      : PRESET_IDS[0]
  const recipe = {
    schemaVersion: SCHEMA_VERSION,
    preset,
    name: checkName(value.name),
    color: checkColor(value.color),
  } as Recipe
  FIELDS.forEach(({ key }, i) => (recipe[key] = checkField(key, v[i])))
  return recipe
}
