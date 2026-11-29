<div align="center">

```
  @@@@  @   @  @@@@@   @@@@@  @@@@@  @    @ @@@@@  @   @  @@@@@  @@@@@
    @   @@  @  @      @      @    @ @@   @ @    @ @   @  @      @    @
    @   @ @ @  @@@@@  @      @@@@@  @ @  @ @@@@@  @   @  @@@@@  @@@@@
  @ @   @  @@  @      @      @  @   @  @ @ @  @   @   @  @      @ @
   @    @   @  @@@@@   @@@@@  @   @  @   @ @   @   @@@   @@@@@  @  @
```

### *a story told in falling rain*

**An ASCII-rendered, story-driven action elegy. No engine. No assets. No mercy from the rain.**

[![Play in Browser](https://img.shields.io/badge/play-in_browser-9fd4c8?style=for-the-badge)](https://zanni098.github.io/rainrequiem/)
[![License: MIT](https://img.shields.io/badge/license-MIT-4a6a62?style=for-the-badge)](LICENSE)
[![Tests](https://img.shields.io/badge/tests-12%20unit%20%2B%2031%20e2e-7fbfa8?style=for-the-badge)](tests/)

</div>

---

## Play it in the terminal

No browser needed. The terminal player runs the same v2 full-field engine and
prints the final glyph grid with 24-bit ANSI color, including the vector scene,
rain, HUD and dialogue.

- **Windows:** double-click `play.bat`, or run `node cli\play.mjs` in cmd/PowerShell.
- **Any terminal:** `node cli/play.mjs` (a 106-column window works best; the player tries to resize automatically).
- First run only: `npm install --prefix cli` installs the native canvas backend (`play.bat` does this for you).

Controls: **WASD/arrows** move, **J/Space** strike, **K/Shift** dash, **L** surge,
**H** mount, **E** interact, **P/Esc** pause, **Q** quit. Saves are stored locally
for the terminal player as well.

---

![gameplay](docs/gameplay.gif)

---

## The rain has not stopped for forty years.

The sun drowned on the night of the Long Dark, and the sky never stopped
grieving. They call it the Weeping. The rain falls on skin, and then on
memory — stand in it long enough and you forget your name, your hearth,
your dead. You go **Hollow**.

You are **Veyra, the last Watchrider**. Your crimson cloak is stitched
from the banners of every rider who fell carrying it. In your lantern
burns the final ember of the drowned sun.

Carry it across five drowned chapters to the **Weeping Gate** — and decide
what the world does with its grief.

## Features

- **A complete story campaign** — 5 chapters, 8 enemy types, 3 boss
  fights with distinct patterns, branching dialogue with choices, and
  **3 endings** (one secret).
- **Full-field ASCII rendering (v2)** — every frame the whole world is
  painted as a full-colour *vector* scene (gradients, silhouettes, rim
  light, additive glow) and then converted live into a dense 66-glyph
  luminance ramp: wall-to-wall character texture, solid silhouettes with
  interior shading, glow that reads as glyph-density falloff, and matrix
  rain — literal *falling letter-chains* — in three parallax layers.
  ~6,000 tinted glyphs per frame at 60fps.
- **The Damp** — a memory-erosion mechanic. The rain fills your Damp
  meter; at full, Hollowing takes a chunk of max HP. Lit lanterns heal,
  clear the Damp and save — but the rain never stops falling on the road
  between them.
- **Action combat** — 360° directional strikes, crits, i-frame dashes,
  knockback, hit-stop, mounted combat on **Ash the horse**, XP orbs, and
  the **Lantern Surge**: a radial shockwave that spends the ember meter
  you charge by striking foes.
- **Character builds** — level up by choosing VIGOR, EDGE or SWIFTNESS.
- **Fully procedural audio** — layered rain noise, thunder, a per-chapter
  ambient score with a leitmotif that follows the rider, and every sound
  effect synthesized in WebAudio. Zero audio files.
- **Quality-assured** — 12 unit tests + a 31-check automated end-to-end
  playthrough (new game → combat → bosses → ending → death → continue)
  running in a real browser.

## Chapters

| # | Chapter | Look | Encounter |
|---|---------|------|-----------|
| I | **The Drowned Road** | teal rain field, shrine banners | the Hollow, *The One That Was Dennet* |
| II | **Lanternreach** | forty lamps on stilts, warm windows | Marek, Old Seli, Pip; the fence-lamp quest vs rain-spawn |
| III | **The Ember Doors** | lavender orchard, glowing portals | The Gardener — *boss* |
| IV | **The Hollow Field** | near-black night, lightning walks | the Pale Cavaliers — *twin boss* |
| V | **The Weeping Gate** | pale-cyan wall of water | The Mourning Sun — *final boss, choice* |

## Screenshots

| | |
|---|---|
| ![title](docs/screenshots/title.png) | ![road](docs/screenshots/chapter1_road.png) |
| *Title* | *I. The Drowned Road* |
| ![village](docs/screenshots/chapter2_village.png) | ![combat](docs/screenshots/fence_combat.png) |
| *II. Lanternreach* | *Fence-line combat* |
| ![orchard](docs/screenshots/chapter3_orchard.png) | ![gardener](docs/screenshots/boss_gardener.png) |
| *III. The Ember Doors* | *Boss: The Gardener* |
| ![field](docs/screenshots/chapter4_field.png) | ![sun](docs/screenshots/boss_sun.png) |
| *IV. The Hollow Field* | *Boss: The Mourning Sun* |

## Run it

**Play online** — hosted via GitHub Pages (see badge above).

**Run locally** — it's static, zero build:

```bash
# any static server works; simply opening index.html also works
python3 -m http.server 8000
# → http://localhost:8000
```

Requires any modern browser with Canvas2D + WebAudio (Chrome, Firefox,
Edge, Safari). Keyboard required.

### Controls

| Key | Action |
|-----|--------|
| `WASD` / arrows | move (faster mounted) |
| `J` / `Space` | strike |
| `K` / `Shift` | dash — brief invulnerability |
| `L` | Lantern Surge (needs a full ember meter) |
| `H` | mount / dismount Ash |
| `E` / `Enter` | talk · rest at lanterns · relight lamps · confirm |
| `P` / `Esc` | pause |
| `C` / `R` | toggle CRT / rain |

## Project layout

```
rainrequiem/
├── index.html            entry point (no build step)
├── css/style.css         dark stage + CRT ambient glow
├── js/
│   ├── config.js         grid geometry + balance tuning
│   ├── util.js           seeded RNG, hashing, color math
│   ├── atlas.js          glyph atlases: white (field) + (glyph,color) pairs
│   ├── field.js          THE FULL-FIELD RENDERER - scene integration,
│   │                     66-glyph luminance ramp, source-in composite
│   ├── art.js            vector silhouette art: rider+Ash, 8 enemies,
│   │                     3 bosses, props, glyph portraits
│   ├── scenes.js         chapter scene painters: sky, ridges, moon,
│   │                     ground, puddles, mist, rain curtain
│   ├── renderer.js       overlay cell buffer, camera, vignette, CRT
│   ├── effects.js        matrix-rain filaments, glows, arcs, numbers
│   ├── world.js          5 chapter builders, palettes, triggers
│   ├── entities.js       player, 8 enemy AIs, 3 boss patterns, combat
│   ├── dialogue.js       portrait dialogue system with choices
│   ├── story.js          the full campaign script + 3 endings
│   ├── audio.js          100% procedural WebAudio engine + score
│   ├── save.js           localStorage checkpoints
│   ├── ui.js             title, HUD, menus, level-up, endings
│   └── main.js           state machine, loop, capture hooks
├── tests/
│   ├── unit.test.mjs     12 logic tests (node --test)
│   └── e2e-playthrough.mjs  31-check browser playthrough (Playwright)
├── scripts/
│   ├── make-media.mjs    regenerates screenshots + gameplay.gif
│   └── capture.mjs       single-scene capture helper
├── docs/
│   ├── screenshots/      12 stills
│   ├── gameplay.gif      README gameplay loop
│   └── DESIGN.md         story bible & art direction
└── .github/workflows/    CI (tests) + Pages deploy
```

## How the renderer works (v2 — the full field)

The world is never "glyphs drawn on a dark page". Every frame is a
**render-to-ASCII conversion**, the same language as the reference
footage:

1. the chapter scene is painted in full colour onto a supersampled
   vector canvas — sky gradients, cloud strata, a moon and its broken
   reflection column, parallax ridge silhouettes, ground plane with
   winding road, puddles, animated ripple rings, glint shimmer, mist
   bands and a rain curtain *in the air*
2. every entity is painted as a **vector silhouette** into the same
   scene: the rider + Ash (bright silver with a dark reflection pool,
   value inversion against the world), all enemies, bosses, props,
   glowing lanterns, doors and houses — with rim light, interior
   shading and dissolved edges
3. the frame is **integrated cell-by-cell**: each of the 116 × 50 cells
   receives a luminance and an average colour; a 66-character ASCII
   ramp (letters and digits in the mid-tones, blue-noise dithered)
   picks the glyph
4. glyphs are blitted in white from an atlas, then **one source-in
   composite** against a cell-resolution colour image tints all ~6,000
   of them in a single pass — that is the whole 60fps trick
5. on top: matrix rain (falling letter-chain filaments in three
   parallax layers), particles, damage numbers, HUD, dialogue with
   glyph-rendered portraits, vignette, lightning, CRT

## Testing

```bash
node --test tests/                 # 12 unit tests (logic, sprites, world)
python3 -m http.server 8634 &      # then, in another shell:
node tests/e2e-playthrough.mjs     # 35-check full playthrough
```

The E2E suite drives the real game with synthetic key events through:
title → new game → intro → Orven's dialogue → mounting → combat →
dash/surge → lantern rest (save) → level-up → Gardener boss → final
boss → ending choice → death → continue-from-save.

## License

[MIT](LICENSE) — the code and art are yours to learn from and remix.
The story, characters and world of RAINREQUIEM are the author's creation.

---

<div align="center">

*the rain keeps falling. it is very patient.*

</div>
