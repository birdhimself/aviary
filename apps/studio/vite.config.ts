import { plumage } from '@aviary/plumage'
import ui from '@nuxt/ui/vite'
import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  // Relative asset URLs, so the build works under any path, such as a
  // GitHub Pages project site.
  base: './',
  plugins: [
    vue(),
    ui({
      ...plumage,
      // Studio has a single page.
      router: false,
    }),
  ],
  test: {
    environment: 'happy-dom',
    include: ['test/**/*.test.ts'],
  },
})
