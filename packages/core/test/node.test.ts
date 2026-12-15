import { execFileSync } from 'node:child_process'
import { join } from 'node:path'
import { expect, it } from 'vitest'

// Core ships as TypeScript source that Node runs by stripping types. Vitest
// transforms imports itself, so only plain Node shows whether an import
// lacks its .ts extension or uses syntax that cannot be stripped.
it('loads in plain Node through the package name', () => {
  const output = execFileSync(
    process.execPath,
    [
      '--input-type=module',
      '--eval',
      "const core = await import('@aviary/core'); console.log(JSON.stringify({ ...core.getPreset('starling'), svg: core.generateLogo(core.getPreset('starling')).slice(0, 4) }))",
    ],
    { cwd: join(import.meta.dirname, '..'), encoding: 'utf8' },
  )
  expect(JSON.parse(output)).toMatchObject({
    preset: 'starling',
    bodyThickness: 76,
    svg: '<svg',
  })
})
