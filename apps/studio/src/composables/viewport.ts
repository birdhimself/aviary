import { computed, ref } from 'vue'

/** The details the preview can zoom in on, in the bird's coordinates. */
export const FOCUSES = {
  fit: { label: 'Fit to view', centre: undefined },
  tail: { label: 'Tail join', centre: [279, 329] },
  wing: { label: 'Wing join', centre: [355, 242] },
  head: { label: 'Head', centre: [453, 162] },
} as const satisfies Record<
  string,
  { label: string; centre: readonly [number, number] | undefined }
>

export type Focus = keyof typeof FOCUSES

/** The side of the square a detail is shown in, as in the prototype. */
const FOCUS_SIZE = 180

export const CANVASES = {
  white: { label: 'White canvas', background: '#ffffff' },
  dark: { label: 'Dark canvas', background: '#19221f' },
  grid: {
    label: 'Transparency grid',
    background:
      'repeating-conic-gradient(#ddd 0 25%, #fff 0 50%) 0 0 / 16px 16px',
  },
} as const

export type Canvas = keyof typeof CANVASES

export const MIN_SCALE = 0.5
export const MAX_SCALE = 12
const ZOOM_STEP = 1.4

/**
 * How the preview is viewed. None of it is part of the recipe, and none of
 * it changes the exported file.
 */
export function createViewport() {
  const scale = ref(1)
  const x = ref(0)
  const y = ref(0)
  const focus = ref<Focus>('fit')
  const canvas = ref<Canvas>('white')

  /** Undoes zoom and pan. */
  function fit() {
    scale.value = 1
    x.value = 0
    y.value = 0
  }

  return {
    scale,
    x,
    y,
    focus,
    canvas,
    fit,
    zoomIn() {
      scale.value = Math.min(MAX_SCALE, scale.value * ZOOM_STEP)
    },
    zoomOut() {
      scale.value = Math.max(MIN_SCALE, scale.value / ZOOM_STEP)
    },
    setCanvas(next: Canvas) {
      canvas.value = next
    },
    panBy(dx: number, dy: number) {
      x.value += dx
      y.value += dy
    },
    /** Shows a detail, or the whole logo, from the start. */
    inspect(next: Focus) {
      focus.value = next
      fit()
    },
    /** The CSS transform for zoom and pan. */
    transform: computed(
      () => `translate(${x.value}px, ${y.value}px) scale(${scale.value})`,
    ),
    /** The viewBox that shows the focused detail, or undefined for the whole logo. */
    focusBox: computed(() => {
      const centre = FOCUSES[focus.value].centre
      if (!centre) return undefined
      const half = FOCUS_SIZE / 2
      return [centre[0] - half, centre[1] - half, FOCUS_SIZE, FOCUS_SIZE].join(
        ' ',
      )
    }),
  }
}

export type Viewport = ReturnType<typeof createViewport>
