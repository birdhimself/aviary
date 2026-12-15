# @aviary/core

The bird logo model and its renderer. It has no dependencies and uses no DOM, Node or framework APIs, so the Studio, build scripts and tests all share it.

## Recipes

A recipe describes one logo completely. Every field is required, so a recipe file alone defines the logo:

```json
{
  "schemaVersion": 1,
  "preset": "plumage",
  "name": "aviary",
  "color": "#9744ed",
  "bodyThickness": 100,
  "tailLength": 100,
  "tailFluffiness": 120,
  "wingSpan": 100,
  "wingAngle": 0,
  "headAngle": -5,
  "shading": 100,
  "letterWeight": 23,
  "letterSpacing": 14
}
```

`preset` names the preset the editor resets to. `FIELDS` gives each field's label, unit, bounds and step, for building controls.

```ts
import { getPreset, parseRecipe, serializeRecipe } from '@aviary/core'

const recipe = { ...getPreset('plumage'), name: 'aviary', color: '#9744ed' }
const text = serializeRecipe(recipe)
parseRecipe(text) // the same recipe
```

`parseRecipe` also reads settings files saved by the prototype (Plumage Studio) and converts them. It throws a `RecipeError` whose message says what to fix, including for recipes from a newer schema version.

## Rendering

```ts
import { generateLogo, getPreset } from '@aviary/core'

const svg = generateLogo(getPreset('starling'), { idPrefix: 'header-logo' })
```

`generateLogo` returns a standalone SVG document with a transparent background, no fixed size, and a viewBox fitted to the artwork plus 10 units of padding. Its bounds come from the exact extrema of the paths, so it needs no browser. Every gradient and clip ID starts with `idPrefix` (default `aviary`), so give each SVG inlined on the same page its own prefix. For now it draws the bird only (`variant: 'bird'`); the wordmark follows.

The geometry and shading are the prototype's, ported operation for operation: for every fixture recipe, the paths and gradients equal the prototype's export exactly. One deliberate difference: colours are written in hex, rounded as browsers round them, instead of the prototype's fractional `hsl()`, which some renderers (such as resvg) cannot read.

## Loading

The package exports its TypeScript source; there is no build step. Vite and Vitest load it directly, and Node 23.6 or later runs it by stripping types. That is why imports inside `src/` name their `.ts` file and why only erasable syntax is allowed (no `enum`, `namespace` or parameter properties). `test/node.test.ts` checks that plain Node can import it.
