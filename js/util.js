/* ============================================================================
 * RAINREQUIEM - util.js
 * Deterministic RNG, hashing, math helpers.
 * ========================================================================== */
(function (root) {
  'use strict';
  var RR = root.RR = root.RR || {};

  /* Mulberry32 - small, fast, deterministic seeded PRNG */
  RR.Rng = function (seed) {
    var a = seed >>> 0;
    return {
      next: function () {
        a |= 0; a = (a + 0x6D2B79F5) | 0;
        var t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      },
      int: function (n) { return Math.floor(this.next() * n); },
      range: function (lo, hi) { return lo + this.next() * (hi - lo); },
      pick: function (arr) { return arr[Math.floor(this.next() * arr.length)]; }
    };
  };

  /* Integer hash -> [0,1). Used for per-cell terrain without storing it. */
  RR.hash2 = function (x, y, seed) {
    var h = seed >>> 0;
    h = Math.imul(h ^ (x >>> 0), 0x85EBCA6B);
    h = Math.imul(h ^ (h >>> 13), 0xC2B2AE35);
    h ^= y >>> 0;
    h = Math.imul(h ^ (h >>> 16), 0x735A2D97);
    h ^= h >>> 15;
    return (h >>> 0) / 4294967296;
  };

  RR.clamp = function (v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); };
  RR.lerp = function (a, b, t) { return a + (b - a) * t; };
  RR.dist = function (ax, ay, bx, by) { var dx = bx - ax, dy = by - ay; return Math.sqrt(dx * dx + dy * dy); };
  RR.dist2 = function (ax, ay, bx, by) { var dx = bx - ax, dy = by - ay; return dx * dx + dy * dy; };
  RR.sign = function (v) { return v > 0 ? 1 : (v < 0 ? -1 : 0); };
  RR.angleLerp = function (a, b, t) {
    var d = b - a;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    return a + d * t;
  };

  /* Luminance ramps used for "dense glyph shading" (bright -> dark).
   * Order matches classic ASCII-shading convention from the reference videos. */
  RR.RAMP_FULL  = '@#%&8WMNMS=+>;-:,. ';
  RR.RAMP_SOFT  = '@%8#NMS=;:. ';
  RR.RAMP_GRASS = '~"\'`,;:. ';

  RR.pad = function (s, n) {
    s = String(s);
    while (s.length < n) s = s + ' ';
    return s.slice(0, n);
  };

  /* ---------------- color utilities (cached, DOM-free) ------------- */
  var shadeCache = {};
  RR.shade = function (hex, f) {
    var k = hex + '|' + f;
    if (shadeCache[k]) return shadeCache[k];
    var r = parseInt(hex.slice(1, 3), 16), g = parseInt(hex.slice(3, 5), 16), b = parseInt(hex.slice(5, 7), 16);
    r = RR.clamp(Math.round(r * f), 0, 255); g = RR.clamp(Math.round(g * f), 0, 255); b = RR.clamp(Math.round(b * f), 0, 255);
    var out = 'rgb(' + r + ',' + g + ',' + b + ')';
    shadeCache[k] = out;
    return out;
  };

  var mixCache = {};
  RR.mix = function (hexA, hexB, t) {
    var k = hexA + hexB + '|' + (Math.round(t * 100));
    if (mixCache[k]) return mixCache[k];
    var r1 = parseInt(hexA.slice(1, 3), 16), g1 = parseInt(hexA.slice(1, 3), 16);
    var ar = parseInt(hexA.slice(1, 3), 16), ag = parseInt(hexA.slice(3, 5), 16), ab = parseInt(hexA.slice(5, 7), 16);
    var br = parseInt(hexB.slice(1, 3), 16), bg = parseInt(hexB.slice(3, 5), 16), bb = parseInt(hexB.slice(5, 7), 16);
    var r = Math.round(ar + (br - ar) * t), g = Math.round(ag + (bg - ag) * t), b = Math.round(ab + (bb - ab) * t);
    var out = 'rgb(' + r + ',' + g + ',' + b + ')';
    mixCache[k] = out;
    return out;
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = RR;
})(typeof window !== 'undefined' ? window : globalThis);
