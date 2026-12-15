<script setup lang="ts">
import type { LogoVariant } from '../composables/logo'
import {
  CANVASES,
  FOCUSES,
  type Canvas,
  type Focus,
  type Viewport,
} from '../composables/viewport'
import LogoPreview from './LogoPreview.vue'

const props = defineProps<{ svg: string; viewport: Viewport }>()
const variant = defineModel<LogoVariant>('variant', { required: true })

const variants: { label: string; value: LogoVariant }[] = [
  { label: 'Full logo', value: 'full' },
  { label: 'Bird only', value: 'bird' },
]

/** Shows a variant, undoing zoom and pan, as the prototype does even for the shown one. */
function showVariant(next: LogoVariant) {
  variant.value = next
  props.viewport.fit()
}

const focuses = Object.entries(FOCUSES).map(([value, { label }]) => ({
  value: value as Focus,
  label,
}))
const canvases = Object.entries(CANVASES) as [
  Canvas,
  (typeof CANVASES)[Canvas],
][]
</script>

<template>
  <div class="flex min-h-0 flex-1 flex-col gap-2 md:gap-4">
    <div class="flex items-center gap-2">
      <UFieldGroup aria-label="Variant">
        <UButton
          v-for="item in variants"
          :key="item.value"
          :label="item.label"
          size="sm"
          :color="variant === item.value ? 'primary' : 'neutral'"
          :variant="variant === item.value ? 'soft' : 'outline'"
          :aria-pressed="variant === item.value"
          @click="showVariant(item.value)"
        />
      </UFieldGroup>
      <USelect
        :model-value="viewport.focus.value"
        :items="focuses"
        aria-label="Inspect detail"
        size="sm"
        class="ms-auto w-36"
        @update:model-value="viewport.inspect($event as Focus)"
      />
    </div>
    <LogoPreview :svg="svg" :viewport="viewport" />
    <div class="flex items-center gap-1.5 md:gap-2">
      <UButton
        color="neutral"
        variant="outline"
        icon="i-lucide-minus"
        aria-label="Zoom out"
        @click="viewport.zoomOut()"
      />
      <UButton
        color="neutral"
        variant="outline"
        class="w-16 justify-center tabular-nums"
        aria-label="Reset zoom and pan"
        :label="`${Math.round(viewport.scale.value * 100)}%`"
        @click="viewport.fit()"
      />
      <UButton
        color="neutral"
        variant="outline"
        icon="i-lucide-plus"
        aria-label="Zoom in"
        @click="viewport.zoomIn()"
      />
      <span class="text-xs text-muted max-md:hidden">Drag to pan</span>
      <span class="ms-auto text-sm">Canvas</span>
      <button
        v-for="[key, canvas] in canvases"
        :key="key"
        type="button"
        :aria-label="canvas.label"
        :title="canvas.label"
        :aria-pressed="viewport.canvas.value === key"
        class="size-6 cursor-pointer rounded-full border-2 border-bg ring-1 ring-accented aria-pressed:outline-2 aria-pressed:outline-offset-1 aria-pressed:outline-inverted"
        :style="{ background: canvas.background }"
        @click="viewport.setCanvas(key)"
      />
    </div>
  </div>
</template>
