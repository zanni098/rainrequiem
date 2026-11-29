/* ============================================================================
 * RAINREQUIEM - atlas.js  (v2 field edition)
 * Two atlases:
 *   1. WHITE atlas  - one slot per GLYPH (no color) used by the field pass.
 *                      Every cell of the frame is a white glyph blit; color is
 *                      applied afterwards by a single source-in composite, so
 *                      6000+ colored glyphs per frame cost ~6000 cheap blits.
 *   2. PAIR atlas   - classic (glyph,color) cache used for overlay cells
 *                      (HUD, dialogue, particles) drawn after the field.
 * ========================================================================== */
(function (root) {
  'use strict';
  var RR = root.RR = root.RR || {};

  var CW = RR.CELL_W, CH = RR.CELL_H;
  var fontStr = 'bold ' + (CH - 2) + 'px "DejaVu Sans Mono", "Menlo", "Consolas", monospace';

  /* ------------------------------------------------------------------ *
   * WHITE atlas
   * ------------------------------------------------------------------ */
  var ATLAS_COLS = 24;
  var whiteCanvas = null;
  var whiteMap = {};        /* ch -> {col,row} */
  var whiteCtx = null;

  function white(ch) {
    var s = whiteMap[ch];
    if (s) return s;
    if (!whiteCanvas) {
      whiteCanvas = document.createElement('canvas');
      whiteCanvas.width = ATLAS_COLS * CW;
      whiteCanvas.height = 26 * CH;
      whiteCtx = whiteCanvas.getContext('2d', { alpha: true });
      whiteCtx.font = fontStr;
      whiteCtx.textAlign = 'center';
      whiteCtx.textBaseline = 'middle';
      whiteCtx.fillStyle = '#ffffff';
    }
    var n = Object.keys(whiteMap).length;
    var col = n % ATLAS_COLS, row = (n / ATLAS_COLS) | 0;
    whiteCtx.fillText(ch, col * CW + CW / 2, row * CH + CH / 2 + 1);
    s = whiteMap[ch] = { col: col, row: row };
    return s;
  }

  function whiteCanvasRef() { return whiteCanvas; }

  /* ------------------------------------------------------------------ *
   * PAIR atlas (overlay glyphs, direct color)
   * ------------------------------------------------------------------ */
  var P_COLS = 32;
  var pairCanvas = null;
  var pairMap = {};
  var pairCtx = null;

  function pair(ch, color) {
    var k = ch + '\u0001' + color;
    var s = pairMap[k];
    if (s) return s;
    if (!pairCanvas) {
      pairCanvas = document.createElement('canvas');
      pairCanvas.width = P_COLS * CW;
      pairCanvas.height = 48 * CH;
      pairCtx = pairCanvas.getContext('2d', { alpha: true });
      pairCtx.font = fontStr;
      pairCtx.textAlign = 'center';
      pairCtx.textBaseline = 'middle';
    }
    var n = Object.keys(pairMap).length;
    var col = n % P_COLS, row = (n / P_COLS) | 0;
    if (row >= pairCanvas.height / CH) {
      var bigger = document.createElement('canvas');
      bigger.width = pairCanvas.width;
      bigger.height = pairCanvas.height + 48 * CH;
      var bc = bigger.getContext('2d');
      bc.drawImage(pairCanvas, 0, 0);
      pairCanvas = bigger;
      pairCtx = bc;
      pairCtx.font = fontStr;
      pairCtx.textAlign = 'center';
      pairCtx.textBaseline = 'middle';
    }
    pairCtx.fillStyle = color;
    pairCtx.fillText(ch, col * CW + CW / 2, row * CH + CH / 2 + 1);
    s = pairMap[k] = { col: col, row: row };
    return s;
  }

  RR.Atlas = {
    white: white,
    whiteCanvas: whiteCanvasRef,
    pair: pair,
    pairCanvas: function () { return pairCanvas; },
    PAIR_COLS: P_COLS,
    primed: function () { return whiteCanvas !== null; }
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = RR;
})(typeof window !== 'undefined' ? window : globalThis);
