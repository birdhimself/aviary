<script setup lang="ts">
import { ref, watch } from 'vue'
import { PALETTE, useEditor } from '../composables/editor'

const { recipe, setName, setColor } = useEditor()

// The hex field keeps what is typed until it is committed, as in the
// prototype: an invalid value then reverts to the current colour.
const hex = ref(recipe.value.color)
watch(
  () => recipe.value.color,
  (color) => (hex.value = color),
)

function commitHex() {
  if (!setColor(hex.value.trim())) hex.value = recipe.value.color
}
</script>

<template>
  <div class="space-y-4">
    <UInput
      :model-value="recipe.name"
      aria-label="Logo name"
      :maxlength="24"
      class="w-full"
      @update:model-value="setName(String($event))"
    />
    <div class="flex flex-wrap items-center gap-2.5">
      <button
        v-for="color in PALETTE"
        :key="color"
        type="button"
        :title="color"
        :aria-label="`Colour ${color}`"
        :aria-pressed="recipe.color === color"
        class="size-6 cursor-pointer rounded-full border-2 border-bg ring-1 ring-accented aria-pressed:outline-2 aria-pressed:outline-offset-1 aria-pressed:outline-inverted"
        :style="{ background: color }"
        @click="setColor(color)"
      />
      <input
        type="color"
        aria-label="Custom colour"
        :value="recipe.color"
        class="h-7 w-8 cursor-pointer border-0 bg-transparent p-0"
        @input="setColor(($event.target as HTMLInputElement).value)"
      />
      <UInput
        v-model="hex"
        aria-label="Hex colour"
        :maxlength="7"
        size="sm"
        class="w-24 font-mono"
        @change="commitHex"
        @keydown.enter="commitHex"
      />
    </div>
  </div>
</template>
