import { generateLogo, type Recipe } from '@aviary/core'
import { computed, type Ref } from 'vue'

export type LogoVariant = 'full' | 'bird'

/**
 * The logo as it is exported. The preview shows this same string, so it
 * shows exactly the file.
 */
export function useLogo(recipe: Ref<Recipe>, variant: Ref<LogoVariant>) {
  return computed(() => generateLogo(recipe.value, { variant: variant.value }))
}
