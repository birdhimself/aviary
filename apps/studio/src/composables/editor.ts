import {
  FIELD_KEYS,
  getPreset,
  type FieldKey,
  type PresetId,
  type Recipe,
  validateRecipe,
} from '@aviary/core'
import { computed, inject, provide, ref, type InjectionKey } from 'vue'

/** The colours offered next to the colour picker, as in the prototype. */
export const PALETTE = [
  '#00df76',
  '#00b9d1',
  '#ff7914',
  '#9744ed',
  '#ee3868',
] as const

const HEX = /^#[0-9a-f]{6}$/i

/**
 * The design being edited. Only the recipe lives here: how the preview is
 * viewed (zoom, pan, canvas) is not part of the design.
 */
export function createEditor(initial: Recipe = getPreset('plumage')) {
  const recipe = ref<Recipe>({ ...initial })

  /** Whether the recipe differs from its preset, so switching would lose edits. */
  const isEdited = computed(() => {
    const preset = getPreset(recipe.value.preset)
    return (
      recipe.value.name !== preset.name ||
      recipe.value.color.toLowerCase() !== preset.color ||
      FIELD_KEYS.some((key) => recipe.value[key] !== preset[key])
    )
  })

  return {
    recipe,
    isEdited,
    /** Replaces the whole design with the preset's, as the prototype does. */
    applyPreset(id: PresetId) {
      recipe.value = getPreset(id)
    },
    /**
     * Replaces the whole design, such as with a loaded recipe. Throws a
     * RecipeError for an invalid one, which the preview could not draw.
     */
    replace(next: Recipe) {
      recipe.value = validateRecipe(next)
    },
    setField(key: FieldKey, value: number) {
      recipe.value = { ...recipe.value, [key]: value }
    },
    setName(name: string) {
      recipe.value = { ...recipe.value, name }
    },
    /** Sets the colour if it is a six-digit hex colour; returns whether it was. */
    setColor(color: string) {
      if (!HEX.test(color)) return false
      recipe.value = { ...recipe.value, color: color.toLowerCase() }
      return true
    },
  }
}

export type Editor = ReturnType<typeof createEditor>

const EDITOR: InjectionKey<Editor> = Symbol('editor')

/** Makes the editor available to the components below the caller. */
export function provideEditor(editor: Editor) {
  provide(EDITOR, editor)
}

/** The editor that an ancestor provided with {@link provideEditor}. */
export function useEditor(): Editor {
  const editor = inject(EDITOR)
  if (!editor)
    throw new Error('useEditor() needs an editor from provideEditor().')
  return editor
}
