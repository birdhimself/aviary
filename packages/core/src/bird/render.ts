import type { Recipe } from '../recipe.ts'
import { EMPTY_BOX, pathBounds, union, type Box } from '../bounds.ts'
import { createGeometry, type Point } from './geometry.ts'
import { createInk, LAYERS, SILHOUETTE } from './shading.ts'

/** A linear gradient in output coordinates. */
export interface Gradient {
  from: Point
  to: Point
  stops: { offset: number; color: string; opacity: number }[]
}

/** The bird as paths and gradients, before serialisation. */
export interface BirdShapes {
  /** The outline, which clips every layer. */
  silhouette: string
  /** The paint layers in order, each a path filled with its gradient. */
  layers: { d: string; gradient: Gradient }[]
  /** The bounds of what is painted: the layers, clipped to the silhouette. */
  bounds: Box
}

/** Builds the bird's paths and gradients for a recipe. */
export function buildBird(recipe: Recipe): BirdShapes {
  const { map, path } = createGeometry(recipe)
  const ink = createInk(recipe.color, recipe.shading)
  // The prototype closed every layer with an extra Z, the silhouette's
  // included; it is kept so the paths stay identical to the prototype's.
  const silhouette = path(SILHOUETTE) + 'Z'
  const layers = LAYERS.map(({ template, from, to, stops }) => ({
    d: path(template) + 'Z',
    gradient: {
      from: map(...from),
      to: map(...to),
      stops: stops.map((stop, j) => ({
        offset: j / (stops.length - 1),
        color: ink(typeof stop === 'number' ? stop : stop[0]),
        opacity: typeof stop === 'number' ? 1 : stop[1],
      })),
    },
  }))
  const painted = layers.reduce(
    (box, { d }) => union(box, pathBounds(d)),
    EMPTY_BOX,
  )
  const clip = pathBounds(silhouette)
  const bounds = {
    minX: Math.max(painted.minX, clip.minX),
    minY: Math.max(painted.minY, clip.minY),
    maxX: Math.min(painted.maxX, clip.maxX),
    maxY: Math.min(painted.maxY, clip.maxY),
  }
  return { silhouette, layers, bounds }
}

const attribute = (value: string | number): string =>
  String(value)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')

/**
 * Serialises the bird as SVG elements: gradient and clip definitions, then
 * the clipped layers. Every ID starts with `idPrefix`.
 */
export function serializeBird(bird: BirdShapes, idPrefix: string): string {
  const id = (suffix: string | number): string =>
    attribute(`${idPrefix}-${suffix}`)
  const gradients = bird.layers.map(
    ({ gradient: { from, to, stops } }, i) =>
      `<linearGradient id="${id(i)}" gradientUnits="userSpaceOnUse" x1="${from[0]}" y1="${from[1]}" x2="${to[0]}" y2="${to[1]}">` +
      stops
        .map(
          (stop) =>
            `<stop offset="${stop.offset}" stop-color="${stop.color}" stop-opacity="${stop.opacity}"/>`,
        )
        .join('') +
      '</linearGradient>',
  )
  const clip = `<clipPath id="${id('clip')}"><path d="${bird.silhouette}"/></clipPath>`
  const paths = bird.layers.map(
    ({ d }, i) => `<path fill="url(#${id(i)})" d="${d}"/>`,
  )
  return (
    `<defs>${gradients.join('')}${clip}</defs>` +
    `<g clip-path="url(#${id('clip')})">${paths.join('')}</g>`
  )
}
