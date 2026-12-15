import { buildBird, serializeBird } from './bird/render.ts'
import { union } from './bounds.ts'
import { validateRecipe, type Recipe } from './recipe.ts'
import { layoutWordmark, serializeWordmark } from './wordmark/layout.ts'

export interface LogoOptions {
  /**
   * What to draw: `full`, the default, is the bird with the recipe's name
   * underneath; `bird` is the bird alone. A blank name draws the bird
   * alone either way.
   */
  variant?: 'full' | 'bird'
  /**
   * Starts every ID in the SVG, so that several SVGs inline on one page
   * keep their gradient and clip references apart. Letters, digits, `-`
   * and `_`, starting with a letter. Defaults to `aviary`.
   */
  idPrefix?: string
}

/** Space around the artwork in the viewBox, in the bird's units. */
export const PADDING = 10

const ID_PREFIX = /^[A-Za-z][\w-]*$/

const format = (n: number): string => String(+n.toFixed(3))

/**
 * Renders a recipe as a complete, standalone SVG document: a transparent
 * background and a viewBox fitted to the artwork plus {@link PADDING}.
 * The output depends only on its arguments.
 */
export function generateLogo(
  recipe: Recipe,
  options: LogoOptions = {},
): string {
  const { variant = 'full', idPrefix = 'aviary' } = options
  if (variant !== 'full' && variant !== 'bird') {
    throw new RangeError(`Unsupported logo variant "${String(variant)}".`)
  }
  if (!ID_PREFIX.test(idPrefix)) {
    throw new RangeError(
      `Invalid idPrefix "${idPrefix}": use letters, digits, "-" and "_", starting with a letter.`,
    )
  }
  const valid = validateRecipe(recipe)
  const bird = buildBird(valid)
  const wordmark =
    variant === 'full' ? layoutWordmark(valid, bird.bounds) : null
  const { minX, minY, maxX, maxY } = wordmark
    ? union(bird.bounds, wordmark.bounds)
    : bird.bounds
  const viewBox = [
    minX - PADDING,
    minY - PADDING,
    maxX - minX + 2 * PADDING,
    maxY - minY + 2 * PADDING,
  ]
    .map(format)
    .join(' ')
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}">` +
    serializeBird(bird, idPrefix) +
    (wordmark ? serializeWordmark(wordmark) : '') +
    '</svg>'
  )
}
