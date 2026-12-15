// @ts-check
import js from '@eslint/js'
import prettier from 'eslint-config-prettier'
import { defineConfig, globalIgnores } from 'eslint/config'
import globals from 'globals'
import tseslint from 'typescript-eslint'

export default defineConfig(
  globalIgnores([
    '**/dist/',
    '**/coverage/',
    'prototype/',
    '.starling/',
    '.opencode/plugins/starling/',
    '.agents/',
    '.claude/',
    '.codex/',
  ]),
  js.configs.recommended,
  tseslint.configs.strict,
  {
    languageOptions: {
      globals: { ...globals.node },
    },
  },
  {
    // Core runs in Node and the browser alike, without a framework.
    files: ['packages/core/src/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['node:*', 'vue', 'vue/*', 'nuxt', '@nuxt/*', '@vue/*'],
              message:
                'packages/core must not depend on Node, Vue or Nuxt: it runs in Node and the browser alike.',
            },
          ],
        },
      ],
    },
  },
  {
    // Tests index fixtures they know to exist.
    files: ['**/test/**'],
    rules: { '@typescript-eslint/no-non-null-assertion': 'off' },
  },
  prettier,
)
