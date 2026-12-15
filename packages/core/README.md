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

const full = generateLogo(getPreset('starling'), { idPrefix: 'header-logo' })
const bird = generateLogo(getPreset('starling'), { variant: 'bird' })
```

`generateLogo` returns a standalone SVG document with a transparent background, no fixed size, and a viewBox fitted to the artwork plus 10 units of padding. `variant: 'full'`, the default, draws the recipe's name under the bird; `variant: 'bird'` draws the bird alone, as does a blank name. Every gradient and clip ID starts with `idPrefix` (default `aviary`), so give each SVG inlined on the same page its own prefix.

The lettering is outlined: glyphs derived from Poppins Regular for printable ASCII (see [`licenses/Poppins-OFL.txt`](../../licenses/Poppins-OFL.txt)), with any other character drawn as `?`. It is centred under the bird and scaled down to the bird's width when the name is long. The bounds come from the exact extrema of the paths and the glyphs' transforms, so no browser is needed. As in the prototype, they cover the lettering's outlines but not its stroke, which the padding absorbs.

The geometry, shading and lettering are the prototype's, ported operation for operation: for every fixture recipe, the paths and gradients equal the prototype's export exactly, and the lettering's placement and the viewBox agree to within 0.001. One deliberate difference: colours are written in hex, rounded as browsers round them, instead of the prototype's `hsl()` and `rgb()`: some renderers, such as resvg, cannot read its fractional `hsl()`.

## Loading

The package exports its TypeScript source; there is no build step. Vite and Vitest load it directly, and Node 23.6 or later runs it by stripping types. That is why imports inside `src/` name their `.ts` file and why only erasable syntax is allowed (no `enum`, `namespace` or parameter properties). `test/node.test.ts` checks that plain Node can import it.
