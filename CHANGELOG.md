# Changelog

## 1.0.0 — The First Watch (2026-11-29)

Initial public release.

### Story
- Complete 5-chapter campaign: The Drowned Road, Lanternreach, The Ember
  Doors, The Hollow Field, The Weeping Gate.
- 8 NPCs / enemies, 1 miniboss, 3 full boss fights (The Gardener, the
  Pale Cavaliers, The Mourning Sun).
- Dialogue system with portraits and choices; the Seli choice and the
  secret Hollow ending.
- 3 endings: Dawn, The Vigil, Hollow (secret).

### Engine
- Canvas2D glyph-atlas renderer, 116x50 cells, 60fps, ~6,000 colored
  glyphs per frame.
- 3-layer parallax rainstorm with gusts, drifting storm curtain, splash
  bursts, ripple rings, wet-sheen and puddle clusters.
- Deterministic seeded terrain; per-chapter palettes; multiply vignette;
  optional CRT scanlines.
- 100% procedural WebAudio: rain beds, thunder, per-chapter score with
  leitmotif, full SFX set.

### Systems
- 360° combat: strikes, crits, i-frame dash, knockback, hit-stop.
- Mounted combat on Ash; the Damp / Hollowing mechanic; lantern rest
  loop (heal + save + respawn); XP orbs and 3-stat level-ups.
- localStorage checkpoints + settings; continue from title.

### Quality
- 12 unit tests (node --test) and a 35-check automated browser
  playthrough covering the full game loop.
