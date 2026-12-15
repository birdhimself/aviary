<script setup lang="ts">
import { generateLogo, type Recipe } from '@aviary/core'
import { computed } from 'vue'

const props = defineProps<{ recipe: Recipe }>()

// The same call the export uses, so the preview shows exactly the file.
const svg = computed(() =>
  generateLogo(props.recipe, { variant: 'full', idPrefix: 'preview' }),
)
</script>

<template>
  <div
    class="relative grid flex-1 place-items-center overflow-hidden rounded-xl border border-default bg-white"
    data-testid="stage"
  >
    <!-- eslint-disable-next-line vue/no-v-html -- core's own SVG output -->
    <div class="logo absolute inset-[5%]" v-html="svg" />
  </div>
</template>

<style scoped>
.logo :deep(svg) {
  width: 100%;
  height: 100%;
}
</style>
