# Fixtures

Reference output captured from the prototype, [`prototype/index.html`](../prototype/index.html). The TypeScript port has to reproduce it: every recipe here is rendered by the new code and compared against the baseline, in Node by `@aviary/core`'s tests and in Chromium through the Studio by its visual tests.

## Layout

| Path                                    | Contents                                                                                        |
| --------------------------------------- | ----------------------------------------------------------------------------------------------- |
| `recipes/<name>.json`                   | Settings in the prototype's own format, as its **Save settings** writes them.                   |
| `closeups.json`                         | The close-up regions, as a centre point in the bird's coordinates, and which recipes get which. |
| `baseline/<name>.full.svg`              | The SVG the prototype's **Export SVG** downloads in **Full logo** mode.                         |
| `baseline/<name>.bird.svg`              | The same in **Bird only** mode.                                                                 |
| `baseline/<name>.{full,bird}.png`       | Each SVG rasterised with its longest side at 512 px, on a transparent background.               |
| `baseline/closeups/<name>.<region>.png` | A 180 × 180 unit region of the bird-only SVG at 720 × 720 px.                                   |
| `baseline/manifest.json`                | The browser version and raster sizes the baseline was captured with, and the recipes it covers. |

A recipe's `v` array holds, in order: body thickness, tail length, tail fluffiness, wing span, wing angle, head angle, shading, letter weight and letter spacing. `preset` is 0, 1 or 2 for plumage, starling or dovecote. [`docs/migration.md`](../docs/migration.md) gives the ranges and units.

## What each recipe checks

| Recipe                                                              | Checks                                                                                                                  |
| ------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `plumage`, `starling`, `dovecote`                                   | Each preset at its defaults, with its name as the wordmark. Close-ups of the tail, wing and head, and Starling's chest. |
| `plumage-min`, `plumage-max`                                        | Every slider at its lower or upper limit at once, including shading, letter weight and letter spacing.                  |
| `long-name`                                                         | A 24-character name, the input's maximum, with a space and punctuation, in a colour from the palette.                   |
| `descenders`                                                        | `gypsy jay`: descenders and a space below the bird, which the bounds must include.                                      |
| `empty-name`                                                        | An empty name: the full logo has no wordmark and equals the bird alone.                                                 |
| `fallback`                                                          | `café ☕`: characters outside printable ASCII fall back to `?`.                                                         |
| `starling-thin`, `starling-thin-head-min`, `starling-thin-head-max` | Starling's chest at 70 % body thickness, with the default head angle and at both head-angle limits.                     |
| `plumage-tail-{short,long}-{sparse,full}`                           | Plumage's tail root at both limits of tail length and fluffiness, where dark slivers can appear.                        |
| `{plumage,starling,dovecote}-wing-{min,max}`                        | Each preset at both wing-angle limits: the wing gaps must end on the shoulder curve.                                    |

## Regenerating

```sh
pnpm fixtures:baseline
```

[`scripts/capture-baseline.ts`](../scripts/capture-baseline.ts) loads each recipe into the prototype in Chromium through its **Load settings** input, exports both modes with **Export SVG**, and rasterises the results. It replaces `baseline/` completely; running it twice with the same browser produces identical files.

The browser is `$CHROMIUM` if set, otherwise `/usr/bin/chromium` if it exists, otherwise Playwright's own Chromium (`pnpm exec playwright install chromium`). Another browser version can change the rasters by a few pixels and the SVGs' bounding boxes in their last digits, so the script refuses a browser other than the one in `manifest.json`. Recapturing with another browser changes every file and needs `pnpm fixtures:baseline --new-browser`.

The baseline is the approved output of the prototype. Add a recipe to cover a new case, but never regenerate the baseline to make a port's test pass: the prototype does not change, so a different baseline means a different browser, not a better reference.
