import { importLegacyRecipe, isLegacyRecipe } from './legacy.ts'
import { RecipeError, validateRecipe, type Recipe } from './recipe.ts'

/**
 * Reads a recipe file: the current format, or a settings file saved by the
 * prototype, which is converted. Throws a {@link RecipeError} whose message
 * says what is wrong.
 */
export function parseRecipe(json: string): Recipe {
  let value: unknown
  try {
    value = JSON.parse(json)
  } catch {
    throw new RecipeError('This file is not valid JSON, so it is not a recipe.')
  }
  return isLegacyRecipe(value)
    ? importLegacyRecipe(value)
    : validateRecipe(value)
}
