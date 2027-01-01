# Diorama design reference

Last updated: 2027-01-01.

Diorama is Pumpkin Launcher's interface. Every instance is a small block model standing in a room of one color. The model is the picture, the navigation inside an instance and the loading indicator at once; everything around it stays flat and quiet. This document explains the look and its reasons. The components and their API are described in [`src/ui/README.md`](../../src/ui/README.md), and the current styles are authoritative.

To see it, follow the [development setup](../../CONTRIBUTING.md#development-setup), run `pnpm dev` and open <http://localhost:1420>. The browser shows the real interface with mock data.

## Source map

| Concern | Source, relative to repository root |
| --- | --- |
| Colors, type steps, controls, sheet, dialogs, menus | `src/ui/ui.css` |
| Title bar, view, instance name and Play block | `src/app/shell.css` |
| Page styles, next to their page | `src/pages/**/*.css`, `src/components/**/*.css` |
| Room colors for the current page | `src/app/room.ts`, table in `src/stage/rooms.ts` |
| Day and night | `src/app/theme.ts` |
| Text size, reduced motion | `src/app/useAppearance.ts` |
| 3D stage: renderer, models, player figure | `src/stage/` |
| The twelve landscapes, their materials and shared props | `src/stage/landscapes/`, listed in `src/stage/landscapes.ts` |
| Pixel patterns of the blocks | `src/stage/tiles.ts` |
| Which landscape an instance has | `src/store/look.ts` |
| Which modpack picture an instance has | `src/lib/packImage.ts`, shown by `src/components/InstanceThumb.tsx` |
| Preview images of the landscapes | `public/landscapes/`, made by `scripts/bake-landscapes.mjs` |
| Icons (24 px path data) | `src/ui/icons.ts` |
| Logo and wordmark | `src/branding/`, sources in [`branding/`](../../branding/pumpkin-launcher/README.md) |

## Room and sheet

- **One room.** The whole window has one flat color. It comes from the landscape of the instance on screen, so a glance at the color tells where you are. Pages without an instance keep the room of the current one.
- **At most one sheet.** Lists, settings and text stand on a single sheet attached to the right window edge, between the title bar and the bottom. The model keeps the space to its left. Library, Discover and the announcements use a wider sheet with a narrow column beside it.
- **Rows, not cards.** Content on the sheet is rows with a hairline. There is no surface on a surface.
- **The same corner.** The instance name and Play stand at the bottom left, on Start and inside an instance. Going from one to the other moves the model, not the button. The name is followed by facts, Play, the menu and then everything else. While something works on the instance, a line above the name shows its progress with **Cancel**, and Play loses its orange until it is ready again.

## Color

A landscape defines two values for day and two for night: the room and the ink. Everything else derives from them in `ui.css`.

| Token | Meaning |
| --- | --- |
| `--room` | Window color |
| `--ink` | Text, icons, focus ring and the one strong button |
| `--sheet` | Sheet: the room mixed with white, 22 % by day and 90 % by night |
| `--quiet` | Secondary text |
| `--line`, `--tint`, `--tint2` | Hairline, resting and hovered surface of a control |
| `--warn`, `--bad` | Warning and error |
| `--play`, `--play-hover`, `--play-side`, `--play-ink` | The orange of the Play block |

- Orange belongs to Play alone. Nothing else on the screen may use it.
- A state is always a word with an icon, never only a color.
- Ink on room reaches at least 7 : 1 in every landscape. `src/stage/landscapes.check.mjs` tests this together with the landscapes themselves.

## Type

One family, Pumpkin Sans (a subset of Mona Sans by GitHub), bundled as a variable font. Weight and width carry the character: names and headings are heavy and slightly wide, text is regular.

- Steps: `--t-s` 13, `--t-m` 15, `--t-l` 18, `--t-xl` 24 px. They grow with the text size setting through `--tz`.
- The instance name has its own three steps (76, 54, 38 px). The longest one that fits into two lines is used.
- Sentence case everywhere, no letter-spaced capitals, no labels above headings.
- Logs, paths and commands use the system's monospace font.

## Shape and motion

- Corners are 3 px. There are no gradients, glass effects, glows or soft shadows; only Play has a visible side, because it is a block that can be pressed.
- Controls are 40 px high, 32 px inside rows.
- Motion shows what changed. Nothing moves on its own.
- **One change, one movement.** Model, sheet and room color take the same 320 ms and the same curve (`SCENE_MS` in `src/stage/`, `--slide` in `ui.css`). Something that would arrive later, such as labels, waits at its final place and fades in. Labels belong to the model, so they are gone the moment it starts to leave.
- **The model stays the same thing.** Between Home and the instance it glides and comes apart; from the library it flies out of the picture that was clicked. A different model does not glide, it stands there finished and grows the last few percent.
- **The sheet is a sheet.** It slides in from the right edge, moves from the old edge to the new one between two pages, and slides out with its content. It never fades.
- Installing lands one layer after another from the bottom, as far as the progress has come. From creating an instance to its first start this is one continuous build that never starts over.
- Switching between day and night cuts in one frame. Another room blends.
- With reduced motion (launcher setting or system), models and sheets jump to their place.

## The model

- **Twelve landscapes:** village, factory, islands, jungle, canyon, snow, coast, nether, end, cave, desert and mushroom. A new instance gets one from its loader and name; players can change it. Names from older versions are mapped by `landscapeOf`.
- **A place, not a sample.** Each landscape stands on 24 × 24 blocks and shows one place with something to discover: a path that leads somewhere, a lit window, a boat at the pier. The outline alone must tell the twelve apart in the small list images.
- **Blocks and parts.** The ground and everything large are whole blocks. Fences, flowers, window frames, sails and lanterns are finer parts, because they would look clumsy at block size. Shared props live in `props.ts`.
- **Patterns are ours.** Materials carry an 8 × 8 pixel pattern that varies the brightness and can mix in a second color. All of them are drawn in `tiles.ts`; never copy a texture from the game.
- **Water is translucent,** and at most four lamps light a landscape at night.
- **Four layers, four meanings.** From top to bottom: looks (resource packs and shaders), mods, loader, Minecraft. Inside an instance the model comes apart, and each layer opens its part of the setup. The labels beside the layers are the accessible controls; clicking the model is a shortcut.
- **Light shows time.** The model is lit for day or night like the interface. A selected world lights it with the world's own time of day.
- **State is visible.** While an instance is installed its model is built up block by block; after a crash it stands broken.
- **Lists use images.** Only the main model is rendered live. Lists show the prepared previews from `public/landscapes/`. An instance from a modpack shows the picture of its pack instead (`InstanceThumb`), because that is what players know it by; where the landscape itself is the picture, as in the library's model view, the pack's picture stands small beside the name. Without a pack, or when the picture does not load, the landscape takes its place. Run `node scripts/bake-landscapes.mjs` after changing a landscape. The website has its own pictures of them, see [its asset sources](../../website/README.md#asset-sources).
- **It must never cost frames.** The stage draws only when something changes and stops while a game runs and the launcher is in the background. Without WebGL the preview image takes its place.

## Words

- Every fact stands once. No chains of facts separated by dots, no sentences that explain what is visible.
- Buttons say what they do: "Back up", not "OK". A dialog that destroys something names it and the consequence.
- A failure stands once, where people already look: on the instance itself when it is on screen, as a message when it is not. It names the reason and offers the next step.
- Whatever can be undone happens at once and offers **Undo** (also `Ctrl+Z`). Only what cannot be undone asks first.

## Checklist for a new screen

1. Name the one thing people come here to do; it gets the only strong button.
2. Build it from `@/ui`, with Tailwind for layout only.
3. Design empty, loading, failed, one entry and hundreds of entries, and a very long name.
4. Try it at 980 × 620 (the smallest window) and 1920 × 1080, by day and by night, with the largest text size.
5. Use it with the keyboard alone: visible focus, Escape goes one step back, and focus stays in place when a button starts working or removes itself.
6. Go offline while it is open. What needs no network keeps working; the rest says why it does not.
