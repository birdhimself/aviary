import { clamp, type Point } from './geometry.ts'
import { outline } from './outline.ts'

/** A gradient stop: a lightness, optionally with an opacity. */
export type Stop = number | readonly [lightness: number, opacity: number]

/**
 * One paint layer: a path template in base coordinates, filled with a
 * linear gradient from `from` to `to` through evenly spaced stops.
 */
export interface Layer {
  readonly template: string
  readonly from: Point
  readonly to: Point
  readonly stops: readonly Stop[]
}

const layer = (
  template: string,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  ...stops: Stop[]
): Layer =>
  Object.freeze({
    template,
    from: [x1, y1] as Point,
    to: [x2, y2] as Point,
    stops,
  })

/**
 * The prototype's layers, in painting order, unchanged. Every layer is
 * clipped to the silhouette, the first one.
 */
export const LAYERS: readonly Layer[] = Object.freeze([
  // The whole bird.
  layer(outline(1, 39), 342, 385, 455, 185, 10, 15, 32, 49),
  // One continuous field through all three roots. Only the belly needs a
  // dividing curve.
  layer(
    'M261 425' +
      outline(12, 24) +
      'Q342 263 364 251Q389 234 414 215Q444 190 469 158C445 308 272 289 261 425',
    65,
    510,
    445,
    178,
    15,
    37,
    42,
    37,
    49,
    60,
    72,
  ),
  // Feather-specific lighting fades to zero before the common root.
  layer(
    'M261 425' + outline(12, 15) + 'L300 308L340 280L337 336L261 425',
    163,
    504,
    261,
    405,
    [11, 1],
    [27, 0.9],
    [34, 0.5],
    [38, 0],
  ),
  layer(
    'M279 317' + outline(20, 23) + 'L310 277L310 330',
    17,
    476,
    271,
    323,
    [19, 1],
    [44, 1],
    [50, 1],
    [47, 0.7],
    [42, 0],
  ),
  // The wing feathers, from the lowest up.
  layer(
    'M322 274' + outline(25, 28) + 'Q365 236 391 234Q368 251 322 274',
    155,
    264,
    346,
    252,
    21,
    26,
    10,
  ),
  layer(
    'M341 243' + outline(29, 32) + 'L338 212L365 248Q349 247 341 243',
    129,
    210,
    315,
    226,
    28,
    34,
    11,
  ),
  layer(
    'M313 220' + outline(33, 37) + 'L302 169L333 227Q322 223 313 220',
    147,
    137,
    284,
    226,
    48,
    38,
    12,
  ),
  layer(
    'M295 187' + outline(38, 39) + outline(2, 3) + 'L318 205Q304 193 295 187',
    97,
    18,
    291,
    186,
    53,
    43,
    35,
    16,
  ),
  layer(
    'M97 6C135 118 216 109 274 140L249 111Q231 103 213.5 95.48C171.3 76.3 129 57.7 97 6',
    103,
    16,
    268,
    138,
    52,
    75,
    54,
  ),
  // The head.
  layer(
    'M372 200' +
      outline(5, 7) +
      'Q494 142 469 158Q444 190 414 215Q389 211 372 200',
    371,
    203,
    520,
    132,
    44,
    51,
    45,
    13,
  ),
  layer(
    'M372 200' + outline(5, 6) + 'C426 140 429 191 372 200',
    395,
    202,
    460,
    119,
    51,
    76,
  ),
  // The shoulder.
  layer(
    'M213.5 95.48C315 169 281 229 364 251Q392 238 414 215Q390 211 372 200L360 180L291 105L213.5 95.48',
    302,
    157,
    353,
    252,
    52,
    42,
    22,
  ),
  layer(
    'M213.5 95.48C314 165 331 249 414 215Q390 211 372 200L360 180L291 105L213.5 95.48',
    246,
    110,
    374,
    223,
    78,
    67,
    50,
  ),
])

/** The silhouette, which also clips every layer. */
export const SILHOUETTE = outline(1, 39)

/**
 * Returns the prototype's `ink()`: the colour for a layer lightness, tinted
 * by the recipe's colour and scaled by its shading. The prototype wrote an
 * `hsl()` colour; this converts it to the same colour in hex, rounded to
 * 8 bits per channel as browsers do, because not every SVG renderer reads
 * fractional space-separated `hsl()`.
 */
export function createInk(
  color: string,
  shading: number,
): (l: number) => string {
  const channel = (i: number): number =>
    parseInt(color.slice(1 + 2 * i, 3 + 2 * i), 16) / 255
  const [r, g, b] = [channel(0), channel(1), channel(2)]
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const d = max - min
  const hue = !d
    ? 0
    : 60 *
      (max === r ? (g - b) / d : max === g ? 2 + (b - r) / d : 4 + (r - g) / d)
  const saturation = max ? (d / max) * 100 : 0

  return (l) => {
    const lightness = clamp(
      47 + ((l - 47) * shading) / 100 + (max - 0.88) * 20,
      4,
      94,
    )
    return hslToHex(hue + (l - 42) * 0.28, saturation, lightness)
  }
}

/** CSS Color 4's HSL to sRGB conversion, rounded to a hex colour. */
export function hslToHex(h: number, s: number, l: number): string {
  const hue = ((h % 360) + 360) % 360
  const sat = clamp(s / 100)
  const light = clamp(l / 100)
  const channel = (n: number): string => {
    const k = (n + hue / 30) % 12
    const a = sat * Math.min(light, 1 - light)
    const value = light - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))
    return Math.round(value * 255)
      .toString(16)
      .padStart(2, '0')
  }
  return `#${channel(0)}${channel(8)}${channel(4)}`
}
