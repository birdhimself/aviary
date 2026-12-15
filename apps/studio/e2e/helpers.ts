// Steps the end-to-end specs share.

import type { Page } from '@playwright/test'

/** Loads a settings file through the Studio's Load settings input. */
export async function loadSettings(page: Page, name: string, contents: string) {
  await page.getByTestId('settings-file').setInputFiles({
    name,
    mimeType: 'application/json',
    buffer: Buffer.from(contents),
  })
}

/** Clicks a button that downloads a file, and returns the file's name and text. */
export async function downloadFrom(page: Page, button: string) {
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: button }).click(),
  ])
  const chunks: Buffer[] = []
  for await (const chunk of await file.createReadStream()) chunks.push(chunk)
  return {
    name: file.suggestedFilename(),
    text: Buffer.concat(chunks).toString(),
  }
}
