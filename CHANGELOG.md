# Changelog

## 2.0.0 — The Full Field (2026-11-30)

The rendering engine was rebuilt from scratch to match the reference
footage: the game is now a true render-to-ASCII conversion.

### Engine (v2 full-field renderer)
- Every frame is painted as a full-colour vector scene, then integrated
  into a dense 66-glyph luminance ramp — wall-to-wall character texture
  instead of sparse glyphs on a dark page.
- All entities, props and portraits are vector silhouettes with rim light,
  interior shading and dissolved edges; the rider and Ash use value
  inversion (bright silver against a dark reflection pool).
- One source-in composite tints ~6,000 glyphs per frame at 60fps.
- Glow is real additive light that becomes glyph-density falloff.
- Rain is now falling letter-chains (curl glyphs + digits, mutated
  matrix-style) in three parallax layers, plus rain curtains painted
  into the scene behind entities.
- Chapter skies: cloud strata, stars, lightning bolts, a moon with a
  shimmering reflection column; ground: winding roads, puddle ripple
  rings, wet-glint shimmer, drifting mist bands.
- Dialogue portraits are vector faces rendered through the same glyph
  integrator.

## 1.0.0 — The First Watch (2026-11-29)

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
