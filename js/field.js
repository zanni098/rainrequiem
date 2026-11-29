/* ============================================================================
 * RAINREQUIEM - field.js
 * THE FULL-FIELD RENDERER. This module is what makes the frame look like a
 * render-to-ASCII conversion instead of "glyphs drawn on a dark page":
 *
 *   1. Every frame, world+entities are painted as a full-colour VECTOR scene
 *      onto a supersampled offscreen canvas (S=4 px per cell) with Canvas2D:
 *      gradients, silhouettes, rim-light, additive glows, rain curtains.
 *   2. The image is integrated cell-by-cell: each cell receives a luminance
 *      and an average colour.
 *   3. Luminance selects a glyph from the 66-CHARACTER ASCII ramp (with
 *      per-cell blue-noise dithering so mid-tones shimmer like the reference
 *      footage), the colour tints it.
 *   4. Glyph blits go down WHITE from a glyph atlas; one source-in composite
 *      with a cell-resolution colour image colours every glyph on screen in
 *      a single pass. 60fps with ~6000 glyphs per frame.
 *
 * The result: wall-to-wall glyph density, solid silhouettes with interior
 * shading, glow that reads as glyph-density falloff - the language of the
 * reference videos.
 * ========================================================================== */
(function (root) {
  'use strict';
  var RR = root.RR = root.RR || {};

  var COLS = RR.COLS, ROWS = RR.ROWS, CW = RR.CELL_W, CH = RR.CELL_H;
  var W = RR.CANVAS_W, H = RR.CANVAS_H;

  /* Supersampling: scene pixels per cell (in each axis) */
  var S = 4;

  /* The luminance ramp, darkest -> brightest. Classic long ramp so the
   * mid-tones are LETTERS and DIGITS exactly like the reference renders. */
  var RAMP_CHARS = [
    ' ', '.', '`', '\'', '^', '"', ',', ':', ';', 'I', '!', 'i', '~', '+',
    '-', '_', '?', '[', ']', '{', '}', '(', ')', '|', '\\', '/',
    't', 'f', 'j', 'r', 'x', 'n', 'u', 'v', 'c', 'z',
    'X', 'Y', 'U', 'J', 'C', 'L', 'Q', '0', 'O', 'Z',
    'm', 'w', 'q', 'p', 'd', 'b', 'k', 'h', 'a', 'o',
    '*', '#', 'M', 'W', '&', '8', '%', 'B', '$', '@'
  ];
  var RAMP_N = RAMP_CHARS.length;

  /* ------------------------------------------------------------------ *
   * Canvases
   * ------------------------------------------------------------------ */
  var sceneCanvas = null;   /* COLS*S x ROWS*S, the vector scene */
  var sceneCtx = null;
  var glyphCanvas = null;  /* W x H, white glyphs -> coloured glyphs */
  var glyphCtx = null;
  var colorCanvas = null;  /* COLS x ROWS, one pixel per cell */
  var colorCtx = null;
  var colorImage = null;   /* ImageData of colorCanvas */
  var colorData = null;    /* .data */

  var cellLum = new Float32Array(COLS * ROWS);

  function init() {
    if (sceneCanvas) return;
    sceneCanvas = document.createElement('canvas');
    sceneCanvas.width = COLS * S;
    sceneCanvas.height = ROWS * S;
    sceneCtx = sceneCanvas.getContext('2d', { willReadFrequently: true, alpha: false });

    glyphCanvas = document.createElement('canvas');
    glyphCanvas.width = W; glyphCanvas.height = H;
    glyphCtx = glyphCanvas.getContext('2d');

    colorCanvas = document.createElement('canvas');
    colorCanvas.width = COLS; colorCanvas.height = ROWS;
    colorCtx = colorCanvas.getContext('2d');
    colorImage = colorCtx.createImageData(COLS, ROWS);
    colorData = colorImage.data;
  }

  /* ------------------------------------------------------------------ *
   * Frame setup: returns the scene context with a world transform
   * (drawing in CELL units; (0,0) of the view = camera top-left cell).
   * ------------------------------------------------------------------ */
  function begin(camLeft, camTop) {
    init();
    sceneCtx.setTransform(1, 0, 0, 1, 0, 0);
    sceneCtx.globalAlpha = 1;
    sceneCtx.globalCompositeOperation = 'source-over';
    sceneCtx.fillStyle = '#000000';
    sceneCtx.fillRect(0, 0, sceneCanvas.width, sceneCanvas.height);
    sceneCtx.setTransform(S, 0, 0, S, -camLeft * S, -camTop * S);
    return sceneCtx;
  }

  /* Raw scene ctx without camera (screen-cell coordinates 0..COLS) */
  function beginScreen() {
    init();
    sceneCtx.setTransform(1, 0, 0, 1, 0, 0);
    sceneCtx.globalAlpha = 1;
    sceneCtx.globalCompositeOperation = 'source-over';
    sceneCtx.fillStyle = '#000000';
    sceneCtx.fillRect(0, 0, sceneCanvas.width, sceneCanvas.height);
    sceneCtx.setTransform(S, 0, 0, S, 0, 0);
    return sceneCtx;
  }

  /* ------------------------------------------------------------------ *
   * THE PASS: integrate the scene into per-cell luminance + colour,
   * choose glyphs, merge the overlay buffer, composite everything.
   *
   * renderer supplies: .buf (overlay cells), .palette, .flash, .flashColor,
   * .crtOn, ._vignette canvas, ._crt pattern, and any backdrop opts.
   * ------------------------------------------------------------------ */
  function present(renderer, opts) {
    opts = opts || {};
    var i, x, y, idx;
    var buf = renderer.buf;

    /* ---- 1. integrate the vector scene ---- */
    var img = sceneCtx.getImageData(0, 0, sceneCanvas.width, sceneCanvas.height);
    var d = img.data;
    var sw = sceneCanvas.width;

    /* White-glyph slots for the whole ramp, prefetched */
    var rampSlots = new Array(RAMP_N);
    for (i = 0; i < RAMP_N; i++) rampSlots[i] = RR.Atlas.white(RAMP_CHARS[i]);

    var data = colorData;
    var satBoost = 1.28;

    for (y = 0; y < ROWS; y++) {
      var py0 = y * S * sw * 4;                 /* byte offset of block row 0 */
      var row = y * COLS;
      for (x = 0; x < COLS; x++) {
        var px0 = x * S;
        /* four strided samples inside the S x S block (byte indices) */
        var pa = py0 + 1 * sw * 4 + (px0 + 1) * 4;
        var pb = py0 + 1 * sw * 4 + (px0 + 3) * 4;
        var pc = py0 + 3 * sw * 4 + (px0 + 1) * 4;
        var pd = py0 + 3 * sw * 4 + (px0 + 3) * 4;
        var r = d[pa] + d[pb] + d[pc] + d[pd];
        var g = d[pa + 1] + d[pb + 1] + d[pc + 1] + d[pd + 1];
        var b = d[pa + 2] + d[pb + 2] + d[pc + 2] + d[pd + 2];
        r *= 0.25; g *= 0.25; b *= 0.25;

        var lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
        if (lum < 0.004) { cellLum[row + x] = 0; data[idx = (row + x) * 4 + 3] = 0; continue; }

        /* lift the mids a touch so night scenes still read on the ramp */
        var lg = Math.pow(lum, 0.82);

        /* saturation push + brightness lift: the scene colours must stay
         * READABLE as glyph ink even in the dark zones (the reference's
         * night scenes never fade to invisible ink) */
        var lum255 = 0.2126 * r + 0.7152 * g + 0.0722 * b;
        var rr = lum255 + (r - lum255) * satBoost;
        var gg = lum255 + (g - lum255) * satBoost;
        var bb = lum255 + (b - lum255) * satBoost;
        rr = rr * 1.42 + 26; gg = gg * 1.42 + 26; bb = bb * 1.42 + 26;
        if (rr < 0) rr = 0; if (rr > 255) rr = 255;
        if (gg < 0) gg = 0; if (gg > 255) gg = 255;
        if (bb < 0) bb = 0; if (bb > 255) bb = 255;

        cellLum[row + x] = lg;
        var o = (row + x) * 4;
        data[o] = rr; data[o + 1] = gg; data[o + 2] = bb; data[o + 3] = 255;
      }
    }

    /* ---- 2. glyph canvas: white blit per cell ---- */
    var gctx = glyphCtx;
    gctx.setTransform(1, 0, 0, 1, 0, 0);
    gctx.globalCompositeOperation = 'source-over';
    gctx.clearRect(0, 0, W, H);

    var wc = RR.Atlas.whiteCanvas();
    var rampThreshold = 0.0035;   /* below this lum: leave the cell empty */

    for (y = 0; y < ROWS; y++) {
      var rowBase = y * COLS;
      for (x = 0; x < COLS; x++) {
        var cell = buf[rowBase + x];
        var o2 = (rowBase + x) * 4;

        if (cell && cell.a !== 0) {
          /* overlay cell wins: glyph + colour + alpha straight in */
          var slot = RR.Atlas.white(cell.ch);
          gctx.drawImage(wc, slot.col * CW, slot.row * CH, CW, CH, x * CW, y * CH, CW, CH);
          var oc = cell.rgb;
          data[o2] = oc[0]; data[o2 + 1] = oc[1]; data[o2 + 2] = oc[2];
          data[o2 + 3] = Math.round(cell.a * 255);
          continue;
        }

        var lum2 = cellLum[rowBase + x];
        if (lum2 < rampThreshold) { data[o2 + 3] = 0; continue; }

        /* blue-ish noise dither: breaks banding, gives the organic shimmer */
        var dith = (RR.hash2(x, y, 1234) - 0.5) * 1.6;
        var gi = (lum2 * (RAMP_N - 2) + dith) | 0;
        if (gi < 1) gi = 1;
        if (gi > RAMP_N - 1) gi = RAMP_N - 1;
        var s2 = rampSlots[gi];
        gctx.drawImage(wc, s2.col * CW, s2.row * CH, CW, CH, x * CW, y * CH, CW, CH);
        data[o2 + 3] = 255;
      }
    }

    /* ---- 3. colour the glyphs in one composite ---- */
    colorCtx.putImageData(colorImage, 0, 0);
    gctx.globalCompositeOperation = 'source-in';
    gctx.imageSmoothingEnabled = false;
    gctx.drawImage(colorCanvas, 0, 0, W, H);
    gctx.globalCompositeOperation = 'source-over';
    gctx.imageSmoothingEnabled = true;

    /* ---- 4. present to the real canvas ---- */
    var ctx = renderer.ctx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';

    /* backdrop: deep gradient, plus a whisper of the scene colour so even
     * empty sky keeps the chapter mood (never pure flat black) */
    ctx.fillStyle = renderer._bgGradient(ctx);
    ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = opts.wash !== undefined ? opts.wash : 0.22;
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(colorCanvas, 0, 0, W, H);
    ctx.globalAlpha = 1;

    ctx.drawImage(glyphCanvas, 0, 0);

    /* vignette (multiply) */
    if (renderer._vignette) {
      ctx.globalCompositeOperation = 'multiply';
      ctx.drawImage(renderer._vignette, 0, 0);
      ctx.globalCompositeOperation = 'source-over';
    }

    /* lightning / surge flash */
    if (renderer.flash > 0.01) {
      ctx.globalAlpha = Math.min(0.75, renderer.flash);
      ctx.fillStyle = renderer.flashColor;
      ctx.fillRect(0, 0, W, H);
      ctx.globalAlpha = 1;
    }

    /* CRT scanlines */
    if (renderer.crtOn && renderer._crtPattern) {
      ctx.fillStyle = renderer._crtPattern;
      ctx.fillRect(0, 0, W, H);
    }
  }

  /* Integrate an arbitrary small canvas to glyph cells (used for the
   * dialogue portraits: vector faces -> dense glyph portraits). */
  function canvasToCells(canvas, cols, rows) {
    init();
    var c2 = document.createElement('canvas');
    c2.width = cols * S; c2.height = rows * S;
    var cx = c2.getContext('2d', { willReadFrequently: true, alpha: false });
    cx.fillStyle = '#000';
    cx.fillRect(0, 0, c2.width, c2.height);
    cx.drawImage(canvas, 0, 0, c2.width, c2.height);
    var img = cx.getImageData(0, 0, c2.width, c2.height);
    var dd = img.data;
    var out = new Array(cols * rows);
    for (var y = 0; y < rows; y++) {
      for (var x = 0; x < cols; x++) {
        var pa = ((y * S + 1) * c2.width + x * S + 1) * 4;
        var pb = ((y * S + 1) * c2.width + x * S + 3) * 4;
        var pc = ((y * S + 3) * c2.width + x * S + 1) * 4;
        var pd = ((y * S + 3) * c2.width + x * S + 3) * 4;
        var r = (dd[pa] + dd[pb] + dd[pc] + dd[pd]) * 0.25;
        var g = (dd[pa + 1] + dd[pb + 1] + dd[pc + 1] + dd[pd + 1]) * 0.25;
        var b = (dd[pa + 2] + dd[pb + 2] + dd[pc + 2] + dd[pd + 2]) * 0.25;
        var lum = Math.pow((0.2126 * r + 0.7152 * g + 0.0722 * b) / 255, 0.82);
        if (lum < 0.01) { out[y * cols + x] = null; continue; }
        var dith = (RR.hash2(x + 991, y + 331, 55) - 0.5) * 1.6;
        var gi = (lum * (RAMP_N - 2) + dith) | 0;
        if (gi < 1) gi = 1; if (gi > RAMP_N - 1) gi = RAMP_N - 1;
        var rgb = [r | 0, g | 0, b | 0];
        var hex = '#' + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
        out[y * cols + x] = { ch: RAMP_CHARS[gi], rgb: rgb, hex: hex };
      }
    }
    return out;
  }

  RR.Field = {
    __debug: function () {
      return {
        scene: sceneCanvas, glyph: glyphCanvas, color: colorCanvas,
        cellLum: cellLum, colorData: colorData
      };
    },
    S: S,
    RAMP_CHARS: RAMP_CHARS,
    begin: begin,
    beginScreen: beginScreen,
    present: present,
    canvasToCells: canvasToCells,
    scene: function () { return sceneCanvas; }
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = RR;
})(typeof window !== 'undefined' ? window : globalThis);
