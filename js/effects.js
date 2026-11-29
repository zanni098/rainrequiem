/* ============================================================================
 * RAINREQUIEM - effects.js
 * The weather & juice layer:
 *   - 3-layer parallax rain (near/mid/far) with wind gusts, glyph-run
 *     streaks and ground splashes exactly in the style of the reference
 *     videos (teal streaks, bright near layer, dim far layer)
 *   - ambient glyph "data dust" field
 *   - sword arcs, hit sparks, ember trails, tear falls
 *   - floating damage numbers, lantern glows, lightning
 * ========================================================================== */
(function (root) {
  'use strict';
  var RR = root.RR = root.RR || {};

  var RAIN_CHARS = ['\\', '\\', '|', '|', '/', ';'];
  var RAIN_FAR_CHARS = [';', ',', '\'', ':', '.'];
  var SPLASH_CHARS = ['o', '*', '.', ';', '\u00b7'];
  var DUST_CHARS = ['0', 'O', 'Q', '8', 'd', 'a', 'B', 'c', 'o', '%'];
  var GLOW_CHARS = ['\u00b7', ':', '.', '\u00b0', '`', '\'', '*'];

  function Effects() {
    this.drops = [];         // screen-space rain drops
    this.dust = [];          // world-space ambient glyphs
    this.particles = [];     // world-space particles
    this.numbers = [];       // floating damage numbers
    this.arcs = [];          // sword arc animations
    this.glows = [];         // per-frame glow requests {x,y,r,color,seed}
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
   * Rain pool: keep a fixed pool, recycle drops that pass the bottom.
   * layer: 0 far (dim, slow), 1 mid, 2 near (bright, fast, splashes)
   * --------------------------------------------------------------- */
  Effects.prototype._spawnDrop = function (layer, cols, rows) {
    var speed, len, x, ground;
    /* curtain: rain mass drifts slowly across the screen (focal falloff) */
    var cx = cols * (0.5 + 0.34 * Math.sin(this.t * 0.13));
    var gauss = (Math.random() + Math.random() + Math.random()) / 1.5 - 1;
    switch (layer) {
      case 0:
        speed = RR.lerp(26, 40, Math.random());
        len = 1 + (Math.random() * 2 | 0);
        x = Math.random() * (cols + 40) - 20;
        ground = rows * RR.lerp(0.3, 0.99, Math.random());
        break;
      case 1:
        speed = RR.lerp(55, 80, Math.random());
        len = 2 + (Math.random() * 2 | 0);
        x = cx + gauss * cols * 0.42;
        ground = rows * RR.lerp(0.4, 0.99, Math.random());
        break;
      default:
        speed = RR.lerp(95, 140, Math.random());
        len = 6 + (Math.random() * 4 | 0);
        x = cx + gauss * cols * 0.4;
        /* most near drops land in the lower impact zone */
        ground = rows * (Math.random() < 0.7 ? RR.lerp(0.62, 1.0, Math.random()) : RR.lerp(0.1, 0.62, Math.random()));
        break;
    }
    return {
      layer: layer,
      x: x, y: Math.random() * rows - rows,
      speed: speed, len: len,
      ground: ground,
      bright: Math.random()
    };
  };

  Effects.prototype.ensurePools = function (cols, rows) {
    if (this.rainEnabled) {
      /* gusts: near-layer density breathes over time */
      var gust = 0.85 + 0.3 * Math.sin(this.t * 0.45) + 0.12 * Math.sin(this.t * 1.7);
      var want = Math.round((60 * this.density)       /* far  */
                          + (110 * this.density)       /* mid  */
                          + (210 * this.density * gust)); /* near */
    } else {
      var want = 0;
    }
    /* layer pattern: near-heavy [2,2,1,2,1,0] */
    var PATTERN = [2, 2, 1, 2, 1, 0];
    while (this.drops.length < want) {
      var layer = PATTERN[this.drops.length % PATTERN.length];
      var d = this._spawnDrop(layer, cols, rows);
      d.y = Math.random() * rows;
      this.drops.push(d);
    }
    while (this.drops.length > want) this.drops.pop();
  };

  /* --------------------------------------------------------------- *
   * Ambient dust: world-anchored glyph field with slow drift + parallax
   * --------------------------------------------------------------- */
  Effects.prototype.ensureDust = function (worldW, worldH) {
    var want = 90;
    while (this.dust.length < want) {
      this.dust.push({
        x: Math.random() * worldW, y: Math.random() * worldH,
        vx: RR.lerp(-0.4, 0.2, Math.random()), vy: RR.lerp(0.05, 0.5, Math.random()),
        ch: DUST_CHARS[(Math.random() * DUST_CHARS.length) | 0],
        seed: Math.random()
      });
    }
  };

  /* --------------------------------------------------------------- *
   * Particles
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
      drag: opts.drag || 0,
      scale: opts.scale || 1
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

  /* Sword arc: dir in radians, animates outward sweep */
  Effects.prototype.slashArc = function (x, y, dir, color, crit) {
    this.arcs.push({ x: x, y: y, dir: dir, life: 0, maxLife: crit ? 0.26 : 0.2, color: color || '#dff4ee', crit: !!crit });
  };

  /* Lantern glow request (drawn this frame) */
  Effects.prototype.glow = function (x, y, r, color, seed) {
    this.glows.push({ x: x, y: y, r: r, color: color, seed: seed || 0 });
  };

  /* --------------------------------------------------------------- *
   * Update
   * --------------------------------------------------------------- */
  Effects.prototype.update = function (dt, r, world, game) {
    this.t += dt;
    var cols = RR.COLS, rows = RR.ROWS;

    /* wind: one steady diagonal, only gentle breathing (the reference
     * videos keep a consistent slant so streaks read as wind-driven) */
    this.wind = this.baseWind + Math.sin(this.t * 0.2) * 0.06;

    this.ensurePools(cols, rows);
    if (world) this.ensureDust(world.w, world.h);

    /* camera delta for parallax */
    var camDX = r.cam.x - this._camX, camDY = r.cam.y - this._camY;
    this._camX = r.cam.x; this._camY = r.cam.y;

    var windPx = this.wind * 26;

    for (var i = 0; i < this.drops.length; i++) {
      var d = this.drops[i];
      var par = d.layer === 2 ? 1 : (d.layer === 1 ? 0.55 : 0.22);
      d.y += d.speed * dt * rows / 34;
      d.x += windPx * d.speed * dt * 0.01 * (0.4 + par * 0.6);
      d.x -= camDX * par;
      if (d.layer !== 2) d.y -= camDY * par * 0.5;
      if (d.y > d.ground || d.y > rows + 4) {
        if (d.layer === 2 && d.y > d.ground && d.ground > rows * 0.5 && Math.random() < 0.8) {
          var wx = r.screenToWorld(d.x, d.ground);
          /* multi-glyph splash burst (impact zone reads as wet ground) */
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
          /* expanding ripple ring where the drop lands */
          this.spawn({
            x: wx.x, y: wx.y, vx: 0, vy: 0, maxLife: 0.45,
            ch: '\u2248', color: '#7fbfa8', gravity: 0
          });
        }
        /* recycle: fresh position across the screen (wind drift must NOT
         * accumulate across recycles or drops pile up off-screen) */
        var nd = this._spawnDrop(d.layer, cols, rows);
        nd.y = -nd.len - Math.random() * 4;
        this.drops[i] = nd;
      }
    }

    /* dust drift */
    for (var k = 0; k < this.dust.length; k++) {
      var du = this.dust[k];
      du.x += du.vx * dt; du.y += du.vy * dt;
      if (du.x < 0) du.x += world.w; if (du.x > world.w) du.x -= world.w;
      if (du.y < 0) du.y += world.h; if (du.y > world.h) du.y -= world.h;
    }

    /* particles */
    for (var p = this.particles.length - 1; p >= 0; p--) {
      var pt = this.particles[p];
      pt.life += dt;
      if (pt.life >= pt.maxLife) { this.particles.splice(p, 1); continue; }
      pt.vy += pt.gravity * dt;
      if (pt.drag) { var f = Math.max(0, 1 - pt.drag * dt); pt.vx *= f; pt.vy *= f; }
      pt.x += pt.vx * dt; pt.y += pt.vy * dt;
    }

    /* damage numbers */
    for (var n = this.numbers.length - 1; n >= 0; n--) {
      var num = this.numbers[n];
      num.life += dt;
      num.y -= dt * 2.4;
      if (num.life >= num.maxLife) this.numbers.splice(n, 1);
    }

    /* arcs */
    for (var a = this.arcs.length - 1; a >= 0; a--) {
      this.arcs[a].life += dt;
      if (this.arcs[a].life >= this.arcs[a].maxLife) this.arcs.splice(a, 1);
    }

    /* lightning */
    if (this.lightningCallback) {
      this.lightningTimer -= dt;
      if (this.lightningTimer <= 0) {
        this.lightningCallback(0.4 + Math.random() * 0.6);
        this.lightningTimer = 5 + Math.random() * 9;
      }
    }
  };

  /* --------------------------------------------------------------- *
   * Draw - called between entities and HUD, writes into renderer buffer
   * --------------------------------------------------------------- */
  /* Dust field pass - drawn BEFORE entities (under them) */
  Effects.prototype.drawDust = function (r, pal) {
    pal = pal || {};
    var left = r.camLeft(), top = r.camTop();
    for (var i = 0; i < this.dust.length; i++) {
      var du = this.dust[i];
      var sx = (du.x - left) | 0, sy = (du.y - top) | 0;
      if (sx < -1 || sx > RR.COLS || sy < -1 || sy > RR.ROWS) continue;
      var tw = 0.5 + 0.5 * Math.sin(this.t * 0.8 + du.seed * 9);
      r.scrAlpha(sx, sy, du.ch, pal.dust || '#3a4a55', 0.18 + tw * 0.22);
    }
  };

  /* Main effects pass - drawn AFTER entities: glows, particles, arcs, numbers */
  Effects.prototype.draw = function (r, pal) {
    pal = pal || {};
    var cols = RR.COLS, rows = RR.ROWS;
    var i, d, pt;

    /* far & mid rain (behind terrain: skip - we draw rain AFTER entities so
     * near rain occludes them like the videos; far/mid drawn here first for
     * depth would double-draw, so instead: draw far dust first) */

    var left = r.camLeft(), top = r.camTop();

    /* lantern glows (under everything bright, additive feel) */
    for (i = 0; i < this.glows.length; i++) {
      var g = this.glows[i];
      var gx0 = Math.max(left, (g.x - g.r) | 0), gx1 = Math.min(left + cols, (g.x + g.r + 1) | 0);
      var gy0 = Math.max(top, (g.y - g.r) | 0), gy1 = Math.min(top + rows, (g.y + g.r + 1) | 0);
      for (var gy = gy0; gy < gy1; gy++) {
        for (var gx = gx0; gx < gx1; gx++) {
          var ddx = gx - g.x, ddy = gy - g.y;
          var dd = Math.sqrt(ddx * ddx + ddy * ddy);
          if (dd > g.r) continue;
          var a = (1 - dd / g.r);
          a = a * a * 0.55 * (0.8 + 0.2 * Math.sin(this.t * 2.2 + gx * 0.7 + gy));
          if (a < 0.1) continue;
          var h = RR.hash2(gx, gy, 7);
          if (h < a * 0.9) {
            var chi = (h * 977) % GLOW_CHARS.length;
            r.scrAlpha(gx, gy, GLOW_CHARS[chi | 0], g.color, a);
          }
        }
      }
    }
    this.glows.length = 0;

    /* particles */
    for (i = 0; i < this.particles.length; i++) {
      pt = this.particles[i];
      var a2 = 1 - pt.life / pt.maxLife;
      r.scrAlpha((pt.x - left) | 0, (pt.y - top) | 0, pt.ch, pt.color, a2);
    }

    /* sword arcs */
    for (i = 0; i < this.arcs.length; i++) {
      var arc = this.arcs[i];
      var prog = arc.life / arc.maxLife;
      var radius = RR.lerp(1.6, 4.1, prog);
      var spread = 0.95;
      for (var s = -3; s <= 3; s++) {
        var ang = arc.dir + s * (spread / 3) * (0.6 + prog * 0.4);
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
    for (i = 0; i < this.numbers.length; i++) {
      var num = this.numbers[i];
      var a3 = 1 - num.life / num.maxLife;
      var sx2 = (num.x - left) | 0, sy2 = (num.y - top) | 0;
      var txt = num.text;
      for (var c2 = 0; c2 < txt.length; c2++) {
        r.scrAlpha(sx2 - ((txt.length / 2) | 0) + c2, sy2, txt[c2],
          num.big ? '#ffe9a0' : num.color, a3);
      }
    }
  };

  /* Ground impact zone: persistent animated splash shimmer along the
   * bottom of the screen where the rain visibly LANDS. Screen-space so it
   * always reads as foreground water regardless of camera. */
  Effects.prototype.drawImpactZone = function (r, pal) {
    if (!this.rainEnabled) return;
    var rows = RR.ROWS, cols = RR.COLS;
    var base = pal.rainMid || '#6fae9a';
    for (var y = Math.floor(rows * 0.78); y < rows; y++) {
      var depth = (y - rows * 0.78) / (rows * 0.22); /* 0..1 into the zone */
      var p = 0.14 + depth * 0.34;
      for (var x = 0; x < cols; x++) {
        var h = RR.hash2(x, y, 1717);
        if (h > p) continue;
        var ph = (Math.sin(this.t * (2.4 + h * 3) + x * 0.8 + y * 1.7) + 1) / 2;
        if (ph < 0.35) continue;
        var ch = ph > 0.85 ? 'o' : (ph > 0.6 ? '\u00b7' : (h > 0.5 ? '.' : '`'));
        var shadeF = 0.45 + ph * 0.6 + depth * 0.25;
        r.scr(x, y, ch, RR.shade(base, Math.min(1.3, shadeF)));
      }
    }
  };

  /* Rain layers drawn on top of entities (after effects.draw) */
  Effects.prototype.drawRain = function (r, pal, everyNth) {
    if (!this.rainEnabled) return;
    var rows = RR.ROWS;
    var step = everyNth || 1;
    for (var i = 0; i < this.drops.length; i += step) {
      var d = this.drops[i];
      if (d.layer === 0) {
        /* far: mist dim, single glyph + tiny tail */
        var c = RAIN_FAR_CHARS[(d.bright * RAIN_FAR_CHARS.length) | 0] || ';';
        r.scr(d.x | 0, d.y | 0, c, RR.shade(pal.rainFar || '#3d5a52', 0.8 + d.bright * 0.5));
        if (d.len > 2) r.scr((d.x - this.wind * 0.8) | 0, (d.y - 1) | 0, ',', RR.shade(pal.rainFar || '#3d5a52', 0.65));
      } else if (d.layer === 1) {
        /* mid: clear teal streaks */
        var head = d.bright > 0.55 ? '@' : '\\';
        var mid = pal.rainMid || '#6fae9a';
        r.scr(d.x | 0, d.y | 0, head, d.bright > 0.55 ? '#cfeee4' : RR.shade(mid, 1.05));
        for (var m = 1; m < Math.min(d.len, 3); m++) {
          r.scr((d.x - this.wind * m) | 0, (d.y - m) | 0, m % 2 ? '\\' : '|', RR.shade(mid, 0.92 - m * 0.1));
        }
      } else if (!everyNth) {
        /* near: the stars of the show - long bright motion-blur streaks
         * with white heads, clearly bigger than everything behind them */
        var bright = '#b8e4d8';
        r.scr(d.x | 0, d.y | 0, d.bright > 0.45 ? '@' : '\\', d.bright > 0.45 ? '#eefcf8' : '#d0efe6');
        for (var k = 1; k < d.len; k++) {
          var px = (d.x - this.wind * k * 1.3) | 0, py = (d.y - k) | 0;
          r.scr(px, py, '\\', RR.shade(bright, Math.max(0.6, 0.95 - k * 0.045)));
        }
      }
    }
  };

  RR.Effects = Effects;

  if (typeof module !== 'undefined' && module.exports) module.exports = RR;
})(typeof window !== 'undefined' ? window : globalThis);
