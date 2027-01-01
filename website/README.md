# Pumpkin Launcher website

Standalone English-language static marketing site: HTML, CSS and a few small scripts, no framework, independent of Tauri. It follows the launcher's Diorama design: a setup is a small block model in a room of one flat color, and scrolling moves the page closer to it.

## Development and deployment

From the repository root, after installing the root dependencies:

```sh
pnpm dev:website       # http://127.0.0.1:1430
pnpm build:website     # website/dist
pnpm preview:website   # http://127.0.0.1:1431
pnpm check:website     # links, assets and download names in website/dist
```

`website/dist/` is the deployment output. Relative paths (`base: "./"`) support subdirectory hosting. `.github/workflows/website.yml` deploys GitHub Pages; the desktop launcher build stays separate.

Fonts, images and scripts are served locally. The site has no trackers or release-metadata requests. GitHub and official installation-support pages are contacted only when visitors follow their links.

## The page

1. The model stands in its room, with the name, one sentence and the download.
2. It opens into its four layers (Look, Mods, Loader, Minecraft), and a sheet slides in beside it; the texts appear on it once it has arrived. Pointing at a label or anywhere on its piece of the model highlights that layer; clicking jumps to its text.
3. It closes again, comes closer and goes from day to evening to night for worlds and backups.
4. Library with all seven landscapes; choosing one colors the library, FAQ and downloads and is remembered in the browser's local storage. Then skins, the launcher's screens (one framed window, three rows that choose the picture), FAQ and downloads.

There are two versions of steps 1 to 3 in the same markup:

- **Journey:** windows from 1000 × 620 px with scripts and motion allowed. One sticky model (`.stage`) follows the scroll position. Scrolling is never captured, snapped or slowed down.
- **Calm version:** phones, small windows, reduced motion and no scripts. Each step has its own still picture (`.still`) next to or above its text; from 861 px the hero stands in two columns.

The media query near the end of `style.css` decides between them; both are complete, so change them together.

## Files

- `index.html`: content of the landing page. The beta is not tied to a displayed version.
- `style.css`: rooms (colors per landscape), type scale, buttons and layout. Orange is reserved for the download block. `--l`, `--t`, `--w` and `--h` place each model picture relative to the center of its landscape, as a share of the model size `--s`; they belong to the picture files and change with them, as do the outlines in `--piece`, which make the opened model answer the pointer. `--edge` is the common left and right edge of every section; past `--page` the content stops growing. The landscape names must stay above the radio inputs (`check.mjs` checks it).
- `journey.js`: turns the scroll position into `--aside`, `--open` and `--near` for the model and its sheet and `--frame` for the turning figure, and takes the faded hero text out of reach. CSS does the rest.
- `room.js`: sets `data-cut` for changes into and out of the night (colors switch in one frame), `data-room`, `data-light` (the model's time of day) and `data-layer` on the document for the section in the middle of the window, marks that section in the header, and handles the landscape choice.
- `navigation.js`: same-page links move keyboard focus without adding a URL fragment (for Setups it starts before the layer labels). Neighboring sections scroll smoothly, distant ones are reached at once.
- `download.js`: local platform detection, order of the platforms and button label, without network requests. Unknown and mobile systems keep neutral labels.
- `install-guides.js`: installation and first-launch instructions per system in one native dialog. Focus stays in the guide and returns to its opener; Escape, the close button and a backdrop click dismiss it. Without JavaScript, a README link supplies the instructions.
- `privacy/index.html`, `legal-notice/index.html`: privacy and operator information at `/privacy/` and `/legal-notice/`. They share `style.css` and need no scripts.
- `vite.config.mjs`: build inputs, staging of the approved branding files and the font license. It leaves out the screenshot section (`<!-- screens -->`) until `launcher-home.webp`, `launcher-setup.webp` and `launcher-discover.webp` (2880 × 1800, English interface) all exist in `website/public/`.

Download links use `/releases/latest/download/<name>` with stable names created by the release workflow: `Pumpkin.Launcher_x64-setup.exe`, `Pumpkin.Launcher_universal.dmg`, `Pumpkin.Launcher_amd64.AppImage` and `Pumpkin.Launcher_amd64.deb`. Changing names requires corresponding updates in the workflow, `index.html` and `check.mjs` (`STABLE_ASSETS`). These links require a published release containing the named assets. Checksums and attestations remain available through GitHub releases; the website no longer has a separate verification disclosure. See [release packaging](../CONTRIBUTING.md#release-packaging).

## Asset sources

| Asset | Source |
|---|---|
| `assets/brand/` | Mark, favicon and Pumpkin Sans (a subset of Mona Sans by GitHub, shipped with its Open Font License), staged by Vite from `branding/pumpkin-launcher/`; not versioned |
| `assets/models/model-*.webp` | The Village landscape, photographed from the launcher's own 3D stage: closed, each layer on its own, shadows, evening and night |
| `assets/models/landscape-*.webp` | The seven landscapes from the same stage |
| `assets/models/skin-*.webp` | Figures on their plinth; `skin-turn.webp` holds 16 views, eight per row |
| `assets/models/pumpkin.webp` | The brand mark with its shadow, from `branding/pumpkin-launcher/illustration/pumpkin.svg` |
| `assets/launcher-home.png` | Used by the repository README, not by the site |

## Checking changes

Use Playwright against `pnpm preview:website`: 1440, 1920 and 390 px wide, reduced motion, sticky header, keyboard focus, layer labels, landscape choice, FAQ, guide opening and closing, legal pages and download targets. Preview with `--base /pumpkin-launcher/` to verify subdirectory links.
