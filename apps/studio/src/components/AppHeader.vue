<script setup lang="ts">
import brand from '../assets/aviary-bird.svg'

const emit = defineEmits<{ reset: []; export: [] }>()
</script>

<template>
  <header
    class="flex h-15 items-center gap-2 border-b border-default px-3 md:h-17.5 md:gap-3 md:px-6"
  >
    <img :src="brand" alt="" class="h-10 w-9 object-contain" />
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
