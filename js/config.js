/* ============================================================================
 * RAINREQUIEM - config.js
 * Global constants, grid geometry and balance tuning.
 * Classic script (no ES modules) so the game also runs from file:// and
 * inside `node --test` harnesses. Everything hangs off window.RR (or global).
 * ========================================================================== */
(function (root) {
  'use strict';

  var RR = root.RR = root.RR || {};

  /* ------------------------------------------------------------------ *
   *  Render grid
   * ------------------------------------------------------------------ */
  RR.CELL_W = 10;    // px per glyph cell
  RR.CELL_H = 15;    // px per glyph cell
  RR.COLS = 104;     // visible columns
  RR.ROWS = 48;      // visible rows
  RR.CANVAS_W = RR.CELL_W * RR.COLS;   // 1044
  RR.CANVAS_H = RR.CELL_H * RR.ROWS;   // 750

  /* ------------------------------------------------------------------ *
   *  Simulation
   * ------------------------------------------------------------------ */
  RR.TICK = 1 / 60;          // fixed timestep
  RR.MAX_FRAME = 0.1;        // clamp dt so tab-switch cannot explode the sim

  /* ------------------------------------------------------------------ *
   *  Player balance
   * ------------------------------------------------------------------ */
  RR.PLAYER = {
    walkSpeed: 8.2,          // cells / second
    rideSpeed: 15.5,         // cells / second (mounted)
    maxHp: 100,
    hpPerVigor: 14,
    attackDamage: 10,
    damagePerEdge: 4,
    speedPerSwift: 0.55,
    attackCooldown: 0.38,    // s
    attackArc: Math.PI * 0.72,
    attackRange: 3.4,        // cells
    dashSpeed: 26,
    dashTime: 0.16,
    dashCooldown: 0.55,
    dashIFrames: 0.22,
    hurtIFrames: 0.9,
    emberMax: 100,
    emberPerHit: 7,
    surgeCost: 60,
    surgeRadius: 6.5,
    surgeDamage: 26,
    surgeStun: 1.6,
    mountCooldown: 0.6
  };

  /* ------------------------------------------------------------------ *
   *  XP curve:  level n requires xpForLevel(n) total XP
   * ------------------------------------------------------------------ */
  RR.xpForLevel = function (n) { return Math.round(28 * n * n + 22 * n); };
  RR.MAX_LEVEL = 10;

  /* ------------------------------------------------------------------ *
   *  The Damp - memory erosion by the rain
   * ------------------------------------------------------------------ */
  RR.DAMP = {
    rate: 1 / 26,            // fraction per second in open rain
    clearRate: 1 / 7,        // fraction per second near a lit lantern
    hollowHpLoss: 0.10       // max HP chunk lost when fully Hollowed once
  };

  /* ------------------------------------------------------------------ *
   *  Chapters
   * ------------------------------------------------------------------ */
  RR.CHAPTERS = [
    { id: 0, key: 'road',    name: 'I. THE DROWNED ROAD',  seed: 1337, width: 340,
      rainDensity: 0.85, wind: 0.55, thunder: true, music: 'road' },
    { id: 1, key: 'village', name: 'II. LANTERNREACH',     seed: 8842, width: 300,
      rainDensity: 0.62, wind: 0.3,  thunder: false, music: 'village' },
    { id: 2, key: 'orchard', name: 'III. THE EMBER DOORS', seed: 5150, width: 380,
      rainDensity: 0.45, wind: 0.2,  thunder: false, music: 'orchard' },
    { id: 3, key: 'field',   name: 'IV. THE HOLLOW FIELD', seed: 9901, width: 520,
      rainDensity: 1.0,  wind: 0.85, thunder: true, music: 'field' },
    { id: 4, key: 'gate',    name: 'V. THE WEEPING GATE',  seed: 4242, width: 300,
      rainDensity: 1.0,  wind: 0.7,  thunder: true, music: 'gate' }
  ];

  /* ------------------------------------------------------------------ *
   *  Save key
   * ------------------------------------------------------------------ */
  RR.SAVE_KEY = 'rainrequiem.save.v1';
  RR.SETTINGS_KEY = 'rainrequiem.settings.v1';

  /* UMD-ish export for node tests */
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = RR;
  }
})(typeof window !== 'undefined' ? window : globalThis);
