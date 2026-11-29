/* ============================================================================
 * RAINREQUIEM - renderer.js
 * Layered composition: background gradient -> far glyph dust (parallax) ->
 * far rain -> terrain -> props/entities (y-sorted) -> effects -> near rain ->
 * vignette -> lightning flash -> CRT scanlines -> HUD (from ui.js).
 *
 * The frame is a COLS x ROWS cell buffer; each cell holds {ch, color}.
 * Atlas blits make ~5800 colored glyphs per frame cheap.
 * ========================================================================== */
(function (root) {
  'use strict';
  var RR = root.RR = root.RR || {};

  var COLS = RR.COLS, ROWS = RR.ROWS, CW = RR.CELL_W, CH = RR.CELL_H;

  function Renderer(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.buf = new Array(COLS * ROWS);
    this.cam = { x: 0, y: 0, shakeX: 0, shakeY: 0, shakeT: 0, shakeAmp: 0 };
    this.palette = null;
    this._gradCache = {};
    this._vignette = null;
    this._crt = null;
    this.crtOn = false;
    this.flash = 0;          // white lightning flash 0..1
    this.flashColor = '#dfeef2';
    this.slowmo = 0;
  }

  /* ---------------- cell buffer ---------------- */
  Renderer.prototype.clearBuf = function () {
    var b = this.buf;
    for (var i = 0; i < b.length; i++) b[i] = null;
  };

  Renderer.prototype.scr = function (x, y, ch, color) {
    x = x | 0; y = y | 0;
    if (x < 0 || x >= COLS || y < 0 || y >= ROWS) return;
    this.buf[y * COLS + x] = ch ? { ch: ch, color: color } : null;
  };

  Renderer.prototype.scrAlpha = function (x, y, ch, color, a) {
    if (a >= 0.85) return this.scr(x, y, ch, color);
    if (a < 0.12) return;
    this.scr(x, y, ch, RR.shade(color, 0.25 + a * 0.6));
  };

  Renderer.prototype.wr = function (wx, wy, ch, color) {
    var sx = (wx - this.camLeft()) | 0;
    var sy = (wy - this.camTop()) | 0;
    this.scr(sx, sy, ch, color);
  };

  Renderer.prototype.camLeft = function () {
    return Math.round(this.cam.x - COLS / 2 + this.cam.shakeX);
  };
  Renderer.prototype.camTop = function () {
    return Math.round(this.cam.y - ROWS / 2 + this.cam.shakeY);
  };
  Renderer.prototype.worldToScreen = function (wx, wy) {
    return { x: (wx - this.camLeft()) | 0, y: (wy - this.camTop()) | 0 };
  };
  Renderer.prototype.screenToWorld = function (sx, sy) {
    return { x: sx + this.camLeft(), y: sy + this.camTop() };
  };

  /* ---------------- text helpers ---------------- */
  Renderer.prototype.text = function (str, x, y, color) {
    for (var i = 0; i < str.length; i++) {
      if (str[i] !== ' ') this.scr(x + i, y, str[i], color);
    }
  };
  Renderer.prototype.textWorld = function (str, wx, wy, color) {
    var p = this.worldToScreen(wx, wy);
    this.text(str, p.x, p.y, color);
  };
  Renderer.prototype.textC = function (str, cx, y, color) {
    this.text(str, Math.round(cx - str.length / 2), y, color);
  };

  Renderer.prototype.panel = function (x, y, w, h, opts) {
    opts = opts || {};
    var border = opts.border || '#7fbfa8';
    var fill = opts.fill || ' ';
    var fillCol = opts.fillColor;
    for (var r = 0; r < h; r++) {
      for (var c = 0; c < w; c++) {
        var ch = fill, col = fillCol;
        if (r === 0 && c === 0) { ch = '\u250c'; col = border; }
        else if (r === 0 && c === w - 1) { ch = '\u2510'; col = border; }
        else if (r === h - 1 && c === 0) { ch = '\u2514'; col = border; }
        else if (r === h - 1 && c === w - 1) { ch = '\u2518'; col = border; }
        else if (r === 0 || r === h - 1) { ch = '\u2500'; col = border; }
        else if (c === 0 || c === w - 1) { ch = '\u2502'; col = border; }
        this.scr(x + c, y + r, ch, col);
      }
    }
  };

  /* ---------------- camera ---------------- */
  Renderer.prototype.follow = function (wx, wy, worldW, worldH, dt, snap) {
    var t = snap ? 1 : Math.min(1, dt * 5.5);
    var tx = RR.clamp(wx, COLS / 2, Math.max(COLS / 2, worldW - COLS / 2));
    var ty = RR.clamp(wy, ROWS / 2, Math.max(ROWS / 2, worldH - ROWS / 2));
    this.cam.x += (tx - this.cam.x) * t;
    this.cam.y += (ty - this.cam.y) * t;
  };

  Renderer.prototype.shake = function (amp, time) {
    this.cam.shakeAmp = Math.max(this.cam.shakeAmp, amp);
    this.cam.shakeT = Math.max(this.cam.shakeT, time);
  };

  Renderer.prototype.updateShake = function (dt) {
    if (this.cam.shakeT > 0) {
      this.cam.shakeT -= dt;
      var a = this.cam.shakeAmp * Math.min(1, this.cam.shakeT * 3);
      this.cam.shakeX = (Math.random() * 2 - 1) * a;
      this.cam.shakeY = (Math.random() * 2 - 1) * a * 0.6;
      if (this.cam.shakeT <= 0) { this.cam.shakeAmp = 0; this.cam.shakeX = 0; this.cam.shakeY = 0; }
    }
  };

  /* ---------------- overlays ---------------- */
  Renderer.prototype.setPalette = function (pal) {
    this.palette = pal;
  };

  Renderer.prototype._bgGradient = function (ctx) {
    var pal = this.palette || { bgTop: '#0a0f16', bgBot: '#0d141c' };
    var key = pal.bgTop + pal.bgBot;
    var g = this._gradCache[key];
    if (!g) {
      g = ctx.createLinearGradient(0, 0, 0, RR.CANVAS_H);
      g.addColorStop(0, pal.bgTop);
      g.addColorStop(0.55, pal.bgMid || pal.bgBot);
      g.addColorStop(1, pal.bgBot);
      this._gradCache[key] = g;
    }
    return g;
  };

  Renderer.prototype._vignetteCanvas = function (ctx) {
    if (this._vignette) return this._vignette;
    var c = document.createElement('canvas');
    c.width = RR.CANVAS_W; c.height = RR.CANVAS_H;
    var vc = c.getContext('2d');
    var g = vc.createRadialGradient(RR.CANVAS_W / 2, RR.CANVAS_H * 0.46, RR.CANVAS_H * 0.16,
                                    RR.CANVAS_W / 2, RR.CANVAS_H * 0.46, RR.CANVAS_H * 0.82);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.45, 'rgba(228,236,236,1)');
    g.addColorStop(0.72, 'rgba(150,168,170,1)');
    g.addColorStop(0.9, 'rgba(64,82,86,1)');
    g.addColorStop(1, 'rgba(14,22,26,1)');
    vc.fillStyle = g;
    vc.fillRect(0, 0, RR.CANVAS_W, RR.CANVAS_H);
    this._vignette = c;
    return c;
  };

  Renderer.prototype._crtCanvas = function () {
    if (this._crt) return this._crt;
    var c = document.createElement('canvas');
    c.width = 4; c.height = 3;
    var cc = c.getContext('2d');
    cc.fillStyle = 'rgba(0,0,0,0.22)';
    cc.fillRect(0, 2, 4, 1);
    this._crt = c;
    return c;
  };

  /* ---------------- final blit ---------------- */
  Renderer.prototype.present = function () {
    var ctx = this.ctx;
    var pal = this.palette || { bgTop: '#0a0f16', bgBot: '#0d141c' };

    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = this._bgGradient(ctx);
    ctx.fillRect(0, 0, RR.CANVAS_W, RR.CANVAS_H);

    var ac = RR.Atlas.COLS;
    var buf = this.buf;
    var ctx2 = ctx;
    var drawCell = function (col, row, s) {
      ctx2.drawImage(RR.Atlas.canvas(), s.col * CW, s.row * CH, CW, CH, col * CW, row * CH, CW, CH);
    };
    for (var i = 0; i < buf.length; i++) {
      var cell = buf[i];
      if (!cell) continue;
      var s = RR.Atlas.get(cell.ch, cell.color);
      drawCell(i % COLS, (i / COLS) | 0, s);
    }

    /* vignette (multiply) */
    ctx.globalCompositeOperation = 'multiply';
    ctx.drawImage(this._vignetteCanvas(ctx), 0, 0);
    ctx.globalCompositeOperation = 'source-over';

    /* lightning / surge flash */
    if (this.flash > 0.01) {
      ctx.globalAlpha = Math.min(0.75, this.flash);
      ctx.fillStyle = this.flashColor;
      ctx.fillRect(0, 0, RR.CANVAS_W, RR.CANVAS_H);
      ctx.globalAlpha = 1;
    }

    /* CRT scanlines */
    if (this.crtOn) {
      var pat = ctx.createPattern(this._crtCanvas(), 'repeat');
      ctx.fillStyle = pat;
      ctx.fillRect(0, 0, RR.CANVAS_W, RR.CANVAS_H);
    }
  };

  RR.Renderer = Renderer;

  if (typeof module !== 'undefined' && module.exports) module.exports = RR;
})(typeof window !== 'undefined' ? window : globalThis);
