/* ============================================================================
 * RAINREQUIEM - dialogue.js
 * Portrait-driven dialogue box with typewriter reveal and branching choices.
 * ========================================================================== */
(function (root) {
  'use strict';
  var RR = root.RR = root.RR || {};

  var PORTRAITS = {
    veyra: { sprite: 'port_veyra', name: 'VEYRA', color: '#d84848' },
    orven: { sprite: 'port_orven', name: 'ORVEN', color: '#9aa8a4' },
    marek: { sprite: 'port_marek', name: 'MAREK', color: '#e8d8a0' },
    seli:  { sprite: 'port_seli', name: 'OLD SELI', color: '#cdb8d8' },
    pip:   { sprite: 'port_pip', name: 'PIP', color: '#e0d8c0' },
    gardener: { sprite: 'port_gardener', name: 'THE GARDENER', color: '#ffdf9a' },
    cavalier: { sprite: 'port_cavalier', name: 'PALE CAVALIER', color: '#d8dce0' },
    sun:   { sprite: 'port_sun', name: 'THE MOURNING SUN', color: '#ffd9a0' },
    hollowdennet: { sprite: 'port_cavalier', name: 'DENNET?', color: '#8a9a94' }
  };

  function Dialogue(game) {
    this.game = game;
    this.active = false;
    this.queue = [];          /* remaining lines */
    this.line = null;         /* current line object */
    this.shown = 0;           /* typewriter chars revealed */
    this.done = false;        /* line fully revealed */
    this.choices = null;      /* active choice list */
    this.choiceIdx = 0;
    this.onDone = null;
    this._blipT = 0;
  }

  /* lines: array of
   *   {who:'veyra', text:'...'}        portrait line
   *   {narrate:'...'}                  narrator line
   *   {choices:[{label, cb}]}          choice node (uses last speaker)
   */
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
      /* typewriter */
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
      /* narrator: centered dim rain-style text */
      var words = (this.line.narrate).split(' ');
      var rows = [];
      var cur = '';
      for (var i = 0; i < words.length; i++) {
        if ((cur + ' ' + words[i]).trim().length > 78) { rows.push(cur.trim()); cur = words[i]; }
        else cur += ' ' + words[i];
      }
      if (cur.trim()) rows.push(cur.trim());
      var shownAll = this.shown;
      for (var rr = 0; rr < rows.length && shownAll > 0; rr++) {
        var rowTxt = rows[rr].slice(0, Math.max(0, shownAll));
        r.text(rowTxt, boxX + ((boxW - rows[rr].length) / 2 | 0), ty + 3 + rr * 2, '#c8dcd6');
        shownAll -= rows[rr].length + 1;
      }
    } else {
      var meta = PORTRAITS[this.line.who] || { sprite: null, name: '???', color: ui };
      /* portrait */
      if (meta.sprite) {
        RR.Sprites.draw(meta.sprite, 0, boxX + 2, ty, r.scr.bind(r), {});
      }
      /* name */
      var nameCol = meta.color;
      r.text(meta.name, boxX + 31, ty, nameCol);
      r.text('\u2500'.repeat(Math.min(40, 40)), boxX + 31 + meta.name.length + 1, ty, dim);
      /* body text wrapped */
      var fullText = this.line.text || '';
      var availW = boxW - 35;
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
        r.text(shownLine, boxX + 31, ty + 2 + li * 2, '#e8f2ee');
        remain -= lines[li].length + 1;
      }
    }

    /* choices */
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
      /* continue hint */
      if ((this.game.time * 2 | 0) % 2 === 0) {
        r.text('[E]', boxX + boxW - 5, boxY + boxH - 2, dim);
      }
    }
  };

  RR.Dialogue = Dialogue;
  RR.PORTRAITS = PORTRAITS;

  if (typeof module !== 'undefined' && module.exports) module.exports = RR;
})(typeof window !== 'undefined' ? window : globalThis);
