# RAINREQUIEM — Design Bible

*The complete story, world and art-direction reference for RAINREQUIEM.
Contains full spoilers, including all three endings.*

---

## 1. Pitch

The sun drowned forty years ago and the rain never stopped — rain that
erases memory. You are the last Watchrider, carrying the final ember of
the drowned sun to the Weeping Gate. A 30–45 minute ASCII action elegy
with dialogue choices, three bosses, and three endings.

**Tone:** mournful, wet, quietly hopeful. *Dark Souls meets Kingdom of
Loathing's sadness*, rendered as a terminal rainstorm.

**Fantasy:** carrying light through a world that forgets.

## 2. The World

### The Weeping
On the night of the **Long Dark**, the sun slipped beneath the sea. The
sky has wept ever since. The rain is not water only — it falls on
memory. Prolonged exposure erodes names, faces, loves. The end state is
called **Hollowing**: grey wanderers who have forgotten why they walk.

### The Watchriders
An order of couriers who carried **lanterns holding embers of the old
sun** between villages. Lantern-light holds the Damp back — it is the
only shelter that moves. Riders wear crimson cloaks stitched from the
banners of their fallen sisters; Veyra's cloak is the last one, and it
is very red, because almost all of them are dead.

### The Damp (mechanic → fiction)
The in-game Damp meter is the rain's memory-erosion made visible:
standing in open rain fills it; at full, Hollowing claims a slice of
maximum HP until the player rests at a lit lantern. In the final
chapter, a completely Damp rider unlocks the secret third choice.

## 3. Cast

| Character | Role | Voice |
|-----------|------|-------|
| **Veyra** | the last Watchrider, the player | terse, dutiful, dry humor buried under grief |
| **Ash** | her horse | screams; refuses to be left behind |
| **Orven** | dying mentor, chapter I | gallows humor; "do not stand still in the rain — not for anyone, not even me" |
| **Marek** | Lanternreach's lamplighter | chatty, practical, owes Orven a warm floor |
| **Old Seli** | the weaver losing her words | wove the riders' banners; lost her sister's name to the rain |
| **Pip** | a child who has never seen the sun | "prove it" |
| **The Gardener** | boss of the Orchard; a rider who planted instead of riding | serene, sad, immovable |
| **The Pale Cavaliers** | twin hollow riders keeping an endless watch | ALL-CAPS, forgetting mid-sentence |
| **The Mourning Sun** | the final boss; the drowned sun itself | grief the size of weather |

## 4. Chapter Walkthrough

### I. The Drowned Road *(teal rain field)*
Cold open: Veyra's narration establishes the Weeping. She finds Orven
dying; he passes her the Lantern, the charge ("carry it to the Weeping
Gate… or burn it — the choice belongs to whoever holds the light") and
Ash. First Hollows teach combat. The chapter miniboss, **the One That
Was Dennet**, is a hollow wearing a rain-eaten rider's sigil — the
game's thesis in one fight.

### II. Lanternreach *(village of forty lamps)*
Warm light, NPCs, the first **choice**: give a drop of lantern-light to
Old Seli (she remembers her sister's name — sets the **Kindled** flag,
echoing in the Dawn epilogue) or keep the ember (mechanically stronger).
The fence-lamp quest teaches the lantern loop: relight three lamps,
each spawning waves of rain-spawn **gribbets**.

### III. The Ember Doors *(lavender orchard, glowing portals)*
The Gardener planted doors where old sunlight leaks through the world's
skin. Wraith-infested. **Boss: The Gardener** — teleports, erupts vines
from telegraphed ground marks, slams a radial halo, summons wraiths at
66%/33%. Defeated, he is not evil: he is a rider who stood still too
long, and he gives Veyra the **Ashen Key** and the game's thesis:
*"you cannot kill grief. you can only carry it. or set it down."*

### IV. The Hollow Field *(near-black night, lightning)*
The Order's last mustering ground, now grey. Hollow Riders charge in
lanes. **Boss: the Pale Cavaliers** — twin mounted duels; when one
falls, the other enrages (faster). After the fight, Ash takes a wound.
Veyra cannot carry both the horse and the Lantern. She walks. The
mechanic follows the story: **no mounting in chapter V**.

### V. The Weeping Gate *(wall of water)*
Memory-wisps and stone sentinels guard the climb; the Damp rises fast.
**Final boss: The Mourning Sun** — tear-fall columns, drifting
grief-words (FORGOT, DROWNED, ALONE), corona pulses; phase 2 at 50%
adds a spiral and faster tempo. It is not attacking. It is crying.

### The Final Choice
> *CHILD. MAKE IT STOP OR MAKE IT MEAN SOMETHING. PLEASE.*

- **DAWN** — burn the grief. The rain ends. A hard bright world.
- **THE VIGIL** — carry the lantern home. The rain softens, spent
  evenly, rider by rider. There will always need to be a Watchrider.
- **HOLLOW** *(secret, requires full Damp)* — let the rain take the name
  Veyra. The Lantern tips from her hand and does not go out.

## 5. Art Direction (v2 — the full field)

Derived from the reference vision of "an ASCII MMORPG in endless rain".
The v2 engine treats the frame as a **render-to-ASCII conversion**, not
glyphs drawn on a page:

- **Full-field coverage.** Every frame is painted as a full-colour
  vector scene (sky, ridges, moon + reflection column, ground plane,
  rain in the air) and integrated cell-by-cell into a **66-glyph
  luminance ramp** whose mid-tones are letters and digits — the frame
  is wall-to-wall character texture, sky sparser and darker than the
  dense wet foreground.
- **Solid silhouettes, never outlines.** Every creature and prop is a
  vector mass with rim light on the sky side, interior shading zones
  and a low-alpha "dissolve" edge, so shapes emerge from the field
  exactly like the reference footage.
- **Value inversion.** Veyra and Ash are bright silver — the brightest
  values on screen — floating on a soft dark reflection pool, so the
  eye finds the hero instantly. The crimson cloak is the *only*
  saturated warm hue in most scenes (art-direction rule).
- **Rain as the protagonist.** Rain is literal falling writing:
  1-cell-wide chains of repeated curl glyphs and digits (mutating
  matrix-style as they fall) in three parallax layers, plus rain
  curtains painted *into the scene* behind entities so solid masses
  occlude it. Splashes, ripple rings and hoof strikes land visibly.
- **Glow = glyph-density falloff.** Lanterns, ember doors, windows,
  portals and boss coronas are additive radial light in the vector
  scene, which the integrator converts into dense bright glyph cores
  thinning into the field — no fake bloom.
- **Per-chapter palettes** carry the emotional arc: teal grief → warm
  refuge → sickly lavender memory → black storm night → pale-cyan
  absolution; split-tone grading with crushed edge blacks.
- **Focal falloff.** A multiply vignette keeps the eye on the rider;
  edges drown in dark.

## 6. Audio Direction

Everything is synthesized at runtime (WebAudio), no files:

- **Rain bed:** three filtered noise layers (body / hiss / sizzle),
  crossfaded by chapter density.
- **Thunder:** brown-noise burst + sub rumble, tied to the lightning
  flash callback.
- **Score:** slow chord beds per chapter (A-minor family), a detuned
  twin voice for width, and a bell-tone **leitmotif** (A–C–E–B…) that
  slows or quickens by mood; the boss mood adds a sawtooth drone and
  halves the motif spacing.
- **SFX:** sword sweeps (bandpassed noise), crit bells, dash whooshes,
  the Lantern Surge's rising sweep, hollow deaths, chapter gongs, and a
  dawn arpeggio for the Dawn ending.

## 7. Balance Notes

- Level cap 10; expected level at the Gate: 6–8.
- XP budget (~1,600 across the campaign) tuned so a thorough player
  hits ~8 and a rusher ~6.
- Damp: 26 s to fill in open rain, 7 s to clear near a lantern.
- Rest loop: lantern = full heal + Damp clear + save + field enemy
  respawn (bosses stay dead).
- The secret Hollow ending requires *deliberate* Damp-hoarding at the
  Gate — it is a choice, not an accident.
