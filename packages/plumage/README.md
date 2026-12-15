# @aviary/plumage

The Plumage theme for [Nuxt UI](https://ui.nuxt.com), kept here until the external Plumage repository provides it. Studio uses it only as a package dependency, so switching to the external theme replaces this dependency and nothing in the app.

It defines two colour scales from the original prototype, `plumage` (primary, a deep green) and `moss` (neutral, greenish greys), with light and dark shades for the primary colour.

```ts
// vite.config.ts
import ui from '@nuxt/ui/vite'
import { plumage } from '@aviary/plumage'

export default defineConfig({ plugins: [vue(), ui(plumage)] })
```

```css
/* main.css */
@import 'tailwindcss';
@import '@nuxt/ui';
@import '@aviary/plumage/theme.css';
```

`neutral: 'moss'` is not one of Nuxt UI's named neutrals, which its types list, but Nuxt UI reads any colour whose scale is defined as `--color-<name>-<shade>`, as `theme.css` does.
