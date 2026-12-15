<script setup lang="ts">
import { FIELDS, type Field } from '@aviary/core'
import { computed } from 'vue'
import { useEditor } from '../composables/editor'

const props = defineProps<{ group: Field['group'] }>()
const { recipe, setField } = useEditor()

const fields = computed(() =>
  FIELDS.filter((field) => field.group === props.group),
)
</script>

<template>
  <div class="space-y-4">
    <div v-for="field in fields" :key="field.key">
      <div class="mb-2 flex items-baseline justify-between text-sm">
        <label :id="`${field.key}-label`">{{ field.label }}</label>
        <output class="font-mono text-xs text-muted">
          {{ recipe[field.key] }}{{ field.suffix }}
        </output>
      </div>
      <USlider
        :model-value="recipe[field.key]"
        :min="field.min"
        :max="field.max"
        :step="field.step"
        :aria-labelledby="`${field.key}-label`"
        :data-field="field.key"
        @update:model-value="setField(field.key, Number($event))"
      />
    </div>
  </div>
</template>
