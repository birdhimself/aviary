<script setup lang="ts">
import { generateLogo, getPreset } from '@aviary/core'

const emit = defineEmits<{ reset: []; export: [] }>()

const brand = generateLogo(getPreset('plumage'), {
  variant: 'bird',
  idPrefix: 'brand',
})
</script>

<template>
  <header
    class="flex h-15 items-center gap-2 border-b border-default px-3 md:h-17.5 md:gap-3 md:px-6"
  >
    <!-- eslint-disable-next-line vue/no-v-html -- core's own SVG output -->
    <span class="brand block h-10 w-9" aria-hidden="true" v-html="brand" />
    <h1 class="text-lg font-bold tracking-tight md:text-xl">
      Aviary <span class="font-normal text-muted max-md:hidden">Studio</span>
    </h1>
    <div class="ms-auto flex items-center gap-2">
      <UColorModeButton />
      <UButton
        color="neutral"
        variant="ghost"
        icon="i-lucide-rotate-ccw"
        label="Reset"
        @click="emit('reset')"
      />
      <UButton
        icon="i-lucide-download"
        label="Export SVG"
        @click="emit('export')"
      />
    </div>
  </header>
</template>

<style scoped>
.brand :deep(svg) {
  width: 100%;
  height: 100%;
}
</style>
