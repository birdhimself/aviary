<script setup lang="ts">
import type { PresetId } from '@aviary/core'
import { ref } from 'vue'
import AppHeader from './components/AppHeader.vue'
import FieldControls from './components/FieldControls.vue'
import IdentityControls from './components/IdentityControls.vue'
import LogoPreview from './components/LogoPreview.vue'
import PresetPicker from './components/PresetPicker.vue'
import { createEditor, provideEditor } from './composables/editor'

const editor = createEditor()
provideEditor(editor)
const { recipe, isEdited, applyPreset } = editor

// Switching presets replaces the whole design, so ask first when that would
// discard edits. The preset outlives the dialog's open state, so that the
// dialog keeps naming it while it animates closed.
const pendingPreset = ref<PresetId>()
const confirming = ref(false)

function selectPreset(id: PresetId) {
  if (isEdited.value) {
    pendingPreset.value = id
    confirming.value = true
  } else applyPreset(id)
}

function confirmPreset() {
  if (pendingPreset.value) applyPreset(pendingPreset.value)
  confirming.value = false
}
</script>

<template>
  <UApp>
    <div class="flex min-h-dvh flex-col md:h-dvh">
      <AppHeader @reset="selectPreset(recipe.preset)" />
      <main class="md:grid md:min-h-0 md:flex-1 md:grid-cols-[1fr_340px]">
        <article
          class="sticky top-0 z-10 flex h-[54dvh] min-w-0 flex-col bg-muted p-2 md:static md:h-auto md:p-6"
        >
          <LogoPreview :recipe="recipe" />
        </article>
        <aside
          class="space-y-6 overflow-auto p-4 md:border-s md:border-default md:p-6"
        >
          <section>
            <h2 class="mb-4 text-sm font-semibold">Starting point</h2>
            <PresetPicker :current="recipe.preset" @select="selectPreset" />
          </section>
          <USeparator />
          <section>
            <h2 class="mb-4 text-sm font-semibold">Identity</h2>
            <IdentityControls />
          </section>
          <USeparator />
          <section>
            <h2 class="mb-4 text-sm font-semibold">Shape</h2>
            <FieldControls group="shape" />
          </section>
          <USeparator />
          <section>
            <h2 class="mb-4 text-sm font-semibold">Finish</h2>
            <FieldControls group="finish" />
          </section>
        </aside>
      </main>
    </div>

    <UModal
      v-model:open="confirming"
      title="Discard your changes?"
      :description="`Starting from ${pendingPreset} replaces the name, colour and every setting of the current design.`"
    >
      <template #footer>
        <div class="flex w-full justify-end gap-2">
          <UButton
            color="neutral"
            variant="outline"
            label="Keep editing"
            @click="confirming = false"
          />
          <UButton
            color="error"
            :label="`Start from ${pendingPreset}`"
            @click="confirmPreset"
          />
        </div>
      </template>
    </UModal>
  </UApp>
</template>
