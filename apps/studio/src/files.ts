import type { Recipe } from '@aviary/core'

/**
 * The file name for a design, as the prototype built it: the name without
 * anything but letters, digits, `_` and `-`, or `logo`.
 */
export function fileName(recipe: Recipe, suffix: string): string {
  return (recipe.name.replace(/[^a-z0-9_-]/gi, '') || 'logo') + suffix
}

/** Offers text to the user as a downloaded file. */
export function download(text: string, name: string, type: string): void {
  const url = URL.createObjectURL(new Blob([text], { type }))
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  // Revoked later, since some browsers read the URL after click() returns.
  setTimeout(() => URL.revokeObjectURL(url), 3000)
}
