/* ============================================================================
 * RAINREQUIEM - ui.js  (v2)
 * HUD, title screen, pause & help menus, level-up cards, death screen,
 * chapter title cards and the ending sequences. All UI is drawn as overlay
 * cells onto the glyph field. The title LOGO pixel-font lives here.
 * ========================================================================== */
(function (root) {
  'use strict';
  var RR = root.RR = root.RR || {};

  /* ------------------------------------------------------------------ *
   * LOGO pixel font (from the original props.js)
   * ------------------------------------------------------------------ */
  var LOGO_FONT = {
    'A': ['##.#','#..#','####','#..#','#..#'],
    'B': ['###.','#..#','###.','#..#','###.'],
    'E': ['####','#...','###.','#...','####'],
    'I': ['####','.##.','.##.','.##.','####'],
    'M': ['#..#','####','####','#..#','#..#'],
    'N': ['#..#','##.#','#.##','#..#','#..#'],
    'Q': ['.##.','#..#','#..#','#.##','.###'],
    'R': ['###.','#..#','###.','#.#.','#..#'],
    'U': ['#..#','#..#','#..#','#..#','####']
  };
  RR.LogoFont = {
    render: function (text, wr, x, y, opts) {
      opts = opts || {};
      var bright = opts.bright || '@', mid = opts.mid || '#', dim = opts.dim || '%';
      var brightC = opts.brightColor || '#e8f4f0';
      var midC = opts.midColor || '#7fbfa8';
      var dimC = opts.dimColor || '#39625a';
      var cx = x;
      for (var i = 0; i < text.length; i++) {
        var g = LOGO_FONT[text[i]];
        if (!g) { cx += 2; continue; }
        for (var r = 0; r < 5; r++) {
          for (var c = 0; c < g[r].length; c++) {
            if (g[r][c] === '#') {
              var ch = r < 2 ? bright : (r < 4 ? mid : dim);
              var col = r < 2 ? brightC : (r < 4 ? midC : dimC);
              wr(cx + c, y + r, ch, col);
            }
          }
        }
        cx += g[0].length + 2;
      }
      return cx - x - 2;
    },
    width: function (text) {
      var w = 0;
      for (var i = 0; i < text.length; i++) {
        var g = LOGO_FONT[text[i]];
        w += (g ? g[0].length : 2) + 2;
      }
      return w - 2;
    }
  };

  function UI(game) {
    this.game = game;
    this.hint = null;
    this.card = null;
    this.fade = 0;
    this.fadeDir = 0;
    this.fadeCb = null;
    this.titleIdx = 0;
    this.titleMenu = [];
    this.pauseIdx = 0;
    this.levelIdx = 0;
    this.deathT = 0;
    this.ending = null;
    this.endingDone = false;
    this.interactPrompt = null;
  }

  UI.prototype.showHint = function (text) { this.hint = { text: text, t: 7 }; };
  UI.prototype.showCard = function (title, sub) { this.card = { title: title, sub: sub || '', t: 0 }; };
  UI.prototype.setInteractPrompt = function (text) { this.interactPrompt = text; };

  UI.prototype.fadeOut = function (cb) {
    this.fadeDir = 1; this.fadeCb = cb;
  };

  UI.prototype.update = function (dt) {
    if (this.hint) { this.hint.t -= dt; if (this.hint.t <= 0) this.hint = null; }
    if (this.card) { this.card.t += dt; if (this.card.t > 5) this.card = null; }
    if (this.fadeDir !== 0) {
      this.fade += this.fadeDir * dt * 2.2;
      if (this.fade >= 1 && this.fadeDir > 0) {
        this.fade = 1; this.fadeDir = -1;
        var cb = this.fadeCb; this.fadeCb = null;
        if (cb) cb();
      } else if (this.fade <= 0 && this.fadeDir < 0) {
        this.fade = 0; this.fadeDir = 0;
      }
    }
    if (this.ending) this.updateEnding(dt);
  };

  /* ---------------------------------------------------------------- *
   * HUD
   * ---------------------------------------------------------------- */
  UI.prototype.drawHud = function (r, pal) {
    var g = this.game, pl = g.player;
    var ui = pal.ui || '#9fd4c8';
    var dim = pal.uiDim || '#4a6a62';

    /* dark HUD strip so the bars never fight the rain */
    for (var cy0 = 0; cy0 < 3; cy0++) {
      for (var cx0 = 0; cx0 < RR.COLS; cx0++) {
        r.scr(cx0, cy0, '\u00b7', '#0a1116');
      }
    }

    var x = 2, y = 1;
    r.text('HP', x, y, dim);
    var barW = 18;
    var hpFrac = RR.clamp(pl.hp / pl.maxHp, 0, 1);
    for (var i = 0; i < barW; i++) {
      var f = i / barW;
      var ch = f < hpFrac ? '#' : '\u00b7';
      var col = f < hpFrac ? (hpFrac < 0.3 ? '#ff6a5a' : '#d84848') : '#2c343c';
      r.scr(x + 3 + i, y, ch, col);
    }
    r.text('' + Math.ceil(pl.hp) + '/' + pl.maxHp, x + 3 + barW + 1, y, '#a89a94');

    r.text('EM', x, y + 1, dim);
    var emFrac = RR.clamp(pl.ember / pl.maxEmber, 0, 1);
    for (var e2 = 0; e2 < barW; e2++) {
      var fe = e2 / barW;
      var che = fe < emFrac ? 'o' : '\u00b7';
      var cole = fe < emFrac ? (pl.ember >= RR.PLAYER.surgeCost ? '#ffdf9a' : '#b08a50') : '#2c343c';
      r.scr(x + 3 + e2, y + 1, che, cole);
    }
    if (pl.ember >= RR.PLAYER.surgeCost) r.text('L!', x + 3 + barW + 1, y + 1, '#ffe9a0');

    if (pl.damp > 0.02) {
      r.text('DP', x, y + 2, dim);
      for (var d2 = 0; d2 < barW; d2++) {
        var fd = d2 / barW;
        r.scr(x + 3 + d2, y + 2, fd < pl.damp ? '~' : '\u00b7',
          fd < pl.damp ? (pl.damp > 0.75 ? '#9fe8dc' : '#5c8a84') : '#2c343c');
      }
    }

    var chName = RR.CHAPTERS[g.chapterId].name;
    r.text(chName, RR.COLS - chName.length - 2, y, dim);
    var lv = 'LV ' + pl.level + (pl.mounted ? '  [ASH]' : '');
    r.text(lv, RR.COLS - lv.length - 2, y + 1, ui);
    if (pl.level < RR.MAX_LEVEL) {
      var need = RR.xpForLevel(pl.level);
      var prev = pl.level > 1 ? RR.xpForLevel(pl.level - 1) : 0;
      var frac = RR.clamp((pl.xp - prev) / (need - prev), 0, 1);
      var barLen = 14;
      for (var xi = 0; xi < barLen; xi++) {
        r.scr(RR.COLS - barLen - 2 + xi, y + 2, xi / barLen < frac ? '\u00b7' : ' ', '#8a6a30');
      }
    }

    /* boss bar */
    if (g.activeBoss && !g.activeBoss.dead) {
      var b = g.activeBoss;
      var names = { gardener: 'THE GARDENER', cavalier: 'THE PALE CAVALIER', sun: 'THE MOURNING SUN' };
      var bn = names[b.type] || b.type.toUpperCase();
      var bw = 40;
      var bx = (RR.COLS - bw) / 2 | 0;
      r.textC(bn, RR.COLS / 2, 4, '#ffe9a0');
      var bf = RR.clamp(b.hp / b.maxHp, 0, 1);
      for (var bi = 0; bi < bw; bi++) {
        r.scr(bx + bi, 5, bi / bw < bf ? '#' : '\u00b7',
          bi / bw < bf ? (bf < 0.3 ? '#ff6a5a' : '#b08a50') : '#2c343c');
      }
    }

    /* interact prompt */
    if (this.interactPrompt) {
      var p = g.player;
      var sx = (p.x - r.camLeft()) | 0, sy = (p.y - r.camTop()) | 0;
      r.textC('[E] ' + this.interactPrompt, sx, sy - 8, '#ffe9a0');
    }

    /* hint ticker */
    if (this.hint) {
      var a = RR.clamp(this.hint.t / 1.2, 0, 1);
      var ht = this.hint.text;
      var hx = (RR.COLS - ht.length) / 2 | 0;
      for (var hi = 0; hi < ht.length; hi++) {
        if (ht[hi] !== ' ') r.scrAlpha(hx + hi, RR.ROWS - 3, ht[hi], '#c8dcd6', a * 0.9);
      }
    }

    g.dialogue.draw(r, pal);
  };

  /* ---------------------------------------------------------------- *
   * TITLE SCREEN (the vista itself is painted by scenes.paintTitle)
   * ---------------------------------------------------------------- */
  var TITLE_ITEMS = function () {
    var items = ['NEW JOURNEY'];
    if (RR.Save.hasSave()) items.unshift('CONTINUE');
    items.push('HOW TO PLAY', 'CRT', 'SOUND', 'ABOUT');
    return items;
  };

  UI.prototype.drawTitle = function (r) {
    var g = this.game;
    var menu = TITLE_ITEMS();
    this.titleMenu = menu;
    var t = g.time;

    /* logo */
    var word = 'RAINREQUIEM';
    var lw = RR.LogoFont.width(word);
    var lx = ((RR.COLS - lw) / 2) | 0, ly = 8;
    for (var byl = ly - 2; byl <= ly + 7; byl++) {
      for (var bxl = lx - 8; bxl < lx + lw + 8; bxl++) {
        r.scrAlpha(bxl, byl, '\u00b7', '#0e1a20', 0.38);
      }
    }
    RR.LogoFont.render(word, r.scr.bind(r), lx, ly, {
      bright: '\u2588', mid: '\u2588', dim: '\u2588',
      brightColor: '#f8fbf9',
      midColor: '#aee2d2',
      dimColor: '#5c8a80'
    });
    r.textC('~ a story told in falling rain ~', RR.COLS / 2, ly + 6, '#6a9a92');
    r.textC('v2.0 - full-field render', RR.COLS / 2, ly + 7, '#4a6a64');

    /* menu: translucent darkening veil, so the glyph field breathes
     * through behind the letters instead of a dead black box */
    var my = 19;
    var maxLen = 0;
    menu.forEach(function (m) { maxLen = Math.max(maxLen, m.length + 6); });
    for (var byy = my - 1; byy < my + menu.length * 2 + 1; byy++) {
      for (var bxx = ((RR.COLS - maxLen) / 2 | 0) - 2; bxx < ((RR.COLS + maxLen) / 2 | 0) + 2; bxx++) {
        r.scrAlpha(bxx, byy, '\u00b7', '#0e1a20', 0.38);
      }
    }
    for (var i = 0; i < menu.length; i++) {
      var sel = i === this.titleIdx;
      var label = menu[i];
      if (label === 'CRT') label = 'CRT: ' + (r.crtOn ? 'ON' : 'OFF');
      if (label === 'SOUND') label = 'SOUND: ' + (g.audio.enabled ? 'ON' : 'OFF');
      var prefix = sel ? '\u25b8 ' : '  ';
      var col = sel ? '#ffe9a0' : '#8aa8a0';
      r.textC(prefix + label, RR.COLS / 2, my + i * 2, col);
    }

    r.textC('W/S select    E confirm', RR.COLS / 2, my + menu.length * 2 + 3, '#4a6a62');
    r.textC('an ASCII action elegy \u2014 2026', RR.COLS / 2, RR.ROWS - 2, '#3a544e');
  };

  UI.prototype.updateTitle = function (dt) {
    var g = this.game, inp = RR.Input, menu = TITLE_ITEMS();
    if (inp.pressed('up')) { this.titleIdx = (this.titleIdx + menu.length - 1) % menu.length; g.audio.sfx('move'); }
    if (inp.pressed('down')) { this.titleIdx = (this.titleIdx + 1) % menu.length; g.audio.sfx('move'); }
    if (inp.pressed('interact') || inp.pressed('attack')) {
      var pick = menu[this.titleIdx];
      g.audio.sfx('confirm');
      if (pick === 'NEW JOURNEY') g.startNewGame();
      else if (pick === 'CONTINUE') g.continueGame();
      else if (pick === 'HOW TO PLAY') { this._helpReturn = 'title'; g.setState('help'); }
      else if (pick === 'ABOUT') { this._helpReturn = 'title'; g.setState('about'); }
      else if (pick === 'CRT') { g.renderer.crtOn = !g.renderer.crtOn; g.saveSettings(); }
      else if (pick === 'SOUND') { g.audio.enabled = !g.audio.enabled; g.audio.setMuted(!g.audio.enabled); g.saveSettings(); }
    }
  };

  /* ---------------------------------------------------------------- *
   * HELP / ABOUT
   * ---------------------------------------------------------------- */
  UI.prototype.drawHelp = function (r, title, lines) {
    for (var by = 2; by < RR.ROWS - 2; by++) {
      for (var bx = 4; bx < RR.COLS - 4; bx++) {
        r.scr(bx, by, '\u00b7', '#0a1014');
      }
    }
    r.textC(title, RR.COLS / 2, 4, '#ffe9a0');
    var y = 8;
    for (var i = 0; i < lines.length; i++) {
      var ln = lines[i];
      if (ln.heading) { r.textC(ln.heading, RR.COLS / 2, y, '#7fbfa8'); }
      else { r.textC(ln, RR.COLS / 2, y, '#c8dcd6'); }
      y += ln.heading ? 2 : 1;
    }
    r.textC('[E] back', RR.COLS / 2, RR.ROWS - 3, '#4a6a62');
  };

  UI.prototype.HELP_LINES = [
    { heading: '--- CONTROLS ---' },
    'WASD / arrows .. move (ride faster on Ash)',
    'J / SPACE ..... strike',
    'K / SHIFT ..... dash (brief invulnerability)',
    'L ............. Lantern Surge (needs a full ember meter)',
    'H ............. mount / dismount Ash',
    'E ............. talk, rest at lanterns, relight lamps',
    'P / ESC ....... pause     C: CRT     R: rain on/off',
    '',
    { heading: '--- THE WORLD ---' },
    'The rain erodes memory. The DAMP meter fills in the open',
    'rain; at full, Hollowing takes a chunk of max HP.',
    'Lit lanterns clear the Damp, heal you, and save the game.',
    'Your ember meter charges by striking foes; a full meter',
    'unleashes the Lantern Surge.',
    'Level up by choosing VIGOR (life), EDGE (damage) or',
    'SWIFTNESS (speed).'
  ];

  UI.prototype.ABOUT_LINES = [
    { heading: '--- RAINREQUIEM ---' },
    'An ASCII-rendered action elegy. The whole world is drawn',
    'each frame as a full-colour vector scene, then converted',
    'live into a dense luminance-ramp glyph field: silhouettes,',
    'rim light, rain and glow all emerge from character density.',
    '',
    'Engine: hand-rolled Canvas2D field renderer.',
    '66-glyph luminance ramp, 24-bit tinted compositing,',
    'additive glow-to-glyph falloff, matrix-rain filaments.',
    'No assets. No engine. No mercy from the rain.',
    '',
    { heading: '--- STORY ---' },
    'The sun drowned forty years ago. Veyra, the last',
    'Watchrider, carries the final ember to the Weeping Gate.',
    'Three endings wait there. One of them is a secret.'
  ];

  /* ---------------------------------------------------------------- *
   * PAUSE
   * ---------------------------------------------------------------- */
  UI.prototype.drawPause = function (r) {
    for (var by = 14; by < 34; by++) {
      for (var bx = 30; bx < RR.COLS - 30; bx++) {
        r.scr(bx, by, '\u00b7', '#0a1014');
      }
    }
    var items = this.pauseItems || (this.pauseItems = ['RESUME', 'HOW TO PLAY', 'CRT', 'SOUND', 'QUIT TO TITLE']);
    r.textC('\u2550\u2550 PAUSED \u2550\u2550', RR.COLS / 2, 16, '#9fd4c8');
    for (var i = 0; i < items.length; i++) {
      var sel = i === this.pauseIdx;
      var label = items[i];
      if (label === 'CRT') label = 'CRT: ' + (r.crtOn ? 'ON' : 'OFF');
      if (label === 'SOUND') label = 'SOUND: ' + (this.game.audio.enabled ? 'ON' : 'OFF');
      r.textC((sel ? '\u25b8 ' : '  ') + label, RR.COLS / 2, 20 + i * 2, sel ? '#ffe9a0' : '#8aa8a0');
    }
    r.textC('the rain does not pause with you', RR.COLS / 2, RR.ROWS - 6, '#4a6a62');
  };

  UI.prototype.updatePause = function () {
    var g = this.game, inp = RR.Input;
    var items = this.pauseItems;
    if (inp.pressed('up')) { this.pauseIdx = (this.pauseIdx + items.length - 1) % items.length; g.audio.sfx('move'); }
    if (inp.pressed('down')) { this.pauseIdx = (this.pauseIdx + 1) % items.length; g.audio.sfx('move'); }
    if (inp.pressed('pause')) g.setState('play');
    if (inp.pressed('interact') || inp.pressed('attack')) {
      g.audio.sfx('confirm');
      var pick = items[this.pauseIdx];
      if (pick === 'RESUME') g.setState('play');
      else if (pick === 'HOW TO PLAY') { this._helpReturn = 'pause'; g.setState('help'); }
      else if (pick === 'CRT') { g.renderer.crtOn = !g.renderer.crtOn; g.saveSettings(); }
      else if (pick === 'SOUND') { g.audio.enabled = !g.audio.enabled; g.audio.setMuted(!g.audio.enabled); g.saveSettings(); }
      else if (pick === 'QUIT TO TITLE') { g.saveGame(); g.setState('title'); }
    }
  };

  /* ---------------------------------------------------------------- *
   * LEVEL UP
   * ---------------------------------------------------------------- */
  UI.prototype.drawLevelUp = function (r) {
    for (var by = 10; by < 36; by++) {
      for (var bx = 30; bx < RR.COLS - 30; bx++) {
        r.scr(bx, by, '\u00b7', '#0a1014');
      }
    }
    r.textC('THE CLOAK REMEMBERS', RR.COLS / 2, 12, '#ffe9a0');
    r.textC('level ' + this.game.player.level + ' \u2014 choose what the rain taught you', RR.COLS / 2, 14, '#8aa8a0');
    var options = [
      ['VIGOR', '+14 max HP, wounds mended', '#ff8a6a'],
      ['EDGE', '+4 damage to every strike', '#dff4ee'],
      ['SWIFTNESS', 'faster feet, faster dash', '#9fd4c8']
    ];
    for (var i = 0; i < 3; i++) {
      var sel = i === this.levelIdx;
      var y = 19 + i * 4;
      r.panel((RR.COLS - 46) / 2 | 0, y - 1, 46, 4, {
        border: sel ? options[i][2] : '#33424c', fill: null
      });
      r.textC((sel ? '\u25b8 ' : '  ') + options[i][0], RR.COLS / 2, y, sel ? options[i][2] : '#7a8a86');
      r.textC(options[i][1], RR.COLS / 2, y + 1, '#5c6a66');
    }
  };

  UI.prototype.updateLevelUp = function () {
    var g = this.game, inp = RR.Input;
    if (inp.pressed('up')) { this.levelIdx = (this.levelIdx + 2) % 3; g.audio.sfx('move'); }
    if (inp.pressed('down')) { this.levelIdx = (this.levelIdx + 1) % 3; g.audio.sfx('move'); }
    if (inp.pressed('interact') || inp.pressed('attack')) {
      var pl = g.player;
      if (this.levelIdx === 0) { pl.stats.vigor++; pl.maxHp += RR.PLAYER.hpPerVigor; pl.hp = pl.maxHp; }
      else if (this.levelIdx === 1) { pl.stats.edge++; }
      else { pl.stats.swift++; }
      g.audio.sfx('confirm');
      g.pendingLevelUp = false;
      g.setState('play');
    }
  };

  /* ---------------------------------------------------------------- *
   * DEATH
   * ---------------------------------------------------------------- */
  var DEATH_LINES = [
    'the rain takes another name',
    'somewhere, a lantern goes out',
    'the road forgets your boots',
    'forty years, and it is still raining'
  ];

  UI.prototype.drawDeath = function (r) {
    var a = RR.clamp(this.deathT / 2, 0, 1);
    for (var by = 15; by < 30; by++) {
      for (var bx = 20; bx < RR.COLS - 20; bx++) {
        r.scrAlpha(bx, by, '\u00b7', '#0a0e12', Math.min(0.85, this.deathT));
      }
    }
    r.textC('YOU GO HOLLOW', RR.COLS / 2, 18, '#9fe8dc');
    var line = DEATH_LINES[(this.game.deathCount) % DEATH_LINES.length];
    for (var i = 0; i < line.length; i++) {
      r.scrAlpha(((RR.COLS - line.length) / 2 | 0) + i, 20, line[i], '#5c8a84', a);
    }
    if (this.deathT > 1.2) {
      r.textC('[E]   rise at the last lantern', RR.COLS / 2, 26, '#ffe9a0');
      r.textC('[Q]   abandon the road', RR.COLS / 2, 28, '#8aa8a0');
    }
  };

  /* ---------------------------------------------------------------- *
   * CHAPTER CARD
   * ---------------------------------------------------------------- */
  UI.prototype.drawCard = function (r) {
    if (!this.card) return;
    var c = this.card;
    var aIn = RR.clamp(c.t / 0.8, 0, 1);
    var aOut = RR.clamp((5 - c.t) / 0.8, 0, 1);
    var a = Math.min(aIn, aOut);
    for (var i = 0; i < c.title.length; i++) {
      r.scrAlpha(((RR.COLS - c.title.length) / 2 | 0) + i, 20, c.title[i], '#e8f4f0', a);
    }
    if (c.sub) {
      for (var s = 0; s < c.sub.length; s++) {
        r.scrAlpha(((RR.COLS - c.sub.length) / 2 | 0) + s, 22, c.sub[s], '#7fbfa8', a);
      }
    }
  };

  /* ---------------------------------------------------------------- *
   * ENDINGS
   * ---------------------------------------------------------------- */
  UI.prototype.startEnding = function (id) {
    this.ending = { id: id, t: 0, lines: RR.Story.ENDING_TEXT[id], shown: 0 };
    this.endingDone = false;
  };

  UI.prototype.updateEnding = function (dt) {
    var e = this.ending;
    if (!e) return;
    e.t += dt;
    var totalChars = 0;
    for (var i = 0; i < e.lines.length; i++) totalChars += e.lines[i].length;
    e.shown = Math.min(totalChars, e.shown + dt * 26);
    if (e.shown >= totalChars) this.endingDone = true;
    if (this.endingDone && (RR.Input.pressed('interact') || RR.Input.pressed('attack'))) {
      this.ending = null;
      this.game.setState('title');
    }
    var fx = this.game.fx;
    if (e.id === 'dawn') {
      fx.density = Math.max(0, 1 - e.t / 14);
      this.game.audio.setRain(fx.density);
      if (e.t > 14 && !this._dawnChime) { this._dawnChime = true; this.game.audio.sfx('dawn'); }
    } else if (e.id === 'vigil') {
      fx.density = Math.max(0.3, 1 - e.t / 20);
      this.game.audio.setRain(fx.density);
    } else {
      fx.density = Math.min(1.2, 1 + e.t / 10);
    }
  };

  UI.prototype.drawEnding = function (r) {
    var e = this.ending;
    if (!e) return;
    var budget = e.shown;
    var y = 6;
    var title = { dawn: 'ENDING: DAWN', vigil: 'ENDING: THE VIGIL', hollow: 'ENDING: HOLLOW' }[e.id];
    r.textC('\u2014 ' + title + ' \u2014', RR.COLS / 2, y - 2, '#ffe9a0');
    var maxW = 92;
    for (var i = 0; i < e.lines.length; i++) {
      var line = e.lines[i];
      if (line.length === 0) { y += 1; continue; }
      var wrapped = [];
      var words = line.split(' ');
      var cur = '';
      for (var wi = 0; wi < words.length; wi++) {
        if ((cur + ' ' + words[wi]).trim().length > maxW) { wrapped.push(cur.trim()); cur = words[wi]; }
        else cur += ' ' + words[wi];
      }
      if (cur.trim()) wrapped.push(cur.trim());
      for (var wo = 0; wo < wrapped.length; wo++) {
        var wl = wrapped[wo];
        var take = Math.max(0, Math.min(wl.length, budget));
        budget -= wl.length + 2;
        if (take > 0) {
          /* dark backing so prose stays readable over the vista */
          for (var bx2 = (RR.COLS - wl.length) / 2 | 0; bx2 < (RR.COLS + wl.length) / 2; bx2++) {
            r.scr(bx2, y, '\u00b7', '#0a0f14');
          }
          r.textC(wl.slice(0, take | 0), RR.COLS / 2, y, '#c8dcd6');
        }
        y += 1;
        if (y > RR.ROWS - 5) break;
      }
      y += 1;
      if (y > RR.ROWS - 5) break;
    }
    if (this.endingDone) {
      if ((e.t * 2 | 0) % 2 === 0) {
        r.textC('[E]  return to the title', RR.COLS / 2, RR.ROWS - 3, '#ffe9a0');
      }
    }
  };

  /* ---------------------------------------------------------------- *
   * Overlays. drawCard is cell-based (before present); the fade is a
   * direct canvas fill and must happen AFTER present.
   * ---------------------------------------------------------------- */
  UI.prototype.drawOverlays = function (r) {
    this.drawCard(r);
  };

  UI.prototype.drawFade = function (r) {
    if (this.fade > 0.001) {
      var ctx = r.ctx;
      ctx.globalAlpha = RR.clamp(this.fade, 0, 1);
      ctx.fillStyle = '#04070c';
      ctx.fillRect(0, 0, RR.CANVAS_W, RR.CANVAS_H);
      ctx.globalAlpha = 1;
    }
  };

  RR.UI = UI;

  if (typeof module !== 'undefined' && module.exports) module.exports = RR;
})(typeof window !== 'undefined' ? window : globalThis);
