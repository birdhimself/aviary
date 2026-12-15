import type { Recipe } from '../recipe.ts'

export type Point = [number, number]

export const clamp = (v: number, min = 0, max = 1): number =>
  Math.min(max, Math.max(min, v))

/**
 * The recipe's shape as a deformation of the base outline, ported from the
 * prototype's `map()`, `smooth()` and shoulder controls. The arithmetic is
 * kept as it was, operation for operation, so that the output matches the
 * prototype's to the last digit.
 */
export interface Geometry {
  /** Moves a point of the base outline to where this recipe puts it. */
  map(x: number, y: number): Point
  /**
   * Maps every coordinate pair of a path template. Control points that
   * must stay tangent across a knot, or end on the shoulder curve, come
   * from the shared table, so the silhouette and every shading layer that
   * reuses a point bend identically.
   */
  path(template: string): string
}

const key = (x: number, y: number): string => `${Number(x)},${Number(y)}`

/** Knots whose neighbouring control points stay collinear after mapping. */
const SMOOTH_KNOTS: readonly [Point, Point, Point][] = [
  [
    [474.2, 186],
    [464.81, 227.5],
    [453.1, 265],
  ],
  [
    [437.5, 308.7],
    [367, 341],
    [336.3, 353.9],
  ],
  [
    [316.9, 358.9],
    [301.5, 369.46],
    [286.7, 379.2],
  ],
  [
    [274.5, 394],
    [261, 425],
    [239.9, 474.2],
  ],
  [
    [235, 363],
    [281, 309],
    [301.1, 290.7],
  ],
]

/** The shoulder curve, a cubic Bézier, in base coordinates. */
const SHOULDER: readonly [Point, Point, Point, Point] = [
  [213.5, 95.48],
  [315, 169],
  [281, 229],
  [364, 251],
]

/**
 * Points where the negative spaces between wing feathers end, with their
 * parameter on the shoulder curve, so that each gap stops on the curve
 * even after the wing rotates.
 */
const SHOULDER_STOPS: readonly [number, number, number][] = [
  [295, 187, 0.5],
  [307, 212, 0.66],
  [313, 220, 0.72],
  [341, 243, 0.89],
]

export function createGeometry(recipe: Recipe): Geometry {
  const body = recipe.bodyThickness
  const len = recipe.tailLength
  const fluff = recipe.tailFluffiness
  const span = recipe.wingSpan
  const wing = recipe.wingAngle
  const head = recipe.headAngle

  function map(x: number, y: number): Point {
    let a = 0
    let cx = 0
    let cy = 0
    // The tail stretches and fans out from its root.
    if (y >= 300 && x < 320) {
      const t = clamp((y - x + 22) / 155) * clamp((320 - x) / 55)
      const u = (len / 100 - 1) * t
      const f = (fluff / 100 - 1) * t
      const off = (x + y - 577) * f * 0.47
      return [x + (x - 280) * u + off, y + (y - 317) * u + off]
    }
    // The wing rotates about the shoulder and stretches with its span.
    if (x < 342 && y < 300) {
      const t = clamp((342 - x) / 130) * clamp((300 - y) / 53)
      a = wing * t
      cx = 330
      cy = 225
      x += (x - cx) * (span / 100 - 1) * t
    }
    // The head turns about the neck.
    if (x > 389 && y < 220) {
      a = head * clamp((x - 389) / 65)
      cx = 418
      cy = 191
    }
    a *= Math.PI / 180
    const X = cx + (x - cx) * Math.cos(a) - (y - cy) * Math.sin(a)
    const Y = cy + (x - cx) * Math.sin(a) + (y - cy) * Math.cos(a)
    // The belly thickens towards the chest.
    const w =
      (body - 100) * 0.73 * clamp((y - 217) / 88) * clamp((x - 320) / 80)
    return [X + w * 0.64, Y + w]
  }

  const controls = new Map<string, Point>()

  const length = (u: Point, v: Point): number =>
    Math.hypot(u[0] - v[0], u[1] - v[1])
  for (const [previous, knot, next] of SMOOTH_KNOTS) {
    const a = map(...previous)
    const p = map(...knot)
    const b = map(...next)
    const axis: Point = [
      (b[0] - a[0]) / length(a, b),
      (b[1] - a[1]) / length(a, b),
    ]
    for (const [raw, pt, sign] of [
      [previous, a, -1],
      [next, b, 1],
    ] as const) {
      controls.set(key(...raw), [
        p[0] + sign * axis[0] * length(pt, p),
        p[1] + sign * axis[1] * length(pt, p),
      ])
    }
  }

  const [s0, s1, s2, s3] = SHOULDER.map((p) => map(...p)) as [
    Point,
    Point,
    Point,
    Point,
  ]
  for (const [x, y, t] of SHOULDER_STOPS) {
    const u = 1 - t
    const [w0, w1, w2, w3] = [u ** 3, 3 * t * u * u, 3 * t * t * u, t ** 3]
    // Summed from 0 in this order, as the prototype's reduce() did.
    const coordinate = (j: 0 | 1): number =>
      0 + s0[j] * w0 + s1[j] * w1 + s2[j] * w2 + s3[j] * w3
    controls.set(key(x, y), [coordinate(0), coordinate(1)])
  }

  const path = (template: string): string =>
    template.replace(/([\d.]+) ([\d.]+)/g, (_, x: string, y: string) =>
      (controls.get(key(+x, +y)) ?? map(+x, +y))
        .map((v) => +v.toFixed(3))
        .join(' '),
    )

  return { map, path }
}
