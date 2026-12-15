<script setup lang="ts">
import {
  generateLogo,
  getPreset,
  PRESET_IDS,
  type PresetId,
} from '@aviary/core'

defineProps<{ current: PresetId }>()
const emit = defineEmits<{ select: [id: PresetId] }>()

const presets = PRESET_IDS.map((id) => ({
  id,
  svg: generateLogo(getPreset(id), {
    variant: 'bird',
    idPrefix: `preset-${id}`,
  }),
}))
</script>

<template>
  <div class="grid grid-cols-3 gap-2">
    <UButton
      v-for="preset in presets"
      :key="preset.id"
      :color="preset.id === current ? 'primary' : 'neutral'"
      :variant="preset.id === current ? 'soft' : 'outline'"
      :aria-pressed="preset.id === current"
      class="flex-col gap-1.5 py-2 text-xs capitalize"
      @click="emit('select', preset.id)"
    >
      <!-- eslint-disable-next-line vue/no-v-html -- core's own SVG output -->
      <span class="thumb block h-14 w-13" v-html="preset.svg" />
      {{ preset.id }}
    </UButton>
  </div>
</template>

<style scoped>
.thumb :deep(svg) {
  width: 100%;
  height: 100%;
}
</style>
