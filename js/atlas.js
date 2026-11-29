/* ============================================================================
 * RAINREQUIEM - atlas.js
 * Lazy glyph atlas: every (glyph, color) pair is rendered once into an
 * offscreen canvas and then blitted with drawImage. This is what allows
 * ~6000 colored glyphs per frame at 60fps in Canvas2D.
 * ========================================================================== */
(function (root) {
  'use strict';
  var RR = root.RR = root.RR || {};

  var ATLAS_COLS = 32;
  var slotW = RR.CELL_W, slotH = RR.CELL_H;
  var atlasCanvas = null;
  var atlasRows = 0;
  var map = {};          // key -> {x,y}
  var fontStr = 'bold 13px "DejaVu Sans Mono", "Menlo", "Consolas", monospace';
  var ctx = null;

  function ensureCtx() {
    if (!atlasCanvas) {
      atlasCanvas = document.createElement('canvas');
      atlasCanvas.width = ATLAS_COLS * slotW;
      atlasCanvas.height = 64 * slotH;   // room for ~2000 pairs, grows below
      ctx = atlasCanvas.getContext('2d', { alpha: true });
      ctx.font = fontStr;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
    }
    return ctx;
  }

  function key(ch, color) { return ch + '\u0001' + color; }

  function get(ch, color) {
    var k = key(ch, color);
    var s = map[k];
    if (s) return s;
    var c = ensureCtx();
    var n = Object.keys(map).length;
    var col = n % ATLAS_COLS, row = Math.floor(n / ATLAS_COLS);
    var maxRows = atlasCanvas.height / slotH;
    if (row >= maxRows) {
      /* grow atlas */
      var bigger = document.createElement('canvas');
      bigger.width = atlasCanvas.width;
      bigger.height = atlasCanvas.height + 64 * slotH;
      var bc = bigger.getContext('2d');
      bc.drawImage(atlasCanvas, 0, 0);
      atlasCanvas = bigger;
      ctx = bc;
      ctx.font = fontStr;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
    }
    var x = col * slotW + slotW / 2;
    var y = row * slotH + slotH / 2 + 1;
    ctx.fillStyle = color;
    ctx.fillText(ch, x, y);
    s = map[k] = { col: col, row: row };
    return s;
  }

  RR.Atlas = {
    get: get,
    canvas: function () { return atlasCanvas; },
    COLS: ATLAS_COLS,
    primed: function () { return atlasCanvas !== null; }
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = RR;
})(typeof window !== 'undefined' ? window : globalThis);
