/* RAINREQUIEM unit tests - pure logic modules, no browser needed.
 * Run: node --test tests/  */
import { test } from 'node:test';
import assert from 'node:assert/strict';

/* The game modules are UMD-ish: they attach to globalThis.RR. */
global.window = undefined;
const { createRequire } = await import('node:module');
const require2 = createRequire(import.meta.url);
const RR = require2('../js/config.js');
require2('../js/util.js');
require2('../js/art.js');
require2('../js/ui.js');
require2('../js/world.js');
require2('../js/save.js');
require2('../js/story.js');

test('config: grid geometry is consistent', () => {
  assert.equal(RR.CANVAS_W, RR.CELL_W * RR.COLS);
  assert.equal(RR.CANVAS_H, RR.CELL_H * RR.ROWS);
  assert.ok(RR.COLS >= 100 && RR.COLS <= 130, 'grid stays dense');
});

test('util: rng is deterministic per seed', () => {
  const a = RR.Rng(42), b = RR.Rng(42);
  for (let i = 0; i < 100; i++) assert.equal(a.next(), b.next());
});

test('util: hash2 is stable and bounded', () => {
  assert.equal(RR.hash2(10, 20, 7), RR.hash2(10, 20, 7));
  for (let x = 0; x < 50; x++) {
    const v = RR.hash2(x, x * 3, 99);
    assert.ok(v >= 0 && v < 1);
  }
});

test('art: the shared colour scheme is complete', () => {
  const C = RR.Art.C;
  for (const k of ['horseBody', 'horseLit', 'cloak', 'cloakLit', 'steel',
                   'hollowBody', 'emberCore', 'stoneBody', 'wispCore']) {
    assert.ok(C[k] && C[k].startsWith('#'), k + ' is a hex colour');
  }
});

test('art: the full cast of draw functions exists', () => {
  for (const fn of ['rider', 'veyraFoot', 'hollow', 'gribbet', 'emberwraith',
                    'thornhusk', 'hollowRider', 'wisp', 'sentinel',
                    'gardener', 'cavalier', 'sunBoss', 'prop', 'npc',
                    'portraitCanvas']) {
    assert.equal(typeof RR.Art[fn], 'function', fn + ' missing');
  }
});

test('world: all five chapters build deterministically', () => {
  for (let id = 0; id < 5; id++) {
    const w1 = RR.World.build(id);
    const w2 = RR.World.build(id);
    assert.equal(w1.w, w2.w);
    assert.ok(w1.props.length > 3, 'chapter ' + id + ' has props');
    assert.ok(w1.palette.bgTop.startsWith('#'));
    /* weather + palette stay attached for the scene painters */
    assert.equal(w1.rainDensity, w2.rainDensity);
    assert.ok(w1.palette.ground && w1.palette.rainNear);
    assert.ok(w1.triggers.length >= 2, 'chapter ' + id + ' has triggers');
  }
});

test('world: triggers cover the story beats', () => {
  const ids = [];
  for (let id = 0; id < 5; id++) {
    RR.World.build(id).triggers.forEach(t => ids.push(t.id));
  }
  for (const need of [
    'road_orven', 'road_first_rain', 'road_miniboss', 'road_end',
    'village_arrive', 'village_fence', 'village_end',
    'orchard_intro', 'orchard_boss',
    'field_intro', 'field_boss',
    'gate_intro', 'gate_boss'
  ]) {
    assert.ok(ids.includes(need), 'trigger missing: ' + need);
  }
});

test('world: colliders block at the edges', () => {
  const w = RR.World.build(0);
  assert.ok(RR.World.collides(w, 2, 28, 0.8), 'left wall solid');
  assert.ok(RR.World.collides(w, w.w - 2, 28, 0.8), 'right wall solid');
  assert.ok(!RR.World.collides(w, 55, 34, 0.8), 'mid-road walkable');
});

test('save: validate rejects garbage and accepts well-formed data', () => {
  assert.equal(RR.Save.validate(null), false);
  assert.equal(RR.Save.validate({}), false);
  assert.equal(RR.Save.validate({ v: 2, chapter: 0 }), false);
  assert.equal(RR.Save.validate({
    v: 1, chapter: 3,
    player: { hp: 50, maxHp: 100, stats: { vigor: 1 } },
    flags: { hasHorse: true }
  }), true);
});

test('story: all three endings have text', () => {
  for (const id of ['dawn', 'vigil', 'hollow']) {
    const lines = RR.Story.ENDING_TEXT[id];
    assert.ok(lines.length >= 10, id + ' ending has substance');
    const joined = lines.join(' ');
    assert.ok(joined.length > 300, id + ' ending is real prose');
  }
});

test('progression: xp curve is strictly increasing', () => {
  for (let n = 1; n < RR.MAX_LEVEL; n++) {
    assert.ok(RR.xpForLevel(n) < RR.xpForLevel(n + 1));
  }
});

test('logo: width matches render advance', () => {
  const cells = [];
  const wr = (x, y, ch, color) => cells.push([x, y, ch]);
  const w = RR.LogoFont.width('RAINREQUIEM');
  RR.LogoFont.render('RAINREQUIEM', wr, 0, 0, {});
  const maxX = Math.max(...cells.map(c => c[0]));
  assert.equal(maxX, w - 1, 'letters do not overlap or gap');
});
