/* ============================================================================
 * RAINREQUIEM - effects.js  (v2)
 * THE WEATHER & JUICE LAYER, rebuilt for the field renderer:
 *
 *   - RAIN AS GLYPH FILAMENTS: 1-cell-wide chains 8-22 cells tall of
 *     alphanumerics and curl glyphs (8 & % x z s / |), exactly like the
 *     reference footage - falling letter-rain, not diagonal confetti.
 *     Three parallax layers: far drizzle dots, mid teal chains, near
 *     bright white-green streaks with mutated glyphs (the "matrix" look).
 *   - GLOW REQUESTS are drawn ADDITIVELY into the vector scene before the
 *     glyph pass, so every light source becomes glyph-density falloff.
 *   - Particles, damage numbers, sword arcs stay overlay cells.
 * ========================================================================== */
(function (root) {
  'use strict';
  var RR = root.RR = root.RR || {};

  /* The rain glyph pool: curl-heavy chars + digits + letters, so rain reads
   * as falling WRITING, distinct from the scene's luminance ramp. */
  var RAIN_POOL = '88&&%%xzs7712@#/|\\sSxXzZ0934%%&8s';
  var FAR_POOL = ';:,.\'`';
  var DUST_POOL = '+>;~=-_i:<>:;~+13957QqOo0';   /* ambient data-dust field */

  var SPLASH_CHARS = ['o', '*', '.', ';', '\u00b7'];

  function dropGlyph(rng) {
    return RAIN_POOL[(rng * RAIN_POOL.length) | 0];
  }

  function Effects() {
    this.drops = [];
    this.dust = [];
    this.particles = [];
    this.numbers = [];
    this.arcs = [];
    this.glows = [];            /* {x,y,r,color} drawn into the FIELD */
    this.t = 0;
    this.wind = 0.4;
    this.baseWind = 0.4;
    this.density = 0.8;
    this.lightningTimer = 5;
    this.lightningCallback = null;
    this.rainEnabled = true;
    this._camX = 0; this._camY = 0;
  }

  Effects.prototype.setWeather = function (density, baseWind) {
    this.density = density;
    this.baseWind = baseWind;
  };

  Effects.prototype.thunder = function (minS, maxS, flashCb) {
    this.lightningTimer = minS + Math.random() * (maxS - minS);
    this.lightningCallback = flashCb;
  };

  /* --------------------------------------------------------------- *
   * Rain pool. layer: 0 far drizzle, 1 mid chains, 2 near filaments
   * --------------------------------------------------------------- */
  Effects.prototype._spawnDrop = function (layer, cols, rows) {
    var speed, len, x, ground;
    var cx = cols * (0.5 + 0.18 * Math.sin(this.t * 0.13));
    var gauss = (Math.random() + Math.random() + Math.random()) / 1.5 - 1;
    switch (layer) {
      case 0:
        speed = RR.lerp(22, 34, Math.random());
        len = 1 + (Math.random() * 2 | 0);
        x = Math.random() * (cols + 40) - 20;
        ground = rows * RR.lerp(0.3, 0.99, Math.random());
        break;
      case 1:
        speed = RR.lerp(46, 70, Math.random());
        len = 5 + (Math.random() * 6 | 0);
        x = cx + gauss * cols * 0.52;
        ground = rows * RR.lerp(0.4, 0.99, Math.random());
        break;
      default:
        speed = RR.lerp(80, 126, Math.random());
        len = 10 + (Math.random() * 16 | 0);
        x = cx + gauss * cols * 0.5;
        ground = rows * (Math.random() < 0.7 ? RR.lerp(0.62, 1.0, Math.random()) : RR.lerp(0.1, 0.62, Math.random()));
        break;
    }
    return {
      layer: layer,
      x: x, y: Math.random() * rows - rows,
      speed: speed, len: len,
      ground: ground,
      bright: Math.random(),
      chain: RAIN_POOL[(Math.random() * RAIN_POOL.length) | 0],   /* this drop's filament glyph */
      mut: Math.random()          /* glyph mutation clock */
    };
  };

  Effects.prototype.ensurePools = function (cols, rows) {
    var want = 0;
    if (this.rainEnabled) {
      var gust = 0.85 + 0.3 * Math.sin(this.t * 0.45) + 0.12 * Math.sin(this.t * 1.7);
      want = Math.round((46 * this.density)
                       + (84 * this.density)
                       + (46 * this.density * gust));
    }
    var PATTERN = [2, 2, 1, 2, 1, 0, 2, 1];
    while (this.drops.length < want) {
      var layer = PATTERN[this.drops.length % PATTERN.length];
      var d = this._spawnDrop(layer, cols, rows);
      d.y = Math.random() * rows;
      this.drops.push(d);
    }
    while (this.drops.length > want) this.drops.pop();
  };

  /* Ambient data-dust: world-anchored dim alphanumeric scatter (the
   * "streaming data" texture from the reference). */
  Effects.prototype.ensureDust = function (worldW, worldH) {
    var want = 70;
    while (this.dust.length < want) {
      this.dust.push({
        x: Math.random() * worldW, y: Math.random() * worldH,
        vx: RR.lerp(-0.4, 0.2, Math.random()), vy: RR.lerp(0.05, 0.5, Math.random()),
        ch: DUST_POOL[(Math.random() * DUST_POOL.length) | 0],
        seed: Math.random()
      });
    }
  };

  /* --------------------------------------------------------------- *
   * Particles / numbers / arcs / glow requests
   * --------------------------------------------------------------- */
  Effects.prototype.spawn = function (opts) {
    if (this.particles.length > 460) return;
    this.particles.push({
      x: opts.x, y: opts.y,
      vx: opts.vx || 0, vy: opts.vy || 0,
      life: 0, maxLife: opts.maxLife || 0.6,
      ch: opts.ch || '*',
      color: opts.color || '#bfe8e0',
      gravity: opts.gravity || 0,
      drag: opts.drag || 0
    });
  };

  Effects.prototype.burst = function (x, y, n, opts) {
    opts = opts || {};
    for (var i = 0; i < n; i++) {
      var a = Math.random() * Math.PI * 2;
      var sp = RR.lerp(opts.spMin || 1.5, opts.spMax || 7, Math.random());
      this.spawn({
        x: x, y: y,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - (opts.up || 0),
        maxLife: RR.lerp(opts.lifeMin || 0.3, opts.lifeMax || 0.8, Math.random()),
        ch: opts.chars ? opts.chars[(Math.random() * opts.chars.length) | 0] : '*',
        color: opts.colors ? opts.colors[(Math.random() * opts.colors.length) | 0] : '#bfe8e0',
        gravity: opts.gravity !== undefined ? opts.gravity : 9,
        drag: opts.drag !== undefined ? opts.drag : 1.6
      });
    }
  };

  Effects.prototype.number = function (x, y, text, color, big) {
    if (this.numbers.length > 40) this.numbers.shift();
    this.numbers.push({ x: x, y: y, text: String(text), color: color, big: !!big, life: 0, maxLife: 0.9 });
  };

  Effects.prototype.slashArc = function (x, y, dir, color, crit) {
    this.arcs.push({ x: x, y: y, dir: dir, life: 0, maxLife: crit ? 0.26 : 0.2, color: color || '#dff4ee', crit: !!crit });
  };

  Effects.prototype.glow = function (x, y, r, color) {
    this.glows.push({ x: x, y: y, r: r, color: color });
  };

  /* --------------------------------------------------------------- *
   * Update
   * --------------------------------------------------------------- */
  Effects.prototype.update = function (dt, r, world, game) {
    this.t += dt;
    var cols = RR.COLS, rows = RR.ROWS;
    this.wind = this.baseWind + Math.sin(this.t * 0.2) * 0.06;

    this.ensurePools(cols, rows);
    if (world) this.ensureDust(world.w, world.h);

    var camDX = r.cam.x - this._camX, camDY = r.cam.y - this._camY;
    this._camX = r.cam.x; this._camY = r.cam.y;

    for (var i = 0; i < this.drops.length; i++) {
      var d = this.drops[i];
      var par = d.layer === 2 ? 1 : (d.layer === 1 ? 0.55 : 0.22);
      d.y += d.speed * dt * rows / 34;
      d.x += this.wind * d.speed * dt * 0.012 * (0.4 + par * 0.6);
      d.x -= camDX * par;
      if (d.layer !== 2) d.y -= camDY * par * 0.5;
      d.mut += dt;
      if (d.y > d.ground || d.y > rows + 4) {
        if (d.layer === 2 && d.y > d.ground && d.ground > rows * 0.5 && Math.random() < 0.8) {
          var wx = r.screenToWorld(d.x, d.ground);
          var n = 3 + (Math.random() * 3 | 0);
          for (var sp = 0; sp < n; sp++) {
            this.spawn({
              x: wx.x + RR.lerp(-1.2, 1.2, Math.random()),
              y: wx.y + RR.lerp(-0.4, 0.4, Math.random()),
              vx: RR.lerp(-2.4, 2.4, Math.random()), vy: RR.lerp(-5.5, -2, Math.random()),
              maxLife: RR.lerp(0.18, 0.4, Math.random()),
              ch: SPLASH_CHARS[(Math.random() * SPLASH_CHARS.length) | 0],
              color: Math.random() < 0.3 ? '#d8f4ec' : '#9fd4c8', gravity: 16
            });
          }
          this.spawn({
            x: wx.x, y: wx.y, vx: 0, vy: 0, maxLife: 0.45,
            ch: '\u2248', color: '#7fbfa8', gravity: 0
          });
        }
        var nd = this._spawnDrop(d.layer, cols, rows);
        nd.y = -nd.len - Math.random() * 4;
        this.drops[i] = nd;
      }
    }

    for (var k = 0; k < this.dust.length; k++) {
      var du = this.dust[k];
      du.x += du.vx * dt; du.y += du.vy * dt;
      if (!world) continue;
      if (du.x < 0) du.x += world.w; if (du.x > world.w) du.x -= world.w;
      if (du.y < 0) du.y += world.h; if (du.y > world.h) du.y -= world.h;
    }

    for (var p = this.particles.length - 1; p >= 0; p--) {
      var pt = this.particles[p];
      pt.life += dt;
      if (pt.life >= pt.maxLife) { this.particles.splice(p, 1); continue; }
      pt.vy += pt.gravity * dt;
      if (pt.drag) { var f = Math.max(0, 1 - pt.drag * dt); pt.vx *= f; pt.vy *= f; }
      pt.x += pt.vx * dt; pt.y += pt.vy * dt;
    }

    for (var n2 = this.numbers.length - 1; n2 >= 0; n2--) {
      var num = this.numbers[n2];
      num.life += dt;
      num.y -= dt * 2.4;
      if (num.life >= num.maxLife) this.numbers.splice(n2, 1);
    }

    for (var a = this.arcs.length - 1; a >= 0; a--) {
      this.arcs[a].life += dt;
      if (this.arcs[a].life >= this.arcs[a].maxLife) this.arcs.splice(a, 1);
    }

    if (this.lightningCallback) {
      this.lightningTimer -= dt;
      if (this.lightningTimer <= 0) {
        this.lightningCallback(0.4 + Math.random() * 0.6);
        this.lightningTimer = 5 + Math.random() * 9;
      }
    }
  };

  /* --------------------------------------------------------------- *
   * FIELD pass: additive glows into the vector scene (before present)
   * --------------------------------------------------------------- */
  Effects.prototype.drawField = function (ctx, pal) {
    if (!this.glows.length) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (var i = 0; i < this.glows.length; i++) {
      var g = this.glows[i];
      var flicker = 0.85 + 0.15 * Math.sin(this.t * 3.1 + i * 2.7);
      var grad = ctx.createRadialGradient(g.x, g.y, 0, g.x, g.y, g.r);
      var m = /^#([0-9a-f]{6})$/i.exec(g.color);
      var rr = m ? parseInt(m[1].slice(0, 2), 16) : 255;
      var gg = m ? parseInt(m[1].slice(2, 4), 16) : 220;
      var bb = m ? parseInt(m[1].slice(4, 6), 16) : 150;
      var inner = 'rgba(' + rr + ',' + gg + ',' + bb + ',' + (0.42 * flicker).toFixed(3) + ')';
      grad.addColorStop(0, inner);
      grad.addColorStop(0.55, 'rgba(' + rr + ',' + gg + ',' + bb + ',' + (0.10 * flicker).toFixed(3) + ')');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(g.x, g.y, g.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    this.glows.length = 0;
  };

  /* --------------------------------------------------------------- *
   * Overlay passes (into the cell buffer, before present)
   * --------------------------------------------------------------- */
  Effects.prototype.drawDust = function (r, pal) {
    pal = pal || {};
    if (!this.dust.length) return;
    var left = r.camLeft(), top = r.camTop();
    for (var i = 0; i < this.dust.length; i++) {
      var du = this.dust[i];
      var sx = (du.x - left) | 0, sy = (du.y - top) | 0;
      if (sx < -1 || sx > RR.COLS || sy < -1 || sy > RR.ROWS) continue;
      var tw = 0.5 + 0.5 * Math.sin(this.t * 0.8 + du.seed * 9);
      r.scrAlpha(sx, sy, du.ch, pal.dust || '#3a4a55', 0.10 + tw * 0.14);
    }
  };

  Effects.prototype.draw = function (r, pal) {
    pal = pal || {};
    var left = r.camLeft(), top = r.camTop();

    /* particles */
    for (var i = 0; i < this.particles.length; i++) {
      var pt = this.particles[i];
      var a2 = 1 - pt.life / pt.maxLife;
      r.scrAlpha((pt.x - left) | 0, (pt.y - top) | 0, pt.ch, pt.color, a2);
    }

    /* sword arcs */
    for (var i2 = 0; i2 < this.arcs.length; i2++) {
      var arc = this.arcs[i2];
      var prog = arc.life / arc.maxLife;
      var radius = RR.lerp(1.6, 4.1, prog);
      for (var s = -3; s <= 3; s++) {
        var ang = arc.dir + s * (0.95 / 3) * (0.6 + prog * 0.4);
        var px = arc.x + Math.cos(ang) * radius;
        var py = arc.y + Math.sin(ang) * radius * 0.62;
        var ch = s % 2 === 0 ? (arc.crit ? '@' : ')') : (arc.crit ? '*' : '/');
        var col = arc.crit ? '#ffe9a0' : arc.color;
        var alpha = (1 - prog) * 0.95;
        if (prog > 0.4 && s === ((prog * 7) | 0) - 3) continue;
        r.scrAlpha((px - left) | 0, (py - top) | 0, ch, col, alpha);
      }
      if (arc.crit) {
        r.scrAlpha((arc.x + Math.cos(arc.dir) * radius - left) | 0,
                   (arc.y + Math.sin(arc.dir) * radius * 0.62 - top) | 0, '@', '#fff4d0', (1 - prog));
      }
    }

    /* damage numbers */
    for (var i3 = 0; i3 < this.numbers.length; i3++) {
      var num = this.numbers[i3];
      var a3 = 1 - num.life / num.maxLife;
      var sx2 = (num.x - left) | 0, sy2 = (num.y - top) | 0;
      var txt = num.text;
      for (var c2 = 0; c2 < txt.length; c2++) {
        r.scrAlpha(sx2 - ((txt.length / 2) | 0) + c2, sy2, txt[c2],
          num.big ? '#ffe9a0' : num.color, a3);
      }
    }
  };

  /* --------------------------------------------------------------- *
   * THE RAIN: glyph filaments as overlay cells.
   * Called BEFORE present, after entities, so near rain passes in front
   * of the glyph-rendered world.
   * --------------------------------------------------------------- */
  Effects.prototype.drawRain = function (r, pal) {
    if (!this.rainEnabled) return;
    var rows = RR.ROWS;
    var far = pal.rainFar || '#3d5a52';
    var mid = pal.rainMid || '#6fae9a';
    var near = pal.rainNear || '#9fd4c8';

    for (var i = 0; i < this.drops.length; i++) {
      var d = this.drops[i];
      var hx = d.x | 0;
      if (d.layer === 0) {
        var c = FAR_CHARS[(d.bright * FAR_CHARS.length) | 0] || ';';
        r.scr(hx, d.y | 0, c, RR.shade(far, 0.55 + d.bright * 0.3));
        if (d.len > 2) r.scr((hx - this.wind * 0.8) | 0, (d.y - 1) | 0, ',', RR.shade(far, 0.5));
      } else if (d.layer === 1) {
        /* mid: teal chains - ONE repeated curl glyph per drop so filaments
         * read as continuous vertical letter-chains like the reference */
        for (var m = 0; m < d.len; m++) {
          var px = (hx - this.wind * m * 0.9) | 0, py = (d.y - m) | 0;
          if (py < -1 || py > rows) break;
          var mutate = RR.hash2(d.x * 7 | 0, (py + this.t * 3) | 0, 99) > 0.93;
          var isHead = m === 0;
          r.scrAlpha(px, py, isHead ? '@' : (mutate ? dropGlyph((py * 0.37 + d.mut) % 1) : d.chain),
            isHead ? RR.shade(mid, 1.4) : RR.shade(mid, 0.95 - m * 0.03),
            1 - m / (d.len + 2));
        }
      } else {
        /* near: bright white-green filaments, repeated chain glyph bodies
         * with occasional mutation - the "matrix" falling-letter look */
        var headGlow = d.bright > 0.6;
        for (var k = 0; k < d.len; k++) {
          var px2 = (hx - this.wind * k * 1.25) | 0, py2 = (d.y - k) | 0;
          if (py2 < -2 || py2 > rows + 1) break;
          var mutSeed = (d.bright * 7 + k * 13.7 + (d.mut * 2 | 0)) % 1;
          var mutate2 = RR.hash2((d.x | 0) * 3, (py2 + this.t * 2) | 0, 55) > 0.9;
          var ch = k === 0 ? (headGlow ? '@' : d.chain)
                 : mutate2 ? dropGlyph(mutSeed)
                 : d.chain;
          var fade = 1 - (k / d.len) * 0.72;
          var col = k === 0 ? (headGlow ? '#eefcf8' : '#d0efe6')
                  : k < 3 ? '#c8ecdc'
                  : RR.shade(near, 0.85 - k * 0.015);
          r.scrAlpha(px2, py2, ch, col, fade);
        }
      }
    }
  };

  var FAR_CHARS = [';', ',', '\'', ':', '.', '`'];

  RR.Effects = Effects;

  if (typeof module !== 'undefined' && module.exports) module.exports = RR;
})(typeof window !== 'undefined' ? window : globalThis);
