<script setup lang="ts">
import { computed } from 'vue'
import { CANVASES, type Viewport } from '../composables/viewport'

const props = defineProps<{
  /** The logo exactly as it is exported. */
  svg: string
  viewport: Viewport
}>()

// Inspecting a detail only changes the viewBox of what is shown: the file
// keeps the whole logo.
const shown = computed(() => {
  const box = props.viewport.focusBox.value
  return box
    ? props.svg.replace(/viewBox="[^"]*"/, `viewBox="${box}"`)
    : props.svg
})

// The last position of each pointer that drags. Panning follows the change
// in clientX and clientY, which, unlike movementX and movementY, are CSS
// pixels for touch and on scaled displays alike.
const pointers = new Map<number, { x: number; y: number }>()

function grab(event: PointerEvent) {
  ;(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId)
  pointers.set(event.pointerId, { x: event.clientX, y: event.clientY })
}

function drag(event: PointerEvent) {
  const stage = event.currentTarget as HTMLElement
  const last = pointers.get(event.pointerId)
  if (!last || !stage.hasPointerCapture(event.pointerId)) return
  props.viewport.panBy(event.clientX - last.x, event.clientY - last.y)
  pointers.set(event.pointerId, { x: event.clientX, y: event.clientY })
}

function release(event: PointerEvent) {
  pointers.delete(event.pointerId)
}
</script>

<template>
  <div
    class="relative grid flex-1 cursor-grab touch-none place-items-center overflow-hidden rounded-xl border border-default active:cursor-grabbing"
    :style="{ background: CANVASES[viewport.canvas.value].background }"
    data-testid="stage"
    @pointerdown="grab"
    @pointermove="drag"
    @lostpointercapture="release"
  >
    <!-- eslint-disable vue/no-v-html -- core's own SVG output -->
    <div
      class="logo absolute inset-[5%]"
      :style="{ transform: viewport.transform.value }"
      v-html="shown"
    />
    <!-- eslint-enable vue/no-v-html -->
  </div>
</template>

<style scoped>
.logo :deep(svg) {
  width: 100%;
  height: 100%;
}
</style>
