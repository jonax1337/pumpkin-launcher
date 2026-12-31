# Pumpkin Launcher branding

![Brand board](brandkit.png)

## Idea

In the launcher every instance is a small block model on a table. The mark is the block the launcher is named after: a pumpkin as a full cube, twelve cells to a side. Its grooves are carved one cell deep, run over the bevelled rim and end around a bent stem. Light falls from the top left, and nothing has an outline.

The product is called **Pumpkin Launcher**. The wordmark only says **Pumpkin**.

## Files

| File | Use |
|---|---|
| `assets/mark.svg` | The mark, from 48 px. The app also shows it at 32 px in its title bar. |
| `assets/mark-small.svg` | Seven cells per side, grooves as color instead of relief, for 16 px. The PNGs for 24 and 32 px have drawings of their own. |
| `assets/mark-mono.svg` | One color, takes `currentColor` |
| `assets/lockup.svg`, `lockup-light.svg`, `lockup-mono.svg` | Mark and wordmark, with dark letters, light letters, or in one color |
| `wordmark/dark.svg`, `light.svg` | Wordmark alone, dark letters for light grounds and the reverse |
| `assets/*.png`, `icon.ico`, `icon.icns` | App icons. Windows and Linux show the mark without a tile, macOS on the day room in Apple's icon shape. |
| `web/` | Favicons, both from the small version |
| `illustration/` | The pumpkin with its shadow, opened (for failures), pulled apart into layers, and the macOS icon as PNG |
| `installer/*.bmp` | Images of the Windows installer |
| `brandkit.html`, `brandkit.png` | The brand board |

## Color

| | Value |
|---|---|
| Rind, on the left face | `#FFA034` to `#E06D0C`, grooves `#AF4A07` |
| Stem, on the left face | `#6D9741`, `#5E8538` |
| Play button | Face `#FF8220`, lower edge `#B94D02`, text `#2A1200` |
| Day room and ink (Village) | `#B9DDF0`, `#143A26` |
| Night room and ink (Village) | `#13222F`, `#DCEBE2` |

Every face has tones of its own instead of a darkened copy, so the shaded side turns red and not brown. All tones and the rooms of all twelve landscapes are in `source/colors.json`; they follow `src/stage/rooms.ts`, and `pnpm check:branding` compares the two. Outside the mark, pumpkin orange belongs to the button that starts the game.

## Type

Pumpkin Sans, a subset of [Mona Sans](https://github.com/github/mona-sans) by GitHub, SIL Open Font License 1.1, in `source/fonts/` with its license. The wordmark is set in weight 800 at 112% width with -1% letter spacing and stored as outlines.

The license reserves the name of the original for the original, so the subset and the static cuts for the Windows installer carry their own name.

## Space and size

- Keep a third of the mark's height free on every side.
- Lockup: at least 24 px high on screen, 8 mm in print.
- One-color mark: at least 48 px. Its gaps close below that.
- Below 32 px always use the small version.

## Do

- Put the mark on a flat room color, on white or on black.
- Use the light letters on dark grounds.
- Keep edges square. Corners of surfaces around the mark have a radius of at most 3 px; only the macOS icon follows Apple's shape.

## Don't

- Rotate, outline, recolor or redraw the mark, or give it a face.
- Add gradients, glows or a tile behind it.
- Set the wordmark in capitals or in another font.
- Use `pumpkin-open.svg` as a logo.

## Regenerate

Edit the sources, not the exports:

- `source/pumpkin.py`: shape and ribs of the pumpkin in every size
- `source/colors.json`: tones of the mark, play button and landscapes
- `source/voxels.py`, `source/wordmark.py`: projection and lettering

```sh
pip install -r branding/pumpkin-launcher/requirements.txt
python branding/pumpkin-launcher/build.py
node scripts/sync-branding.mjs
pnpm check:branding
```

`build.py --check` compares the committed files with their sources. PNG bytes can differ between Pillow versions. `brandkit.html` is edited by hand; after a change, take `brandkit.png` as a full-page screenshot at 1600 px width.

Normal app builds use the committed exports and need no Python.

### Windows installer artwork

`build.py` also writes `installer/sidebar.bmp` (328×628) and `installer/header.bmp` (300×114). `installer/build-fonts.py` cuts the installer fonts. After changing fonts or theme colors, rebuild the DLL as described in [CONTRIBUTING.md](../../CONTRIBUTING.md#windows-installer-template).
