/* ============================================================================
 * RAINREQUIEM - dialogue.js  (v2)
 * Portrait-driven dialogue box with typewriter reveal and branching choices.
 *
 * PORTRAITS are vector faces (RR.Art.portraitCanvas) converted to dense
 * glyph cells through the field renderer's integrator - faces rendered
 * with the same luminance-ramp language as the world itself.
 * ========================================================================== */
(function (root) {
  'use strict';
  var RR = root.RR = root.RR || {};

  var PORTRAITS = {
    veyra: { name: 'VEYRA', color: '#d84848' },
    orven: { name: 'ORVEN', color: '#9aa8a4' },
    marek: { name: 'MAREK', color: '#e8d8a0' },
    seli:  { name: 'OLD SELI', color: '#cdb8d8' },
    pip:   { name: 'PIP', color: '#e0d8c0' },
    gardener: { name: 'THE GARDENER', color: '#ffdf9a' },
    cavalier: { name: 'PALE CAVALIER', color: '#d8dce0' },
    sun:   { name: 'THE MOURNING SUN', color: '#ffd9a0' },
    hollowdennet: { name: 'DENNET?', color: '#8a9a94' }
  };

  /* glyph-cell portrait cache: who -> 24x10 array of {ch,hex} */
  var portraitCells = {};
  function cellsFor(who) {
    if (!portraitCells[who]) {
      var canvas = RR.Art.portraitCanvas(who);
      var raw = RR.Field.canvasToCells(canvas, 24, 10);
      /* bake dim backing + trim the outer silence */
      portraitCells[who] = raw;
    }
    return portraitCells[who];
  }

  function Dialogue(game) {
    this.game = game;
    this.active = false;
    this.queue = [];
    this.line = null;
    this.shown = 0;
    this.done = false;
    this.choices = null;
    this.choiceIdx = 0;
    this.onDone = null;
    this._blipT = 0;
  }

  Dialogue.prototype.say = function (lines, onDone) {
    if (typeof lines === 'string') lines = [{ narrate: lines }];
    this.queue = lines.slice();
    this.onDone = onDone || null;
    this.active = true;
    this.choices = null;
    this.game.audio.sfx('confirm');
    this._next();
  };

  Dialogue.prototype._next = function () {
    if (this.queue.length === 0) {
      this.active = false;
      this.line = null;
      var cb = this.onDone;
      this.onDone = null;
      if (cb) cb();
      return;
    }
    var item = this.queue.shift();
    if (item.choices) {
      this.choices = item.choices;
      this.choiceIdx = 0;
      this.line = { who: item.who || (this.line && this.line.who), text: item.prompt || '', choice: true };
      this.shown = this.line.text.length;
      this.done = true;
    } else {
      this.line = item;
      this.shown = 0;
      this.done = false;
    }
  };

  Dialogue.prototype.update = function (dt) {
    if (!this.active) return;
    var inp = RR.Input;

    if (this.choices) {
      if (inp.pressed('left') || inp.pressed('up')) { this.choiceIdx = (this.choiceIdx + this.choices.length - 1) % this.choices.length; this.game.audio.sfx('move'); }
      if (inp.pressed('right') || inp.pressed('down')) { this.choiceIdx = (this.choiceIdx + 1) % this.choices.length; this.game.audio.sfx('move'); }
      if (inp.pressed('interact') || inp.pressed('attack')) {
        var pick = this.choices[this.choiceIdx];
        var cb = pick.cb;
        this.choices = null;
        this.game.audio.sfx('confirm');
        if (cb) cb();
        else this._next();
      }
      return;
    }

    if (!this.done) {
      var full = this.line.narrate || this.line.text || '';
      var speed = this.line.narrate ? 46 : 64;
      this.shown = Math.min(full.length, this.shown + speed * dt);
      this._blipT -= dt;
      if (this._blipT <= 0 && this.shown < full.length) {
        this._blipT = 0.05;
        this.game.audio.sfx('talk');
      }
      if (this.shown >= full.length) this.done = true;
      if (inp.pressed('interact') || inp.pressed('attack')) {
        this.shown = full.length;
        this.done = true;
        return;
      }
    } else {
      if (inp.pressed('interact') || inp.pressed('attack')) {
        this._next();
      }
    }
  };

  Dialogue.prototype.draw = function (r, pal) {
    if (!this.active || !this.line) return;
    var ui = pal && pal.ui ? pal.ui : '#9fd4c8';
    var dim = pal && pal.uiDim ? pal.uiDim : '#4a6a62';

    var boxW = 86, boxH = 15;
    var boxX = ((RR.COLS - boxW) / 2) | 0;
    var boxY = RR.ROWS - boxH - 2;

    r.panel(boxX, boxY, boxW, boxH, { border: ui, fill: null });

    var tx = boxX + 2;
    var ty = boxY + 2;

    if (this.line.narrate) {
      var words = (this.line.narrate).split(' ');
      var rows = [];
      var cur = '';
      for (var i = 0; i < words.length; i++) {
        if ((cur + ' ' + words[i]).trim().length > 78) { rows.push(cur.trim()); cur = words[i]; }
        else cur += ' ' + words[i];
      }
      if (cur.trim()) rows.push(cur.trim());
      var shownAll = this.shown;
      for (var rr2 = 0; rr2 < rows.length && shownAll > 0; rr2++) {
        var rowTxt = rows[rr2].slice(0, Math.max(0, shownAll));
        r.text(rowTxt, boxX + ((boxW - rows[rr2].length) / 2 | 0), ty + 3 + rr2 * 2, '#c8dcd6');
        shownAll -= rows[rr2].length + 1;
      }
    } else {
      var meta = PORTRAITS[this.line.who] || { name: '???', color: ui };
      /* dense glyph portrait */
      var cells = cellsFor(this.line.who);
      for (var py = 0; py < 10; py++) {
        for (var px = 0; px < 24; px++) {
          var cell = cells[py * 24 + px];
          if (cell) r.scr(tx + px, ty + py + 2, cell.ch, cell.hex);
          else r.scr(tx + px, ty + py + 2, '\u00b7', '#0a0f14');
        }
      }
      /* name */
      var nameCol = meta.color;
      r.text(meta.name, boxX + 29, ty, nameCol);
      r.text('\u2500'.repeat(40), boxX + 29 + meta.name.length + 1, ty, dim);
      /* body text wrapped */
      var fullText = this.line.text || '';
      var availW = boxW - 33;
      var lines = [];
      var curLine = '';
      var ws = fullText.split(' ');
      for (var w = 0; w < ws.length; w++) {
        if ((curLine + ' ' + ws[w]).trim().length > availW) { lines.push(curLine.trim()); curLine = ws[w]; }
        else curLine += ' ' + ws[w];
      }
      if (curLine.trim()) lines.push(curLine.trim());
      var remain = Math.floor(this.shown);
      for (var li = 0; li < lines.length; li++) {
        if (remain <= 0) break;
        var shownLine = lines[li].slice(0, remain);
        r.text(shownLine, boxX + 29, ty + 2 + li * 2, '#e8f2ee');
        remain -= lines[li].length + 1;
      }
    }

    if (this.choices) {
      var cy = boxY - this.choices.length * 2 - 1;
      var cw = 0;
      this.choices.forEach(function (c) { cw = Math.max(cw, c.label.length + 6); });
      r.panel(boxX + 20, cy, cw, this.choices.length * 2 + 2, { border: dim, fill: null });
      for (var ci = 0; ci < this.choices.length; ci++) {
        var sel = ci === this.choiceIdx;
        r.text((sel ? '\u25b8 ' : '  ') + this.choices[ci].label,
               boxX + 22, cy + 2 + ci * 2, sel ? '#ffe9a0' : '#8aa8a0');
      }
    } else if (this.done) {
      if ((this.game.time * 2 | 0) % 2 === 0) {
        r.text('[E]', boxX + boxW - 5, boxY + boxH - 2, dim);
      }
    }
  };

  RR.Dialogue = Dialogue;
  RR.PORTRAITS = PORTRAITS;

  if (typeof module !== 'undefined' && module.exports) module.exports = RR;
})(typeof window !== 'undefined' ? window : globalThis);
