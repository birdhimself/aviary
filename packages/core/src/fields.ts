/** The adjustable fields of a recipe, in the order of the prototype's `v` array. */
export const FIELD_KEYS = [
  'bodyThickness',
  'tailLength',
  'tailFluffiness',
  'wingSpan',
  'wingAngle',
  'headAngle',
  'shading',
  'letterWeight',
  'letterSpacing',
] as const

export type FieldKey = (typeof FIELD_KEYS)[number]

/**
 * How a field's value is measured: a percentage of the preset's shape, an
 * angle in degrees, or units of the glyph outlines (1000 per em).
 */
export type FieldUnit = 'percent' | 'degrees' | 'glyphUnits'

export interface Field {
  readonly key: FieldKey
  readonly label: string
  /** The editor section the field belongs to. */
  readonly group: 'shape' | 'finish'
  readonly unit: FieldUnit
  /** Short suffix for displaying a value, such as `%`; empty for glyph units. */
  readonly suffix: string
  readonly min: number
  readonly max: number
  readonly step: number
}

const field = (
  key: FieldKey,
  label: string,
  group: Field['group'],
  unit: FieldUnit,
  min: number,
  max: number,
): Field =>
  // Frozen, like FIELDS itself: checkField reads the bounds from here.
  Object.freeze({
    key,
    label,
    group,
    unit,
    suffix: { percent: '%', degrees: '°', glyphUnits: '' }[unit],
    min,
    max,
    step: 1,
  })

/**
 * Every field with its bounds, in the order of {@link FIELD_KEYS}. The
 * defaults depend on the preset: see `getPreset`.
 */
export const FIELDS: readonly Field[] = Object.freeze([
  field('bodyThickness', 'Body thickness', 'shape', 'percent', 70, 140),
  field('tailLength', 'Tail length', 'shape', 'percent', 55, 125),
  field('tailFluffiness', 'Tail fluffiness', 'shape', 'percent', 50, 150),
  field('wingSpan', 'Wing span', 'shape', 'percent', 75, 125),
  field('wingAngle', 'Wing angle', 'shape', 'degrees', -15, 15),
  field('headAngle', 'Head angle', 'shape', 'degrees', -20, 20),
  field('shading', 'Shading', 'finish', 'percent', 0, 130),
  field('letterWeight', 'Letter weight', 'finish', 'glyphUnits', 0, 45),
  field('letterSpacing', 'Letter spacing', 'finish', 'glyphUnits', -30, 120),
])
