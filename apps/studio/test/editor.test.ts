import { getPreset, RecipeError } from '@aviary/core'
import { describe, expect, it } from 'vitest'
import { createEditor } from '../src/composables/editor'

describe('createEditor', () => {
  it('starts from the plumage preset', () => {
    const { recipe, isEdited } = createEditor()
    expect(recipe.value).toEqual(getPreset('plumage'))
    expect(isEdited.value).toBe(false)
  })

  it('counts a field, the name or the colour as an edit', () => {
    for (const edit of [
      (e: ReturnType<typeof createEditor>) => e.setField('wingAngle', 3),
      (e: ReturnType<typeof createEditor>) => e.setName('aviary'),
      (e: ReturnType<typeof createEditor>) => e.setColor('#9744ed'),
    ]) {
      const editor = createEditor()
      edit(editor)
      expect(editor.isEdited.value).toBe(true)
    }
  })

  it('compares with the recipe’s own preset', () => {
    const editor = createEditor(getPreset('dovecote'))
    expect(editor.isEdited.value).toBe(false)
    editor.setField('headAngle', 0)
    expect(editor.isEdited.value).toBe(true)
  })

  it('replaces the whole design with a preset', () => {
    const editor = createEditor()
    editor.setName('aviary')
    editor.setField('shading', 40)
    editor.applyPreset('starling')
    expect(editor.recipe.value).toEqual(getPreset('starling'))
    expect(editor.isEdited.value).toBe(false)
  })

  it('accepts only six-digit hex colours and stores them in lower case', () => {
    const editor = createEditor()
    expect(editor.setColor('#9744ED')).toBe(true)
    expect(editor.recipe.value.color).toBe('#9744ed')
    for (const bad of ['#fff', '9744ed', '#9744eg', 'red', '#9744ed0']) {
      expect(editor.setColor(bad)).toBe(false)
    }
    expect(editor.recipe.value.color).toBe('#9744ed')
  })

  it('replaces the design only with a valid recipe', () => {
    const editor = createEditor()
    const loaded = { ...getPreset('starling'), name: 'aviary' }
    editor.replace(loaded)
    expect(editor.recipe.value).toEqual(loaded)
    expect(editor.recipe.value).not.toBe(loaded)
    expect(() => editor.replace({ ...loaded, wingAngle: 99 })).toThrow(
      RecipeError,
    )
    expect(editor.recipe.value).toEqual(loaded)
  })

  it('does not share the recipe it was given', () => {
    const initial = getPreset('plumage')
    const editor = createEditor(initial)
    editor.setName('aviary')
    expect(initial.name).toBe('plumage')
  })
})
