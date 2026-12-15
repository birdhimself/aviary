export interface Box {
  minX: number
  minY: number
  maxX: number
  maxY: number
}

export const EMPTY_BOX: Box = Object.freeze({
  minX: Infinity,
  minY: Infinity,
  maxX: -Infinity,
  maxY: -Infinity,
})

export function union(a: Box, b: Box): Box {
  return {
    minX: Math.min(a.minX, b.minX),
    minY: Math.min(a.minY, b.minY),
    maxX: Math.max(a.maxX, b.maxX),
    maxY: Math.max(a.maxY, b.maxY),
  }
}

/** One coordinate of a quadratic or cubic Bézier curve's points. */
type Curve =
  readonly [number, number, number] | readonly [number, number, number, number]

/**
 * Parameters in (0, 1) where one coordinate of a Bézier curve has an
 * extremum: the roots of its derivative.
 */
function extrema(p: Curve): number[] {
  if (p.length === 3) {
    const [a, b, c] = p
    const denominator = a - 2 * b + c
    return denominator ? [(a - b) / denominator] : []
  }
  const [a, b, c, d] = p
  // B'(t) / 3 = A t² + B t + C
  const A = -a + 3 * b - 3 * c + d
  const B = 2 * (a - 2 * b + c)
  const C = b - a
  if (Math.abs(A) < 1e-12) return B ? [-C / B] : []
  const discriminant = B * B - 4 * A * C
  if (discriminant < 0) return []
  const root = Math.sqrt(discriminant)
  return [(-B + root) / (2 * A), (-B - root) / (2 * A)]
}

/** The value of a Bézier curve's coordinate at `t`. */
function at(p: Curve, t: number): number {
  const u = 1 - t
  if (p.length === 3) {
    const [a, b, c] = p
    return u * u * a + 2 * u * t * b + t * t * c
  }
  const [a, b, c, d] = p
  return u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * d
}

const ARGUMENTS: Record<string, number> = {
  M: 2,
  L: 2,
  H: 1,
  V: 1,
  Q: 4,
  C: 6,
  Z: 0,
}

/**
 * The exact bounding box of a path's geometry, curve extrema included.
 * Supports the absolute commands the bird and the glyphs use: M, L, H, V,
 * Q, C and Z, with implicit repetition.
 */
export function pathBounds(d: string): Box {
  const tokens = d.match(/[A-Za-z]|-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/g) ?? []
  let box = { ...EMPTY_BOX }
  const include = (x: number, y: number): void => {
    box = union(box, { minX: x, minY: y, maxX: x, maxY: y })
  }
  let x = 0
  let y = 0
  let startX = 0
  let startY = 0
  let command = ''
  let i = 0
  const number = (): number => {
    const value = Number(tokens[i++])
    if (!Number.isFinite(value)) throw new Error(`Invalid number in path: ${d}`)
    return value
  }
  while (i < tokens.length) {
    const token = tokens[i] ?? ''
    if (/[A-Za-z]/.test(token)) {
      command = token
      i++
    }
    const count = ARGUMENTS[command]
    if (count === undefined) {
      throw new Error(`Unsupported path command "${command}"`)
    }
    if (command === 'Z') {
      x = startX
      y = startY
      // Z takes no arguments, so a number after it is an error, not a repeat.
      command = ''
      continue
    }
    const args = Array.from({ length: count }, number)
    if (command === 'H' || command === 'V') {
      if (command === 'H') x = args[0] as number
      else y = args[0] as number
      include(x, y)
      continue
    }
    if (command === 'M' || command === 'L') {
      ;[x, y] = args as [number, number]
      if (command === 'M') {
        ;[startX, startY] = [x, y]
        command = 'L'
      }
      include(x, y)
      continue
    }
    const xs = [x, ...args.filter((_, j) => j % 2 === 0)] as unknown as Curve
    const ys = [y, ...args.filter((_, j) => j % 2 === 1)] as unknown as Curve
    for (const t of extrema(xs)) {
      if (t > 0 && t < 1) include(at(xs, t), y)
    }
    for (const t of extrema(ys)) {
      if (t > 0 && t < 1) include(x, at(ys, t))
    }
    x = at(xs, 1)
    y = at(ys, 1)
    include(x, y)
  }
  return box
}
