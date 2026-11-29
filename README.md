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
[![Tests](https://img.shields.io/badge/tests-12%20unit%20%2B%2035%20e2e-7fbfa8?style=for-the-badge)](tests/)

</div>

---

## Play it in the terminal

No browser needed. The terminal player runs the same engine and prints the
game's glyph buffer with 24-bit ANSI color.

- **Windows:** double-click `play.bat`, or run `node cli\play.mjs` in cmd/PowerShell.
- **Any terminal:** `node cli/play.mjs` (a 120-column window works best; the player tries to resize automatically).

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
- **Dense cinematic ASCII rendering** — a hand-rolled Canvas2D glyph-atlas
  engine pushing ~6,000 colored glyphs per frame: three parallax rain
  layers with a drifting storm curtain, luminance-ramp sprite shading,
  wet-ground impact zones with splash bursts and ripple rings, lightning,
  vignette, and an optional CRT scanline pass.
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
- **Quality-assured** — 12 unit tests + a 35-check automated end-to-end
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
│   ├── atlas.js          lazy (glyph,color) atlas → drawImage blits
│   ├── renderer.js       cell buffer, camera, vignette, CRT, present
│   ├── effects.js        3-layer rain, splashes, arcs, glows, numbers
│   ├── sprites.js        Veyra + Ash sprite art (glyph-shaded)
│   ├── enemies.js        enemy + boss art
│   ├── props.js          world props, dialogue portraits, logo font
│   ├── world.js          5 chapter terrains, palettes, triggers
│   ├── entities.js       player, 8 enemy AIs, 3 boss patterns, combat
│   ├── dialogue.js       portrait dialogue system with choices
│   ├── story.js          the full campaign script + 3 endings
│   ├── audio.js          100% procedural WebAudio engine + score
│   ├── save.js           localStorage checkpoints
│   ├── ui.js             title, HUD, menus, level-up, endings
│   └── main.js           state machine, loop, capture hooks
├── tests/
│   ├── unit.test.mjs     12 logic tests (node --test)
│   └── e2e-playthrough.mjs  35-check browser playthrough (Playwright)
├── scripts/
│   ├── make-media.mjs    regenerates screenshots + gameplay.gif
│   └── capture.mjs       single-scene capture helper
├── docs/
│   ├── screenshots/      12 stills
│   ├── gameplay.gif      README gameplay loop
│   └── DESIGN.md         story bible & art direction
└── .github/workflows/    CI (tests) + Pages deploy
```

## How the renderer works

Every frame, the game composes a **116 × 50 cell buffer** (~5,800 glyphs):

1. background gradient (per-chapter palette)
2. deterministic ground texture — path, grass tufts, clustered puddles
   with animated ripples, wet sheen, ambient dither (depth-weighted)
3. glyph-dust parallax field
4. ground-level water impact zone (animated splash shimmer)
5. y-sorted entities: props, NPCs, enemies, the player (each sprite is
   hand-drawn ASCII art with 3-tier luminance shading)
6. glows, particles, sword arcs, damage numbers
7. three rain layers — far mist, mid teal streaks, near white-headed
   motion-blur runs — spawned around a slowly drifting storm curtain
8. vignette (multiply), lightning flash, optional CRT scanlines

Glyphs are rasterized once into a lazy `(char, color)` atlas and blitted
with `drawImage`, which is what makes the whole thing run at 60fps.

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
