<script setup lang="ts">
import { serializeRecipe, type PresetId, type Recipe } from '@aviary/core'
import { ref } from 'vue'
import AppHeader from './components/AppHeader.vue'
import FieldControls from './components/FieldControls.vue'
import IdentityControls from './components/IdentityControls.vue'
import PresetPicker from './components/PresetPicker.vue'
import PreviewPanel from './components/PreviewPanel.vue'
import RecipeFiles from './components/RecipeFiles.vue'
import { createEditor, provideEditor } from './composables/editor'
import { useLogo, type LogoVariant } from './composables/logo'
import { createViewport } from './composables/viewport'
import { download, fileName } from './files'

const editor = createEditor()
provideEditor(editor)
const { recipe, isEdited } = editor
const viewport = createViewport()
const variant = ref<LogoVariant>('full')
const logo = useLogo(recipe, variant)

/**
 * Replaces the design with a preset's and undoes zoom and pan, as the
 * prototype does. A reset also leaves the inspected detail for the whole
 * logo.
 */
function applyPreset(id: PresetId, resetting = false) {
  editor.applyPreset(id)
  if (resetting) viewport.inspect('fit')
  else viewport.fit()
}

function reset() {
  selectPreset(recipe.value.preset, true)
}

function exportSvg() {
  download(
    logo.value,
    fileName(recipe.value, variant.value === 'bird' ? '-bird.svg' : '.svg'),
    'image/svg+xml',
  )
}

function saveSettings() {
  download(
    serializeRecipe(recipe.value),
    fileName(recipe.value, '.json'),
    'application/json',
  )
}

function loadSettings(loaded: Recipe) {
  editor.replace(loaded)
  viewport.fit()
}

// Switching presets replaces the whole design, so ask first when that would
// discard edits. The preset outlives the dialog's open state, so that the
// dialog keeps naming it while it animates closed.
// A reset that is cancelled leaves the view as it was.
const pendingPreset = ref<PresetId>()
const pendingReset = ref(false)
const confirming = ref(false)

function selectPreset(id: PresetId, resetting = false) {
  if (isEdited.value) {
    pendingPreset.value = id
    pendingReset.value = resetting
    confirming.value = true
  } else applyPreset(id, resetting)
}

function confirmPreset() {
  if (pendingPreset.value) applyPreset(pendingPreset.value, pendingReset.value)
  confirming.value = false
}
</script>

<template>
  <UApp>
    <div class="flex min-h-dvh flex-col md:h-dvh">
      <AppHeader @reset="reset" @export="exportSvg" />
      <main class="md:grid md:min-h-0 md:flex-1 md:grid-cols-[1fr_340px]">
        <article
          class="sticky top-0 z-10 flex h-[54dvh] min-w-0 flex-col bg-muted p-2 md:static md:h-auto md:p-6"
        >
          <PreviewPanel
            v-model:variant="variant"
            :svg="logo"
            :viewport="viewport"
          />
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
          <USeparator />
          <RecipeFiles @save="saveSettings" @load="loadSettings" />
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
