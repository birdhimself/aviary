import { EMPTY_BOX, pathBounds, union, type Box } from '../bounds.ts'
import type { Recipe } from '../recipe.ts'
import { GLYPHS, type Glyph } from './glyphs.ts'

/** The prototype draws characters it has no glyph for as this one. */
const FALLBACK = GLYPHS.get('?') as Glyph

/** The largest scale from font units to the bird's units. */
const MAX_SIZE = 0.124
/** The gap between the bird and the top of the lettering's em box. */
const GAP = 35
/** The height of the em box above the baseline, in font units. */
const ASCENT = 750
/** How much of the bird's colour the lettering keeps. */
const DARKEN = 0.44

/** The name, laid out under the bird as outlined glyphs. */
export interface Wordmark {
  /** The glyphs that draw something, each at its offset along the line. */
  glyphs: { offset: number; d: string }[]
  /** The advance of the whole line, tracking after each glyph included. */
  width: number
  /** Where the middle of the baseline sits, in the bird's units. */
  x: number
  y: number
  /** Font units to the bird's units. */
  size: number
  /** Fill and stroke. */
  color: string
  strokeWidth: number
  /** The bounds of the glyphs' geometry, without the stroke. */
  bounds: Box
}

/** Each outline's bounds in font units, measured once rather than per use. */
const INK = new Map<string, Box>()

function inkOf(d: string): Box {
  let box = INK.get(d)
  if (!box) {
    box = pathBounds(d)
    INK.set(d, box)
  }
  return box
}

/** The lettering's colour: each channel of the bird's colour, darkened. */
function darken(color: string): string {
  return (
    '#' +
    [1, 3, 5]
      .map((i) =>
        Math.round(parseInt(color.slice(i, i + 2), 16) * DARKEN)
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')
  )
}

/**
 * Lays out the recipe's name under a bird with the given bounds, as the
 * prototype did: the line's advance, tracking after the last glyph
 * included, is centred on the bird and at most as wide as it, and glyphs
 * are spaced by `letterSpacing`. The outlines themselves can reach a little
 * past the bird's sides, such as with negative tracking or a glyph that
 * overhangs its advance. Returns `null` when the name is blank.
 */
export function layoutWordmark(recipe: Recipe, bird: Box): Wordmark | null {
  const text = recipe.name.trim()
  if (!text) return null
  const glyphs: Wordmark['glyphs'] = []
  let width = 0
  let ink = EMPTY_BOX
  // for…of walks code points, so a character outside the BMP is one
  // fallback glyph, not two.
  for (const character of text) {
    const [advance, d] = GLYPHS.get(character) ?? FALLBACK
    if (d) {
      glyphs.push({ offset: width, d })
      const box = inkOf(d)
      ink = union(ink, {
        minX: box.minX + width,
        minY: box.minY,
        maxX: box.maxX + width,
        maxY: box.maxY,
      })
    }
    width += advance + recipe.letterSpacing
  }
  const birdWidth = bird.maxX - bird.minX
  const x = bird.minX + birdWidth / 2
  const size = Math.min(MAX_SIZE, birdWidth / width)
  const y = bird.minY + (bird.maxY - bird.minY) + GAP + size * ASCENT
  const color = darken(recipe.color)
  // Font units point up, so the glyphs are flipped about the baseline.
  const bounds =
    ink === EMPTY_BOX
      ? ink
      : {
          minX: x + size * (ink.minX - width / 2),
          minY: y - size * ink.maxY,
          maxX: x + size * (ink.maxX - width / 2),
          maxY: y - size * ink.minY,
        }
  return {
    glyphs,
    width,
    x,
    y,
    size,
    color,
    strokeWidth: recipe.letterWeight,
    bounds,
  }
}

/** Serialises the wordmark as an SVG group of outlined glyphs. */
export function serializeWordmark(wordmark: Wordmark): string {
  const { x, y, size, width, color, strokeWidth } = wordmark
  const paths = wordmark.glyphs.map(
    ({ offset, d }) => `<path transform="translate(${offset} 0)" d="${d}"/>`,
  )
  return (
    `<g transform="translate(${x} ${y}) scale(${size} ${-size}) translate(${-width / 2} 0)" ` +
    `fill="${color}" stroke="${color}" stroke-linejoin="round" stroke-width="${strokeWidth}">` +
    paths.join('') +
    '</g>'
  )
}
