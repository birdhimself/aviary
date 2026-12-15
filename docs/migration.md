# Migration from the prototype

[`prototype/index.html`](../prototype/index.html) is the original single-file editor, kept unchanged as the baseline for the migration. It matches deployed commit `a678ea650b30d1fa4fbc60e4910b3d3384117403`. It retains the original **Plumage Studio** title. **Aviary** is the new project name. **Plumage** remains the name of the shared Nuxt UI theme and the green bird preset.

## Proposed repository

The current implementation is a single HTML file with inline CSS, JavaScript and vector data. The TypeScript packages below are a migration plan.

| Location               | Responsibility                                                                                                                                                         |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `packages/core/`       | Validate settings, construct curves, shade the bird, lay out the wordmark and serialize SVG.                                                                           |
| `apps/studio/`         | Provide the editor, built with Vue, Vite and Nuxt UI (not Nuxt), using the shared Plumage theme. Handle controls, inspection, file selection and downloads.            |
| `packages/plumage/`    | Hold the Plumage Nuxt UI theme until the external Plumage repository provides it. Studio uses it only as a package dependency, so the switch replaces that dependency. |
| `fixtures/`            | Keep representative recipes, approved SVGs and close-up reference renders for both projects.                                                                           |
| `prototype/index.html` | Preserve the working baseline during migration.                                                                                                                        |

Use one Git repository with a workspace dependency from Studio to Core. Studio should call the same renderer for previews and downloads. Core should run in Node and in a browser without Vue, Nuxt, a DOM or a network connection. This also lets a build script regenerate application logos from committed JSON recipes.

## Proposed Core API

The following example illustrates the intended interface. The package name is illustrative and the package has not been published.

```ts
import { generateLogo, getPreset } from '@aviary/core'

const recipe = {
  ...getPreset('plumage'),
  name: 'aviary',
  color: '#9744ed',
  tailFluffiness: 120,
  headAngle: -5,
}

const svg = generateLogo(recipe, {
  variant: 'full', // or 'bird'
  idPrefix: 'aviary-header',
})
```

Return a complete SVG string with a tight viewBox, transparent background and outlined text. Use a deterministic ID prefix for exported assets. Supply distinct prefixes when rendering multiple inline SVGs on one page so gradient and clip references stay local to each bird.

## Where to split the current code

| Existing code                                    | Destination and migration detail                                                                                                                                                                                  |
| ------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `presets`, `ranges`, `initial()`                 | Core settings and defaults. Expose field names, units and bounds for Studio to reuse.                                                                                                                             |
| `lines`, `map()`, `smooth()`, shoulder controls  | Core geometry. Keep shared anchors and tangent calculations together so shape and shading stay aligned.                                                                                                           |
| `bird()`, `ink()`, `layer()`, `svg()`            | Core renderer. Separate path construction from gradient definitions and SVG serialization.                                                                                                                        |
| `glyphs` and lettering in `draw()`               | Core typography. Preserve advance widths, tracking, weight and centring.                                                                                                                                          |
| `draw()` and `getBBox()`                         | Split layout from presentation. Replace browser measurement with bounds calculated from path extrema and glyph transforms, including stroke and padding. Compare against the browser baseline before removing it. |
| `sync()`, `pan()`, `fit()`, events and downloads | Studio. Keep transient viewport state outside the recipe.                                                                                                                                                         |

The embedded glyphs were derived from Poppins Regular and cover printable ASCII. Other characters currently fall back to a question mark. The Poppins copyright and font licence are in [`licenses/Poppins-OFL.txt`](../licenses/Poppins-OFL.txt); keep them with the glyph data wherever it moves.

## Preserve existing settings

This is a valid prototype settings file for the default green bird.

```json
{
  "name": "plumage",
  "color": "#00df76",
  "preset": 0,
  "v": [100, 100, 100, 100, 0, 0, 100, 23, 14]
}
```

The preset index selects the reset target. The saved values contain the actual edits. Map indices 0, 1 and 2 to plumage, starling and dovecote respectively.

| Array index | Proposed field | Range   | Unit                |
| ----------- | -------------- | ------- | ------------------- |
| 0           | bodyThickness  | 70–140  | %                   |
| 1           | tailLength     | 55–125  | %                   |
| 2           | tailFluffiness | 50–150  | %                   |
| 3           | wingSpan       | 75–125  | %                   |
| 4           | wingAngle      | −15–15  | degrees             |
| 5           | headAngle      | −20–20  | degrees             |
| 6           | shading        | 0–130   | %                   |
| 7           | letterWeight   | 0–45    | glyph stroke units  |
| 8           | letterSpacing  | −30–120 | glyph advance units |

For new files, use named fields, a string preset ID and `schemaVersion: 1`. Accept the old array through a dedicated importer. Validate the six-digit hex colour, finite numbers and bounds before replacing the current design. Reject unsupported versions with an actionable message.

## Migration and regression checks

1. Preserve the prototype and capture all three defaults in both export modes. Save JSON fixtures for edited designs as well.
2. Extract settings and geometry first. Keep the current HTML editor as a comparison harness until the new renderer reproduces the reference images.
3. Move typography and bounds into Core. Verify that Node and browser exports agree for identical inputs, including long names, descenders and empty names.
4. Build Studio around the shared renderer. Verify that loading an old recipe, changing the viewport and exporting preserves the intended artwork.
5. Add automated SVG parsing and visual comparisons. Check for invalid coordinates, missing gradient references, clipping and accidental changes to the silhouette.

Prioritise three close-ups in visual tests. Check Starling’s chest at 70% body thickness and both head-angle limits. Check Plumage’s tail root for dark slivers as feather length and fullness change. Check that the wing gaps end on the shoulder curve throughout the wing-angle range.
