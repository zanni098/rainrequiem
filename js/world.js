/* ============================================================================
 * RAINREQUIEM - world.js
 * Chapter terrains: deterministic seeded ground glyph-textures, prop
 * placement, spawn tables, story triggers and per-chapter palettes.
 *
 * Palettes are derived from the reference videos:
 *   ch1 teal rain field, ch2 lantern-warm village, ch3 lavender orchard
 *   with ember doors, ch4 near-black hollow field, ch5 pale-cyan gate.
 * ========================================================================== */
(function (root) {
  'use strict';
  var RR = root.RR = root.RR || {};

  var GROUND_CHARS = ['.', ':', ';', ',', '\u00b7', '`', '\'', '-'];
  var STONE_CHARS = ['o', 'O', '0', '%', 'o'];
  var TUFT_CHARS = ['~', '"', '\'', '`', ',', ';'];
  var WALL_CHARS = ['&', '%', '8', 'Q', 'B', '0', '#', 'd', 'a', 'o'];
  var PUDDLE_CHARS = ['~', '-', '\u2248', '~'];

  var PALETTES = {
    road: {
      bgTop: '#04080e', bgMid: '#081016', bgBot: '#0c141a',
      ground: '#2e4a44', groundBright: '#3e6058', groundDim: '#1e332e',
      amb1: '#101d1a', amb2: '#173028', amb3: '#1f4038',
      tuft: '#2e5a4a', tuftBright: '#60c8a0',
      stone: '#39544e', path: '#4c4438', pathBright: '#5c5444',
      puddle: '#1c3038',
      rainNear: '#9fd4c8', rainMid: '#6fae9a', rainFar: '#3d5a52',
      dust: '#35504e', wall: '#1e333c', wallBright: '#33505c',
      ui: '#9fd4c8', uiDim: '#4a6a62'
    },
    village: {
      bgTop: '#05080e', bgMid: '#0a1016', bgBot: '#10161e',
      ground: '#38443e', groundBright: '#4d5a50', groundDim: '#26322c',
      amb1: '#121c16', amb2: '#1a2a20', amb3: '#233828',
      tuft: '#33584c', tuftBright: '#55a88c',
      stone: '#44524c', path: '#544a3c', pathBright: '#685c4a',
      puddle: '#223644',
      rainNear: '#9fd4c8', rainMid: '#6fae9a', rainFar: '#3d5a52',
      dust: '#42505c', wall: '#2e3944', wallBright: '#465664',
      ui: '#ffd9a0', uiDim: '#8a6a4a'
    },
    orchard: {
      bgTop: '#090812', bgMid: '#0f0c18', bgBot: '#141021',
      ground: '#463e63', groundBright: '#584e7c', groundDim: '#312a49',
      amb1: '#181430', amb2: '#221c3e', amb3: '#2c2450',
      tuft: '#5c3a94', tuftBright: '#8058c0',
      stone: '#544c74', path: '#4c4058', pathBright: '#5e5068',
      puddle: '#241e3c',
      rainNear: '#9fd4c8', rainMid: '#6fae9a', rainFar: '#3d5a52',
      dust: '#574e78', wall: '#3a3352', wallBright: '#524a70',
      ui: '#ffb050', uiDim: '#8a5a30'
    },
    field: {
      bgTop: '#03050a', bgMid: '#060a10', bgBot: '#0a0f16',
      ground: '#25333a', groundBright: '#35484f', groundDim: '#18242a',
      amb1: '#0d181d', amb2: '#13232a', amb3: '#1a2f36',
      tuft: '#2e5a4a', tuftBright: '#4a8a70',
      stone: '#313f48', path: '#3c3630', pathBright: '#4c453c',
      puddle: '#16262e',
      rainNear: '#c8e8e0', rainMid: '#7fbfa8', rainFar: '#43605a',
      dust: '#2c3a46', wall: '#1e2932', wallBright: '#32404a',
      ui: '#c8e8e0', uiDim: '#5a7a72'
    },
    gate: {
      bgTop: '#04070f', bgMid: '#080e18', bgBot: '#0d1420',
      ground: '#293745', groundBright: '#3a4c5c', groundDim: '#1c2833',
      amb1: '#101a24', amb2: '#16242f', amb3: '#1d2f3c',
      tuft: '#39625a', tuftBright: '#5cb8ac',
      stone: '#34404c', path: '#44484e', pathBright: '#565c64',
      puddle: '#1c2e40',
      rainNear: '#b8e4dc', rainMid: '#7fbfa8', rainFar: '#43605a',
      dust: '#35455a', wall: '#22303c', wallBright: '#39505e',
      ui: '#9fe8dc', uiDim: '#4a6a66'
    }
  };

  function prop(name, x, y, opts) {
    var o = opts || {};
    return {
      name: name, x: x, y: y,
      frame: o.frame || 0, anim: o.anim || null,
      solid: !!o.solid, light: !!o.light,
      glow: o.glow || null,          /* {r, color} */
      interact: o.interact || null,  /* story trigger id on E */
      halfSolid: !!o.halfSolid
    };
  }

  /* --------------------------------------------------------------- *
   * Chapter builders. Spawns reference entity types from entities.js.
   * Triggers fire once when the player enters their rect.
   * --------------------------------------------------------------- */
  function buildRoad(w) {
    var rng = RR.Rng(1337);
    /* shrine at the start */
    w.props.push(prop('prop_banner', 6, 12, { solid: true }));
    w.props.push(prop('prop_lantern_lit', 10, 20, { light: true, glow: { r: 5.5, color: '#ffb050' }, interact: 'lantern_road_start' }));
    for (var x = 24; x < w.w - 20; x += 1) {
      var h = RR.hash2(x, 3, 91);
      if (x % 37 === 5) w.props.push(prop('prop_tree', x, 2 + (h * 4 | 0), { solid: true, halfSolid: true }));
      else if (x % 53 === 11) w.props.push(prop('prop_stone', x, 8 + (h * 26 | 0), { solid: true }));
      else if (x % 71 === 23) w.props.push(prop('prop_ruin', x, 6 + (h * 22 | 0), { solid: true, halfSolid: true }));
      else if (x % 89 === 41) w.props.push(prop('prop_banner', x, 6 + (h * 20 | 0), { solid: true }));
    }
    w.props.push(prop('prop_lantern_lit', 168, 24, { light: true, glow: { r: 5.5, color: '#ffb050' }, interact: 'lantern_road_mid' }));
    w.props.push(prop('prop_lantern_dead', 232, 14));
    w.props.push(prop('prop_tree', 310, 8, { solid: true, halfSolid: true }));

    w.spawns = [
      { type: 'hollow', x: 64, y: 30 }, { type: 'hollow', x: 84, y: 22 },
      { type: 'hollow', x: 104, y: 34 }, { type: 'hollow', x: 138, y: 26 },
      { type: 'hollow', x: 152, y: 18 }, { type: 'hollow', x: 196, y: 32 },
      { type: 'hollow', x: 214, y: 24 }, { type: 'hollow', x: 262, y: 28 },
      { type: 'hollow', x: 278, y: 20 }, { type: 'hollow', x: 292, y: 34 }
    ];
    w.triggers = [
      { x1: 14, x2: 26, y1: 0, y2: 999, id: 'road_orven', once: true },
      { x1: 52, x2: 62, y1: 0, y2: 999, id: 'road_first_rain', once: true },
      { x1: 288, x2: 298, y1: 0, y2: 999, id: 'road_miniboss', once: true },
      { x1: 322, x2: 340, y1: 0, y2: 999, id: 'road_end', once: true }
    ];
    w.npcs = [
      { id: 'orven', sprite: 'npc_orven', x: 20, y: 26 }
    ];
    w.bossArena = { x1: 336, x2: 340, type: null };
  }

  function buildVillage(w) {
    var rng = RR.Rng(8842);
    w.props.push(prop('prop_house', 30, 4, { solid: true, glow: { r: 6, color: '#ffbf60' } }));
    w.props.push(prop('prop_house', 52, 6, { solid: true, glow: { r: 6, color: '#ffbf60' } }));
    w.props.push(prop('prop_house', 112, 4, { solid: true, glow: { r: 6, color: '#ffbf60' } }));
    w.props.push(prop('prop_house', 132, 7, { solid: true, glow: { r: 6, color: '#ffbf60' } }));
    w.props.push(prop('prop_loom', 100, 26, { solid: true }));
    w.props.push(prop('prop_lantern_lit', 90, 28, { light: true, glow: { r: 6.5, color: '#ffb050' }, interact: 'lantern_village' }));
    for (var fx = 170; fx <= 262; fx += 7) {
      w.props.push(prop('prop_fence', fx, 30 + ((RR.hash2(fx, 1, 5) * 6) | 0)));
    }
    w.props.push(prop('prop_lantern_dead', 186, 22, { interact: 'relight_1' }));
    w.props.push(prop('prop_lantern_dead', 222, 34, { interact: 'relight_2' }));
    w.props.push(prop('prop_lantern_dead', 254, 20, { interact: 'relight_3' }));
    w.props.push(prop('prop_lantern_lit', 282, 28, { light: true, glow: { r: 6, color: '#ffb050' }, interact: 'lantern_village_east' }));
    for (var x = 12; x < 160; x += 1) {
      if (x % 29 === 7) w.props.push(prop('prop_stone', x, 36 + ((RR.hash2(x, 2, 8) * 6) | 0), { solid: true }));
      if (x % 47 === 13) w.props.push(prop('prop_tree', x, 4, { solid: true, halfSolid: true }));
    }
    w.spawns = [];
    w.triggers = [
      { x1: 8, x2: 18, y1: 0, y2: 999, id: 'village_arrive', once: true },
      { x1: 168, x2: 176, y1: 0, y2: 999, id: 'village_fence', once: true },
      { x1: 286, x2: 300, y1: 0, y2: 999, id: 'village_end', once: true }
    ];
    w.npcs = [
      { id: 'marek', sprite: 'npc_marek', x: 62, y: 30 },
      { id: 'seli', sprite: 'npc_seli', x: 98, y: 30 },
      { id: 'pip', sprite: 'npc_pip', x: 142, y: 28 }
    ];
  }

  function buildOrchard(w) {
    for (var x = 20; x < 300; x += 1) {
      var h = RR.hash2(x, 4, 77);
      if (x % 23 === 5) w.props.push(prop('prop_sprout', x, 10 + (h * 28 | 0)));
      else if (x % 41 === 9) w.props.push(prop('prop_door', x, 8 + (h * 24 | 0), { solid: true, halfSolid: true, glow: { r: 5, color: '#f09840' } }));
    }
    w.props.push(prop('prop_lantern_lit', 46, 30, { light: true, glow: { r: 6, color: '#ffb050' }, interact: 'lantern_orchard_1' }));
    w.props.push(prop('prop_lantern_lit', 168, 24, { light: true, glow: { r: 6, color: '#ffb050' }, interact: 'lantern_orchard_2' }));
    w.props.push(prop('prop_lantern_lit', 268, 32, { light: true, glow: { r: 6, color: '#ffb050' }, interact: 'lantern_orchard_3' }));

    w.spawns = [
      { type: 'emberwraith', x: 70, y: 26 }, { type: 'emberwraith', x: 96, y: 18 },
      { type: 'emberwraith', x: 128, y: 30 }, { type: 'emberwraith', x: 186, y: 22 },
      { type: 'emberwraith', x: 218, y: 16 }, { type: 'emberwraith', x: 246, y: 30 },
      { type: 'thornhusk', x: 88, y: 12 }, { type: 'thornhusk', x: 148, y: 34 },
      { type: 'thornhusk', x: 204, y: 12 }, { type: 'thornhusk', x: 258, y: 26 }
    ];
    w.triggers = [
      { x1: 6, x2: 14, y1: 0, y2: 999, id: 'orchard_intro', once: true },
      { x1: 300, x2: 310, y1: 0, y2: 999, id: 'orchard_boss', once: true },
      { x1: 374, x2: 380, y1: 0, y2: 999, id: 'orchard_end', once: true }
    ];
    w.npcs = [];
    w.bossArena = { x1: 312, x2: 374, type: 'gardener', lockWalls: true };
  }

  function buildField(w) {
    for (var x = 16; x < 420; x += 1) {
      var h = RR.hash2(x, 6, 55);
      if (x % 31 === 7) w.props.push(prop('prop_tree', x, 2 + (h * 5 | 0), { solid: true, halfSolid: true }));
      else if (x % 67 === 21) w.props.push(prop('prop_banner', x, 8 + (h * 24 | 0), { solid: true }));
      else if (x % 97 === 33) w.props.push(prop('prop_ruin', x, 6 + (h * 22 | 0), { solid: true, halfSolid: true }));
    }
    w.props.push(prop('prop_lantern_lit', 96, 28, { light: true, glow: { r: 6, color: '#ffb050' }, interact: 'lantern_field_1' }));
    w.props.push(prop('prop_lantern_lit', 268, 26, { light: true, glow: { r: 6, color: '#ffb050' }, interact: 'lantern_field_2' }));
    w.props.push(prop('prop_lantern_lit', 384, 30, { light: true, glow: { r: 6, color: '#ffb050' }, interact: 'lantern_field_3' }));

    w.spawns = [
      { type: 'hollowrider', x: 130, y: 30 }, { type: 'hollowrider', x: 180, y: 18 },
      { type: 'hollowrider', x: 230, y: 32 }, { type: 'hollow', x: 152, y: 24 },
      { type: 'hollow', x: 206, y: 20 }, { type: 'hollow', x: 244, y: 28 },
      { type: 'hollow', x: 292, y: 22 }, { type: 'hollowrider', x: 320, y: 28 },
      { type: 'hollow', x: 352, y: 18 }
    ];
    w.triggers = [
      { x1: 6, x2: 14, y1: 0, y2: 999, id: 'field_intro', once: true },
      { x1: 428, x2: 440, y1: 0, y2: 999, id: 'field_boss', once: true },
      { x1: 508, x2: 518, y1: 0, y2: 999, id: 'field_end', once: true }
    ];
    w.npcs = [];
    w.bossArena = { x1: 440, x2: 506, type: 'cavalier', lockWalls: true };
  }

  function buildGate(w) {
    for (var x = 14; x < 200; x += 1) {
      var h = RR.hash2(x, 9, 44);
      if (x % 37 === 11) w.props.push(prop('prop_ruin', x, 6 + (h * 24 | 0), { solid: true, halfSolid: true }));
      else if (x % 53 === 19) w.props.push(prop('prop_stone', x, 10 + (h * 26 | 0), { solid: true }));
    }
    w.props.push(prop('prop_lantern_lit', 40, 30, { light: true, glow: { r: 6, color: '#ffb050' }, interact: 'lantern_gate_1' }));
    w.props.push(prop('prop_lantern_lit', 150, 26, { light: true, glow: { r: 6, color: '#ffb050' }, interact: 'lantern_gate_2' }));
    w.props.push(prop('prop_gate', 262, 14, { solid: true, halfSolid: true, glow: { r: 8, color: '#5cb8ac' } }));

    w.spawns = [
      { type: 'wisp', x: 66, y: 26 }, { type: 'wisp', x: 78, y: 20 },
      { type: 'wisp', x: 92, y: 32 }, { type: 'sentinel', x: 108, y: 28 },
      { type: 'wisp', x: 122, y: 22 }, { type: 'wisp', x: 136, y: 30 },
      { type: 'sentinel', x: 168, y: 26 }, { type: 'wisp', x: 182, y: 20 },
      { type: 'wisp', x: 196, y: 30 }
    ];
    w.triggers = [
      { x1: 6, x2: 14, y1: 0, y2: 999, id: 'gate_intro', once: true },
      { x1: 212, x2: 222, y1: 0, y2: 999, id: 'gate_boss', once: true }
    ];
    w.npcs = [];
    w.bossArena = { x1: 224, x2: 292, type: 'sun', lockWalls: true };
  }

  var BUILDERS = [buildRoad, buildVillage, buildOrchard, buildField, buildGate];
  var KEYS = ['road', 'village', 'orchard', 'field', 'gate'];

  RR.World = {
    PALETTES: PALETTES,
    build: function (chapterId) {
      var cfg = RR.CHAPTERS[chapterId];
      var w = {
        id: chapterId, key: cfg.key, name: cfg.name, seed: cfg.seed,
        w: cfg.width, h: 56,
        props: [], spawns: [], triggers: [], npcs: [], bossArena: null,
        fired: {}
      };
      BUILDERS[chapterId](w);
      w.palette = PALETTES[cfg.key];
      return w;
    },

    /* Ground cell for a world coordinate. Deterministic per (x,y,seed).
     * Returns {ch, color} or null for void. */
    ground: function (w, x, y, t) {
      if (x < 0 || x >= w.w) return { ch: WALL_CHARS[(RR.hash2(x, y, w.seed) * WALL_CHARS.length) | 0], color: RR.shade(w.palette.wall, 0.7 + RR.hash2(x, y, 3) * 0.6) };
      var pal = w.palette;
      var h1 = RR.hash2(x, y, w.seed);
      var h2 = RR.hash2(x, y, w.seed + 17);
      var h3 = RR.hash2(x, y, w.seed + 41);

      /* side wall curtains - dense glyph clusters like the video edges */
      if (x < 4 || x > w.w - 5) {
        if (h1 > 0.2) {
          return { ch: WALL_CHARS[(h2 * WALL_CHARS.length) | 0],
                   color: RR.shade(h3 > 0.7 ? pal.wallBright : pal.wall, 0.6 + h2 * 0.7) };
        }
        return null;
      }

      /* road band: a dirt path winding through the middle */
      var pathCenter = w.h / 2 + Math.sin(x * 0.045 + w.seed) * 7;
      if (Math.abs(y - pathCenter) < 3.2) {
        if (h1 < 0.55) return { ch: GROUND_CHARS[(h2 * GROUND_CHARS.length) | 0],
          color: RR.shade(h2 > 0.6 ? pal.pathBright : pal.path, 0.7 + h3 * 0.6) };
        return null;
      }

      /* puddles: clustered (2x2) dark pools with bright animated ripples -
       * the wet ground plane signature from the reference renders */
      if (RR.hash2(x >> 1, y >> 1, w.seed + 5) > 0.93 && h1 > 0.3) {
        var rip = (Math.sin(t * 2 + x * 0.9 + y) + 1) / 2;
        var puddleChar = rip > 0.72 ? '\u2248' : PUDDLE_CHARS[(rip * PUDDLE_CHARS.length) | 0];
        var puddleCol = rip > 0.72 ? pal.rainMid : pal.puddle;
        return { ch: puddleChar, color: puddleCol };
      }

      /* wet sheen: bright horizontal streaks in the close (lower) band */
      if (y > w.h * 0.66 && RR.hash2(x, y, w.seed + 61) > 0.90) {
        return { ch: RR.hash2(x, y, w.seed + 62) > 0.5 ? '-' : '~',
                 color: RR.shade(pal.ground, 1.35) };
      }

      /* scattered stones */
      if (h2 > 0.945) {
        return { ch: STONE_CHARS[(h3 * STONE_CHARS.length) | 0],
                 color: RR.shade(pal.stone, 0.75 + h1 * 0.5) };
      }

      /* grass tufts - much denser in the lower (closer) rows */
      var grassP = 0.24 + 0.34 * RR.clamp((y - 14) / 34, 0, 1);
      if (h3 < grassP) {
        var bright = h1 > 0.86;
        return { ch: TUFT_CHARS[(h1 * TUFT_CHARS.length) | 0],
                 color: RR.shade(bright ? pal.tuftBright : pal.tuft, 0.7 + h2 * 0.6) };
      }

      /* base scatter */
      if (h1 < 0.30) {
        return { ch: GROUND_CHARS[(h2 * GROUND_CHARS.length) | 0],
                 color: RR.shade(h2 > 0.5 ? pal.groundBright : pal.ground, 0.6 + h3 * 0.55) };
      }
      return null;
    },

    /* Ambient dither pass: fills empty cells with dim glyph noise so the
     * frame keeps 60%+ coverage like the reference videos. Three dimness
     * tiers, deterministic per cell, weighted toward the lower (closer)
     * rows so the world reads as a ground plane under an emptier sky. */
    ambient: function (w, x, y) {
      var h = RR.hash2(x, y, w.seed + 777);
      var depth = RR.clamp((y - w.h * 0.25) / (w.h * 0.75), 0, 1);
      var p = 0.38 + depth * 0.28;
      if (h > p) return null;
      var pal = w.palette;
      var tier = RR.hash2(x, y, w.seed + 991);
      var ch = GROUND_CHARS[(RR.hash2(x, y, w.seed + 313) * GROUND_CHARS.length) | 0];
      if (tier < 0.55) return { ch: ch, color: pal.amb1 };
      if (tier < 0.85) return { ch: ch, color: pal.amb2 };
      return { ch: tier > 0.96 ? ':' : ch, color: pal.amb3 };
    },

    /* AABB colliders from props + world bounds */
    collides: function (w, x, y, r) {
      if (x < 5 || x > w.w - 6) return true;
      if (y < 2 || y > w.h - 2) return true;
      for (var i = 0; i < w.props.length; i++) {
        var p = w.props[i];
        if (!p.solid) continue;
        var d = RR.Sprites.get(p.name);
        if (!d) continue;
        var ph = p.halfSolid ? d.h * 0.45 : d.h;
        if (x + r > p.x && x - r < p.x + d.w && y + r > p.y + (d.h - ph) && y - r < p.y + d.h) {
          return true;
        }
      }
      return false;
    }
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = RR;
})(typeof window !== 'undefined' ? window : globalThis);
