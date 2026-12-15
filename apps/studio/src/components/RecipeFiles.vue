<script setup lang="ts">
import { parseRecipe, type Recipe } from '@aviary/core'
import { ref } from 'vue'

const emit = defineEmits<{ save: []; load: [recipe: Recipe] }>()
const input = ref<HTMLInputElement>()
const error = ref<string>()

async function read(event: Event) {
  const target = event.target as HTMLInputElement
  const file = target.files?.[0]
  // Cleared, so that choosing the same file again loads it again.
  target.value = ''
  if (!file) return
  try {
    // Accepts both schema version 1 and the prototype's settings files.
    emit('load', parseRecipe(await file.text()))
    error.value = undefined
  } catch (cause) {
    error.value = `${file.name}: ${cause instanceof Error ? cause.message : String(cause)}`
  }
}
</script>

<template>
  <div class="space-y-3">
    <div class="flex gap-2">
      <UButton
        color="neutral"
        variant="outline"
        icon="i-lucide-save"
        label="Save settings"
        @click="emit('save')"
      />
      <UButton
        color="neutral"
        variant="outline"
        icon="i-lucide-folder-open"
        label="Load settings"
        @click="input?.click()"
      />
      <input
        ref="input"
        type="file"
        accept=".json,application/json"
        hidden
        data-testid="settings-file"
        @change="read"
      />
    </div>
    <UAlert
      v-if="error"
      color="error"
      variant="subtle"
      icon="i-lucide-circle-alert"
      title="These settings could not be loaded"
      :description="error"
      close
      role="alert"
      @update:open="error = undefined"
    />
  </div>
</template>
