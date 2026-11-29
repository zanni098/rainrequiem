/* ============================================================================
 * RAINREQUIEM - world.js  (v2)
 * Chapter construction: props, spawns, story triggers, NPCs, boss arenas
 * and per-chapter palettes. Visual ground/sky painting lives in scenes.js;
 * colliders use the art library's prop sizes.
 *
 * Palettes are derived from the reference videos:
 *   ch1 teal rain field, ch2 lantern-warm village, ch3 lavender orchard
 *   with ember doors, ch4 near-black hollow field, ch5 pale-cyan gate.
 * ========================================================================== */
(function (root) {
  'use strict';
  var RR = root.RR = root.RR || {};

  var PALETTES = {
    road: {
      bgTop: '#03070c', bgMid: '#071014', bgBot: '#0b1218', horizon: '#0e1a1c',
      ground: '#33584c', groundBright: '#4c7a6a', groundDim: '#22423a', groundFar: '#0e1a1e',
      amb1: '#101d1a', amb2: '#173028', amb3: '#1f4038',
      tuft: '#2e5a4a', tuftBright: '#60c8a0',
      stone: '#39544e', path: '#554b3e', pathBright: '#6b6050',
      puddle: '#1c3038', puddleBright: '#2e525c',
      rainNear: '#9fd4c8', rainMid: '#6fae9a', rainFar: '#3d5a52',
      dust: '#35504e', wall: '#0d1618', wallBright: '#1e333c',
      ridgeFar: '#0c171d', ridgeNear: '#11232a', curtain: 'rgba(96,150,142,0.16)',
      ui: '#9fd4c8', uiDim: '#4a6a62'
    },
    village: {
      bgTop: '#04070d', bgMid: '#091016', bgBot: '#0f151d', horizon: '#141c20',
      ground: '#3d5048', groundBright: '#5e7466', groundDim: '#2a3c34', groundFar: '#0f181e',
      amb1: '#121c16', amb2: '#1a2a20', amb3: '#233828',
      tuft: '#33584c', tuftBright: '#55a88c',
      stone: '#44524c', path: '#5c5244', pathBright: '#726550',
      puddle: '#223644', puddleBright: '#354f60',
      rainNear: '#9fd4c8', rainMid: '#6fae9a', rainFar: '#3d5a52',
      dust: '#42505c', wall: '#131a20', wallBright: '#2a3a46',
      ridgeFar: '#0c151b', ridgeNear: '#111f26', curtain: 'rgba(96,150,142,0.16)',
      ui: '#ffd9a0', uiDim: '#8a6a4a'
    },
    orchard: {
      bgTop: '#070610', bgMid: '#0d0a16', bgBot: '#120e1e', horizon: '#191226',
      ground: '#585088', groundBright: '#766cb0', groundDim: '#3c3468', groundFar: '#1c1430',
      amb1: '#181430', amb2: '#221c3e', amb3: '#2c2450',
      tuft: '#5c3a94', tuftBright: '#8058c0',
      stone: '#544c74', path: '#584c64', pathBright: '#6e6078',
      puddle: '#241e3c', puddleBright: '#3a3160',
      rainNear: '#9fd4c8', rainMid: '#6fae9a', rainFar: '#3d5a52',
      dust: '#574e78', wall: '#141024', wallBright: '#2a2440',
      ridgeFar: '#120e1e', ridgeNear: '#191430', curtain: 'rgba(120,140,180,0.14)',
      ui: '#ffb050', uiDim: '#8a5a30'
    },
    field: {
      bgTop: '#02040a', bgMid: '#050a10', bgBot: '#090f16', horizon: '#0d1620',
      ground: '#2b4450', groundBright: '#40616e', groundDim: '#1c2f38', groundFar: '#0c161c',
      amb1: '#0d181d', amb2: '#13232a', amb3: '#1a2f36',
      tuft: '#2e5a4a', tuftBright: '#4a8a70',
      stone: '#313f48', path: '#4a443a', pathBright: '#5c5548',
      puddle: '#16262e', puddleBright: '#28424e',
      rainNear: '#c8e8e0', rainMid: '#7fbfa8', rainFar: '#43605a',
      dust: '#2c3a46', wall: '#0d151c', wallBright: '#1c2932',
      ridgeFar: '#0a1116', ridgeNear: '#0e1a20', curtain: 'rgba(110,160,150,0.18)',
      ui: '#c8e8e0', uiDim: '#5a7a72'
    },
    gate: {
      bgTop: '#03060e', bgMid: '#070d16', bgBot: '#0c1320', horizon: '#101a26',
      ground: '#31485c', groundBright: '#4a6a84', groundDim: '#22394c', groundFar: '#0e1826',
      amb1: '#101a24', amb2: '#16242f', amb3: '#1d2f3c',
      tuft: '#39625a', tuftBright: '#5cb8ac',
      stone: '#34404c', path: '#4e5258', pathBright: '#646a72',
      puddle: '#1c2e40', puddleBright: '#31485e',
      rainNear: '#b8e4dc', rainMid: '#7fbfa8', rainFar: '#43605a',
      dust: '#35455a', wall: '#101a24', wallBright: '#26364a',
      ridgeFar: '#0a121a', ridgeNear: '#101c28', curtain: 'rgba(110,170,170,0.17)',
      ui: '#9fe8dc', uiDim: '#4a6a66'
    }
  };

  function prop(name, x, y, opts) {
    var o = opts || {};
    return {
      name: name, x: x, y: y,
      solid: !!o.solid, light: !!o.light,
      glow: o.glow || null,
      interact: o.interact || null,
      halfSolid: !!o.halfSolid
    };
  }

  /* --------------------------------------------------------------- *
   * Chapter builders
   * --------------------------------------------------------------- */
  function buildRoad(w) {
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
      { id: 'orven', sprite: 'npc_orven', x: 20, y: 26, dir: 1 }
    ];
    w.bossArena = { x1: 336, x2: 340, type: null };
  }

  function buildVillage(w) {
    w.props.push(prop('prop_house', 30, 4, { solid: true }));
    w.props.push(prop('prop_house', 52, 6, { solid: true }));
    w.props.push(prop('prop_house', 112, 4, { solid: true }));
    w.props.push(prop('prop_house', 132, 7, { solid: true }));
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
      { id: 'marek', sprite: 'npc_marek', x: 62, y: 30, dir: -1 },
      { id: 'seli', sprite: 'npc_seli', x: 98, y: 30, dir: 1 },
      { id: 'pip', sprite: 'npc_pip', x: 142, y: 28, dir: -1 }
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

  RR.World = {
    PALETTES: PALETTES,
    build: function (chapterId) {
      var cfg = RR.CHAPTERS[chapterId];
      var w = {
        id: chapterId, key: cfg.key, name: cfg.name, seed: cfg.seed,
        w: cfg.width, h: 56,
        props: [], spawns: [], triggers: [], npcs: [], bossArena: null,
        fired: {},
        rainDensity: cfg.rainDensity, wind: cfg.wind, thunder: !!cfg.thunder
      };
      BUILDERS[chapterId](w);
      w.palette = PALETTES[cfg.key];
      return w;
    },

    /* AABB colliders from props + world bounds */
    collides: function (w, x, y, r) {
      if (x < 5 || x > w.w - 6) return true;
      if (y < 2 || y > w.h - 2) return true;
      for (var i = 0; i < w.props.length; i++) {
        var p = w.props[i];
        if (!p.solid) continue;
        var d = RR.Art ? RR.Art.ART_SIZES[p.name] : null;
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
