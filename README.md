# Aviary

<img src="apps/studio/src/assets/aviary.svg" alt="Aviary" width="160">

Aviary generates a family of bird logos from a shared set of curves. A preset provides a starting silhouette and palette. You can adjust the shape, colour and lettering, then export a transparent SVG.

Aviary is being migrated from a single-file prototype to a TypeScript workspace with a DOM-free renderer and a Vue editor. [`docs/migration.md`](docs/migration.md) describes the plan.

## Run the Studio

The Studio is online at <https://birdhimself.github.io/aviary/>, deployed by CI ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)) after every push to `main` that passes its checks. To run it locally:

```sh
pnpm install
pnpm --filter @aviary/studio dev
```

Vite prints the address. The Studio works like the prototype:

1. Choose Plumage, Starling or Dovecote. Switching presets replaces the current design, so the Studio asks first when you have edits.
2. Edit the name, colour and sliders. Use the inspection menu to check the tail, wing and head.
3. Choose **Full logo** or **Bird only**, then **Export SVG**. Zoom, pan, inspection and canvas colour affect only the preview: the file is always the whole logo, exactly as `@aviary/core` draws it.
4. Use **Save settings** to keep an editable JSON recipe. **Load settings** restores it, and also reads settings files saved by the prototype.

Light and dark mode follow the system, and the header toggles them.

## Run the prototype

Open [`prototype/index.html`](prototype/index.html) directly in a modern browser. Everything runs locally. No build, server, account or network connection is required.

1. Choose Plumage, Starling or Dovecote. Switching presets replaces the current edits, so save your settings first.
2. Edit the name, colour and sliders. Use the inspection menu to check the tail, wing and head.
3. Choose **Full logo** or **Bird only**, then **Export SVG**. Zoom, pan and canvas colour affect only the preview.
4. Use **Save settings** to keep an editable JSON recipe. **Load settings** restores it. SVG files cannot be reimported as recipes.

## Repository layout

| Location            | Contents                                                                                                     |
| ------------------- | ------------------------------------------------------------------------------------------------------------ |
| `packages/core/`    | `@aviary/core`: settings, geometry, shading, lettering and SVG output. Runs in Node and the browser, no DOM. |
| `packages/plumage/` | The Plumage Nuxt UI theme, until the shared Plumage repository provides it.                                  |
| `apps/studio/`      | The editor, built with Vue, Vite and Nuxt UI.                                                                |
| `logos/`            | Aviary's own logo as a recipe, drawn by `pnpm logos`.                                                        |
| `fixtures/`         | Reference recipes and renders captured from the prototype.                                                   |
| `prototype/`        | The original single-file editor, unchanged, as the baseline for the migration.                               |
| `docs/`             | Design and migration notes.                                                                                  |
| `licenses/`         | Licences of third-party material, such as the Poppins font the glyphs were derived from.                     |

The packages and the app are added as the migration proceeds.

## Development

Tool versions are pinned in [`mise.toml`](mise.toml). With [mise](https://mise.jdx.dev/):

```sh
mise install
pnpm install
pnpm lint       # ESLint and Prettier
pnpm typecheck  # TypeScript in every package
pnpm test       # Vitest in every package
pnpm build      # build every package
pnpm test:e2e   # Playwright tests of the built Studio
```

The Studio's build goes to `apps/studio/dist/`; `pnpm --filter @aviary/studio preview` serves it.

The end-to-end tests use `$CHROMIUM`, otherwise, outside CI, `/usr/bin/chromium` if it exists, otherwise Playwright's own Chromium (`pnpm --filter @aviary/studio exec playwright install chromium`).

The visual tests in `apps/studio/e2e/visual.spec.ts` load every recipe in [`fixtures/`](fixtures/README.md) into the built Studio, export both variants and compare them with the baseline: the bird's markup exactly, element by element, and the logo and its close-ups as Chromium draws them. A failing raster comparison writes the expected, actual and diff images to `apps/studio/test-results/`, which CI uploads as the `e2e-test-results` artifact.

`pnpm format` fixes lint and formatting issues where it can.

`pnpm logos` draws Aviary's own logo from [`logos/aviary.json`](logos/aviary.json) into `apps/studio/src/assets/`: edit the recipe, for example in the Studio with **Load settings** and **Save settings**, then run it. `pnpm logos --check`, which CI runs, fails when the committed files differ from what it draws.

`pnpm fixtures:baseline` captures the reference output in [`fixtures/`](fixtures/README.md) from the prototype, in Chromium.

## Licences

Aviary is licensed under the [MIT License](LICENSE).

The lettering uses glyph outlines derived from [Poppins](https://github.com/itfoundry/Poppins) Regular, © 2020 The Poppins Project Authors, licensed under the SIL Open Font License 1.1: see [`licenses/Poppins-OFL.txt`](licenses/Poppins-OFL.txt).
