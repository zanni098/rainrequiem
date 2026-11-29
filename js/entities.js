/* ============================================================================
 * RAINREQUIEM - entities.js  (v2 field edition)
 * Player, enemies, bosses, NPCs and projectiles. Combat logic is unchanged
 * from v1 (360-degree arc attacks, telegraphs, i-frames, knockback,
 * hit-stop, crits, XP orbs, ember meter). Drawing is NEW: every entity is
 * painted as a VECTOR SILHOUETTE into the scene canvas (RR.Art), which the
 * field renderer turns into dense glyph masses with rim light and interior
 * shading - the look of the reference footage.
 * ========================================================================== */
(function (root) {
  'use strict';
  var RR = root.RR = root.RR || {};
  var P = RR.PLAYER;

  /* --------------------------------------------------------------- *
   * Stats table (unchanged)
   * --------------------------------------------------------------- */
  var ENEMY_STATS = {
    hollow:      { hp: 26,  dmg: 8,  speed: 3.4, xp: 14, w: 9,  h: 13, touch: true  },
    gribbet:     { hp: 10,  dmg: 5,  speed: 8.5, xp: 6,  w: 7,  h: 5,  touch: true  },
    emberwraith: { hp: 34,  dmg: 9,  speed: 2.6, xp: 20, w: 9,  h: 11, touch: false },
    thornhusk:   { hp: 40,  dmg: 8,  speed: 0,   xp: 18, w: 9,  h: 12, touch: false },
    hollowrider: { hp: 60,  dmg: 14, speed: 9.0, xp: 30, w: 16, h: 11, touch: true  },
    wisp:        { hp: 12,  dmg: 6,  speed: 7.0, xp: 8,  w: 5,  h: 5,  touch: true  },
    sentinel:    { hp: 90,  dmg: 18, speed: 2.2, xp: 40, w: 11, h: 15, touch: true  },
    firsthollow: { hp: 120, dmg: 12, speed: 3.8, xp: 60, w: 12, h: 15, touch: true  },
    gardener:    { hp: 240, dmg: 12, speed: 2.8, xp: 150, w: 17, h: 15, touch: true },
    cavalier:    { hp: 150, dmg: 15, speed: 11.0, xp: 120, w: 17, h: 12, touch: true },
    sun:         { hp: 460, dmg: 10, speed: 0,   xp: 300, w: 34, h: 17, touch: true }
  };

  /* --------------------------------------------------------------- *
   * PLAYER
   * --------------------------------------------------------------- */
  function Player(game) {
    this.game = game;
    this.x = 12; this.y = 28;
    this.vx = 0; this.vy = 0;
    this.facing = 0;
    this.hp = P.maxHp; this.maxHp = P.maxHp;
    this.ember = 40; this.maxEmber = P.emberMax;
    this.level = 1; this.xp = 0;
    this.stats = { vigor: 0, edge: 0, swift: 0 };
    this.damp = 0;
    this.mounted = false;
    this.attackT = 0; this.attackCd = 0;
    this.dashT = 0; this.dashCd = 0; this.dashDir = 0;
    this.iFrames = 0; this.hurtT = 0;
    this.mountCd = 0;
    this.walkT = 0;
    this.dead = false;
    this.surgeT = 0;
  }

  Player.prototype.speed = function () {
    return (this.mounted ? P.rideSpeed : P.walkSpeed) + this.stats.swift * P.speedPerSwift;
  };

  Player.prototype.damage = function () {
    return P.attackDamage + this.stats.edge * P.damagePerEdge;
  };

  Player.prototype.update = function (dt) {
    var g = this.game;
    if (this.dead) return;

    var inp = RR.Input;
    this.attackCd = Math.max(0, this.attackCd - dt);
    this.dashCd = Math.max(0, this.dashCd - dt);
    this.iFrames = Math.max(0, this.iFrames - dt);
    this.hurtT = Math.max(0, this.hurtT - dt);
    this.mountCd = Math.max(0, this.mountCd - dt);
    this.attackT = Math.max(0, this.attackT - dt);
    this.surgeT = Math.max(0, this.surgeT - dt);

    var mx = 0, my = 0;
    if (inp.held('left')) mx -= 1;
    if (inp.held('right')) mx += 1;
    if (inp.held('up')) my -= 1;
    if (inp.held('down')) my += 1;
    var moving = mx !== 0 || my !== 0;
    if (moving) {
      var l = Math.sqrt(mx * mx + my * my);
      mx /= l; my /= l;
      this.facing = Math.atan2(my, mx);
    }

    if (inp.pressed('dash') && this.dashCd <= 0 && this.dashT <= 0) {
      this.dashT = P.dashTime;
      this.dashCd = P.dashCooldown + (this.mounted ? 0.15 : 0);
      this.dashDir = this.facing;
      this.iFrames = Math.max(this.iFrames, P.dashIFrames);
      g.audio.sfx('dash');
      for (var tr = 0; tr < 8; tr++) {
        g.fx.spawn({
          x: this.x - Math.cos(this.facing) * tr * 0.5, y: this.y - Math.sin(this.facing) * tr * 0.5,
          vx: RR.lerp(-2, 2, Math.random()), vy: RR.lerp(-1, 1, Math.random()),
          maxLife: 0.3, ch: '\u00b7', color: '#9fd4c8', gravity: 0
        });
      }
    }

    if (this.dashT > 0) {
      this.dashT -= dt;
      this.vx = Math.cos(this.dashDir) * P.dashSpeed;
      this.vy = Math.sin(this.dashDir) * P.dashSpeed * 0.7;
    } else if (moving) {
      var sp = this.speed() * (this.attackT > 0.12 ? 0.45 : 1);
      this.vx = mx * sp; this.vy = my * sp * 0.72;
      this.walkT += dt * (this.mounted ? 9 : 6.5);
    } else {
      this.vx *= 0.55; this.vy *= 0.55;
      this.walkT = 0;
    }

    if (inp.pressed('attack') && this.attackCd <= 0) {
      this.attackCd = P.attackCooldown;
      this.attackT = 0.22;
      this.doAttack();
    }

    if (inp.pressed('surge') && this.ember >= P.surgeCost) {
      this.ember -= P.surgeCost;
      this.surgeT = 0.5;
      this.iFrames = Math.max(this.iFrames, 0.4);
      g.audio.sfx('surge');
      g.renderer.shake(2.2, 0.3);
      g.fx.slashArc(this.x, this.y, this.facing, '#ffdf9a', true);
      g.fx.burst(this.x, this.y, 26, {
        chars: ['o', 'O', '@', '*', '\u00b7'], colors: ['#ffdf9a', '#ffb050', '#fff4d0'],
        spMin: 4, spMax: 14, lifeMin: 0.4, lifeMax: 0.9, gravity: -2
      });
      var dmgS = P.surgeDamage + this.stats.edge * 6;
      for (var ei = 0; ei < g.enemies.length; ei++) {
        var en = g.enemies[ei];
        var d = RR.dist(this.x, this.y, en.x, en.y);
        if (d < P.surgeRadius) {
          hurtEnemy(g, en, dmgS, false, (en.x - this.x) / (d || 1) * 4, (en.y - this.y) / (d || 1) * 2, true);
        }
      }
      for (var pi = g.projectiles.length - 1; pi >= 0; pi--) {
        var pr = g.projectiles[pi];
        if (pr.hostile && RR.dist(this.x, this.y, pr.x, pr.y) < P.surgeRadius + 1) {
          g.fx.burst(pr.x, pr.y, 4, { chars: ['\u00b7', '*'], colors: ['#ffdf9a'] });
          g.projectiles.splice(pi, 1);
        }
      }
    }

    if (inp.pressed('mount') && this.mountCd <= 0) {
      if (this.mounted) {
        this.mounted = false;
        g.audio.sfx('gallop');
      } else if (g.story.flags.hasHorse && !g.story.flags.ashWounded) {
        this.mounted = true;
        g.audio.sfx('gallop');
      } else if (g.story.flags.ashWounded) {
        g.story.say(['Ash stamps and tosses her head. The cut along her flank has not closed. She will not bear you further.']);
      }
      this.mountCd = P.mountCooldown;
    }

    var nx = this.x + this.vx * dt;
    var ny = this.y + this.vy * dt;
    var rad = this.mounted ? 1.6 : 0.8;
    if (!RR.World.collides(g.world, nx, this.y, rad)) this.x = nx;
    else this.vx = 0;
    if (!RR.World.collides(g.world, this.x, ny, rad)) this.y = ny;
    else this.vy = 0;

    var arena = g.world.bossArena;
    if (arena && arena.locked && arena.lockWalls) {
      this.x = RR.clamp(this.x, arena.x1 + 4, arena.x2 - 4);
    }

    /* damp: the rain erodes memory */
    var nearLight = this.nearLightRadius();
    if (nearLight > 0) {
      this.damp = Math.max(0, this.damp - RR.DAMP.clearRate * dt * (1 + nearLight));
      if (this.ember < this.maxEmber) this.ember = Math.min(this.maxEmber, this.ember + dt * 4);
    } else {
      this.damp = Math.min(1, this.damp + RR.DAMP.rate * dt);
    }
    if (this.damp >= 1 && !this._hollowTick) {
      this._hollowTick = true;
      this.maxHp = Math.max(30, Math.round(this.maxHp * (1 - RR.DAMP.hollowHpLoss)));
      this.hp = Math.min(this.hp, this.maxHp);
      g.audio.sfx('hollow');
      g.fx.number(this.x, this.y - 4, 'FORGET', '#9fe8dc', true);
    }
    if (this.damp < 0.95) this._hollowTick = false;

    /* lantern glow follows the rider (field additive) */
    g.fx.glow(this.x, this.y - 1, 4.6 + Math.sin(g.time * 3) * 0.3, '#ffb85e');
  };

  Player.prototype.nearLightRadius = function () {
    var g = this.game, best = 0;
    for (var i = 0; i < g.world.props.length; i++) {
      var p = g.world.props[i];
      if (!p.light) continue;
      var d = RR.dist(this.x, this.y, p.x + 2, p.y + 3);
      if (d < 9) best = Math.max(best, (9 - d) / 9);
    }
    return best;
  };

  Player.prototype.doAttack = function () {
    var g = this.game;
    g.audio.sfx('swing');
    var crit = Math.random() < 0.16 + this.level * 0.008;
    var reach = P.attackRange + (this.mounted ? 0.9 : 0);
    var dmg = this.damage() * (this.mounted ? 1.4 : 1) * (crit ? 2 : 1);
    g.fx.slashArc(this.x + Math.cos(this.facing) * 1.2, this.y + Math.sin(this.facing) * 0.8,
                  this.facing, crit ? '#ffe9a0' : '#dff4ee', crit);
    for (var i = 0; i < g.enemies.length; i++) {
      var e = g.enemies[i];
      var dx = e.x - this.x, dy = e.y - this.y;
      var d = Math.sqrt(dx * dx + dy * dy);
      if (d > reach + 1.4) continue;
      var ang = Math.atan2(dy, dx);
      var diff = Math.abs(((ang - this.facing + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
      if (diff < P.attackArc / 2 + 0.35) {
        hurtEnemy(g, e, dmg, crit, dx / (d || 1) * 5, dy / (d || 1) * 3, false);
        this.ember = Math.min(this.maxEmber, this.ember + P.emberPerHit);
        if (Math.random() < 0.3) g.audio.sfx('ember');
      }
    }
    for (var pi = g.projectiles.length - 1; pi >= 0; pi--) {
      var pr = g.projectiles[pi];
      if (!pr.hostile) continue;
      var pdx = pr.x - this.x, pdy = pr.y - this.y;
      var pd = Math.sqrt(pdx * pdx + pdy * pdy);
      if (pd > reach + 0.8) continue;
      var pang = Math.atan2(pdy, pdx);
      var pdiff = Math.abs(((pang - this.facing + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
      if (pdiff < P.attackArc / 2 + 0.5) {
        g.fx.burst(pr.x, pr.y, 4, { chars: ['\u00b7', 'o'], colors: ['#dff4ee', '#9fd4c8'] });
        g.projectiles.splice(pi, 1);
        g.audio.sfx('hit');
      }
    }
  };

  Player.prototype.hurt = function (amount, kx, ky) {
    var g = this.game;
    if (this.iFrames > 0 || this.dead) return;
    this.hp -= amount;
    this.iFrames = P.hurtIFrames;
    this.hurtT = 0.3;
    g.audio.sfx('hurt');
    g.renderer.shake(1.6, 0.22);
    g.hitstop = Math.max(g.hitstop, 0.05);
    g.fx.number(this.x, this.y - 3, '-' + Math.round(amount), '#ff6a5a', true);
    g.fx.burst(this.x, this.y, 8, { chars: ['*', 'o', '+'], colors: ['#ff8a6a', '#ffcf70'], spMax: 6 });
    this.vx += (kx || 0); this.vy += (ky || 0);
    if (this.hp <= 0) {
      this.hp = 0;
      this.dead = true;
      g.onPlayerDeath();
    }
  };

  Player.prototype.gainXp = function (amount) {
    this.xp += amount;
    while (this.level < RR.MAX_LEVEL && this.xp >= RR.xpForLevel(this.level)) {
      this.level++;
      this.game.audio.sfx('levelup');
      this.game.pendingLevelUp = true;
      this.game.fx.number(this.x, this.y - 5, 'LV ' + this.level, '#ffe9a0', true);
      this.game.fx.burst(this.x, this.y, 20, {
        chars: ['@', '*', 'o', '\u00b7'], colors: ['#ffe9a0', '#ffdf9a', '#fff4d0'],
        spMax: 9, gravity: -3, lifeMax: 1.1
      });
    }
  };

  var _drawBody = function (sctx, scale) {
    var dirX = Math.cos(this.facing);
    var dir = dirX < -0.05 ? -1 : 1;
    var spd = Math.abs(this.vx) + Math.abs(this.vy);
    var self = this;
    var draw = function () {
      if (self.mounted) {
        var gait = self.dashT > 0 || spd > 9 ? 2 : (spd > 1.2 ? 1 : 0);
        RR.Art.rider(sctx, self.x, self.y, self.game.time, gait, dir,
          { attack: self.attackT > 0 });
      } else {
        RR.Art.veyraFoot(sctx, self.x, self.y, self.game.time, spd > 1.2, dir,
          { attack: self.attackT > 0, dash: self.dashT > 0 });
      }
    };
    if (scale && scale !== 1) {
      sctx.save();
      sctx.translate(this.x, this.y);
      sctx.scale(scale, scale);
      sctx.translate(-this.x, -this.y);
      draw();
      sctx.restore();
    } else {
      draw();
    }
  };

  /* Vector draw into the scene canvas */
  Player.prototype.draw = function (sctx) {
    var g = this.game;
    var blink = this.iFrames > 0 && ((this.iFrames * 20) | 0) % 2 === 0;
    sctx.save();
    if (blink) sctx.globalAlpha = 0.45;

    /* wet-ground reflection: mirrored dim copy under the feet */
    var groundY = this.y + (this.mounted ? 6.5 : 4.6);
    if (this.y > 16) {
      sctx.save();
      sctx.globalAlpha = 0.16;
      sctx.translate(0, groundY);
      sctx.scale(1, -0.5);
      sctx.translate(0, -groundY);
      _drawBody.call(this, sctx, this.mounted ? 1.7 : 1);
      sctx.restore();
    }
    _drawBody.call(this, sctx, this.mounted ? 1.7 : 1);
    sctx.restore();

    /* cloak drips in the rain */
    if (Math.random() < 0.3) {
      g.fx.spawn({
        x: this.x + RR.lerp(-1, 1, Math.random()), y: this.y + 3,
        vx: RR.lerp(-1, 1, Math.random()), vy: 2, maxLife: 0.3,
        ch: RR.Rng((Math.random() * 999) | 0).pick(['\u00b7', ',', '.']),
        color: '#8a3434', gravity: 6
      });
    }
  };

  Player.prototype._drawBody = function (sctx) {
    _drawBody.call(this, sctx, this.mounted ? 1.7 : 1);
  };

  /* --------------------------------------------------------------- *
   * ENEMIES (logic unchanged)
   * --------------------------------------------------------------- */
  function spawnEnemy(game, type, x, y, opts) {
    var st = ENEMY_STATS[type];
    var e = {
      type: type, x: x, y: y, vx: 0, vy: 0,
      hp: st.hp, maxHp: st.hp, dmg: st.dmg, speed: st.speed, xp: st.xp,
      w: st.w, h: st.h, touch: st.touch,
      state: 'idle', t: 0, windup: 0, stun: 0, hurtFlash: 0,
      home: { x: x, y: y }, dir: Math.random() < 0.5 ? 1 : -1,
      boss: false, phase: 1, dead: false, seed: Math.random() * 100,
      animT: Math.random() * 3
    };
    if (opts) Object.keys(opts).forEach(function (k) { e[k] = opts[k]; });
    game.enemies.push(e);
    return e;
  }

  function hurtEnemy(game, e, dmg, crit, kx, ky, stun) {
    if (e.dead) return;
    e.hp -= dmg;
    e.hurtFlash = 0.18;
    game.audio.sfx(crit ? 'crit' : 'hit');
    game.fx.number(e.x + RR.lerp(-1, 1, Math.random()), e.y - e.h / 2 - 1,
      Math.round(dmg) + (crit ? '!' : ''), crit ? '#ffe9a0' : '#e8f4f0', crit);
    game.fx.burst(e.x, e.y, crit ? 10 : 5, {
      chars: ['*', 'o', '+', '\u00b7'], colors: ['#dff4ee', '#9fd4c8'],
      spMax: crit ? 9 : 5
    });
    game.hitstop = Math.max(game.hitstop, crit ? 0.07 : 0.03);
    e.vx += kx || 0; e.vy += ky || 0;
    if (stun) e.stun = Math.max(e.stun, RR.PLAYER.surgeStun);
    if (e.hp <= 0) killEnemy(game, e);
  }

  function killEnemy(game, e) {
    e.dead = true;
    game.audio.sfx('kill');
    game.renderer.shake(0.8, 0.15);
    game.fx.burst(e.x, e.y, e.boss ? 40 : 14, {
      chars: e.boss ? ['@', '#', '%', 'o', '*', '\u00b7'] : ['o', '*', '\u00b7', ','],
      colors: e.boss ? ['#fff4d0', '#ffe9a0', '#9fd4c8'] : ['#9fd4c8', '#5c8a80', '#3d5a52'],
      spMax: e.boss ? 16 : 8, lifeMax: e.boss ? 1.4 : 0.7
    });
    if (e.boss) {
      game.hitstop = 0.3;
      game.renderer.flash = 0.5;
      game.renderer.flashColor = '#fff4d0';
      game.audio.sfx('bossdie');
    }
    var orbs = Math.min(5, 1 + (e.xp / 15 | 0));
    for (var i = 0; i < orbs; i++) {
      game.projectiles.push({
        x: e.x + RR.lerp(-1.5, 1.5, Math.random()), y: e.y + RR.lerp(-1, 1, Math.random()),
        vx: RR.lerp(-3, 3, Math.random()), vy: RR.lerp(-4, -1, Math.random()),
        type: 'xporb', value: e.xp / orbs, hostile: false, life: 9,
        ch: 'o', color: '#ffdf9a', seed: Math.random() * 9
      });
    }
    game.story.onEnemyDead(e);
  }

  function updateEnemy(game, e, dt) {
    if (e.dead) return;
    var pl = game.player;
    e.t += dt;
    e.animT += dt;
    e.hurtFlash = Math.max(0, e.hurtFlash - dt);
    e.stun = Math.max(0, e.stun - dt);
    if (e.stun > 0) { e.vx *= 0.8; e.vy *= 0.8; integrateEnemy(game, e, dt); return; }

    var dx = pl.x - e.x, dy = pl.y - e.y;
    var d = Math.sqrt(dx * dx + dy * dy);
    var aggro = d < (e.type === 'thornhusk' || e.type === 'sentinel' ? 30 : 26);

    switch (e.type) {
      case 'hollow':
      case 'firsthollow': aiShambler(game, e, dt, d, dx, dy, aggro); break;
      case 'gribbet': aiCritter(game, e, dt, d, dx, dy, aggro); break;
      case 'emberwraith': aiWraith(game, e, dt, d, dx, dy, aggro); break;
      case 'thornhusk': aiThorn(game, e, dt, d, dx, dy, aggro); break;
      case 'hollowrider': aiRider(game, e, dt, d, dx, dy, aggro); break;
      case 'wisp': aiWisp(game, e, dt, d, dx, dy, aggro); break;
      case 'sentinel': aiSentinel(game, e, dt, d, dx, dy, aggro); break;
      case 'gardener': aiGardener(game, e, dt, d, dx, dy); break;
      case 'cavalier': aiCavalier(game, e, dt, d, dx, dy); break;
      case 'sun': aiSun(game, e, dt, d, dx, dy); break;
    }
    integrateEnemy(game, e, dt);
  }

  function integrateEnemy(game, e, dt) {
    e.vx *= Math.max(0, 1 - 4 * dt);
    e.vy *= Math.max(0, 1 - 4 * dt);
    var nx = e.x + e.vx * dt, ny = e.y + e.vy * dt;
    var rad = 0.8;
    if (!RR.World.collides(game.world, nx, e.y, rad)) e.x = nx; else e.vx = 0;
    if (!RR.World.collides(game.world, e.x, ny, rad)) e.y = ny; else e.vy = 0;
    if (e.type !== 'gardener' && e.type !== 'cavalier' && e.type !== 'sun') {
      var lx = e.x - e.home.x, ly = e.y - e.home.y;
      var ld = Math.sqrt(lx * lx + ly * ly);
      if (ld > 46) { e.x = e.home.x + lx / ld * 46; e.y = e.home.y + ly / ld * 46; }
    }
    if (game.world.bossArena && game.world.bossArena.locked) {
      var a = game.world.bossArena;
      e.x = RR.clamp(e.x, a.x1 + 3, a.x2 - 3);
    }
  }

  function aiShambler(game, e, dt, d, dx, dy, aggro) {
    if (e.state === 'idle') {
      if (aggro) e.state = 'chase';
      else {
        if (Math.random() < dt * 0.4) { e.dir = Math.random() < 0.5 ? 1 : -1; }
        e.vx = e.dir * e.speed * 0.25;
      }
    } else if (e.state === 'chase') {
      if (d > 34) { e.state = 'idle'; return; }
      if (d < 2.2) { e.state = 'windup'; e.windup = 0.55; return; }
      e.vx = dx / d * e.speed;
      e.vy = dy / d * e.speed * 0.7;
      e.dir = dx > 0 ? 1 : -1;
    } else if (e.state === 'windup') {
      e.windup -= dt;
      e.vx *= 0.8; e.vy *= 0.8;
      if (e.windup <= 0) {
        e.state = 'recover'; e.t = 0;
        game.fx.slashArc(e.x + dx / (d || 1) * 1.2, e.y + dy / (d || 1) * 0.8,
          Math.atan2(dy, dx), '#8a9a94', false);
        if (d < 3.0) game.player.hurt(e.dmg, dx / (d || 1) * 4, dy / (d || 1) * 2);
      }
    } else if (e.state === 'recover') {
      if (e.t > 0.7) e.state = 'chase';
    }
  }

  function aiCritter(game, e, dt, d, dx, dy, aggro) {
    if (!aggro) {
      if (Math.random() < dt * 2) { e.vx = RR.lerp(-e.speed, e.speed, Math.random()); e.vy = RR.lerp(-e.speed * 0.5, e.speed * 0.5, Math.random()); }
      return;
    }
    if (e.t > 0.55) {
      e.t = 0;
      var ang = Math.atan2(dy, dx) + RR.lerp(-0.9, 0.9, Math.random());
      e.vx = Math.cos(ang) * e.speed; e.vy = Math.sin(ang) * e.speed * 0.6;
    }
  }

  function aiWraith(game, e, dt, d, dx, dy, aggro) {
    if (aggro) {
      var want = 11;
      var dir = d > want + 2 ? 1 : (d < want - 2 ? -1 : 0);
      e.vx = dx / (d || 1) * e.speed * dir + Math.sin(e.animT * 2 + e.seed) * 1.2;
      e.vy = dy / (d || 1) * e.speed * dir * 0.6 + Math.cos(e.animT * 1.7 + e.seed) * 0.8;
      if (e.state === 'idle' && d < 24) { e.state = 'windup'; e.windup = 0.7; }
      else if (e.state === 'windup') {
        e.windup -= dt;
        if (e.windup <= 0) {
          e.state = 'idle'; e.t = 0;
          var ang = Math.atan2(dy, dx);
          game.projectiles.push({
            x: e.x, y: e.y - 1, vx: Math.cos(ang) * 8.5, vy: Math.sin(ang) * 8.5 * 0.7,
            type: 'ember', hostile: true, dmg: e.dmg, life: 3.2, ch: 'o', color: '#f09840', trail: true
          });
          game.audio.sfx('ember');
        }
      }
    }
  }

  function aiThorn(game, e, dt, d, dx, dy, aggro) {
    if (!aggro) return;
    if (e.state === 'idle') { e.state = 'windup'; e.windup = 1.1; }
    else if (e.state === 'windup') {
      e.windup -= dt;
      if (e.windup <= 0) {
        e.state = 'idle';
        for (var i = -1; i <= 1; i++) {
          var ang = Math.atan2(dy, dx) + i * 0.28;
          game.projectiles.push({
            x: e.x, y: e.y - 2, vx: Math.cos(ang) * 10, vy: Math.sin(ang) * 10 * 0.7,
            type: 'thorn', hostile: true, dmg: e.dmg, life: 2.4, ch: 'v', color: '#b090e0'
          });
        }
      }
    }
  }

  function aiRider(game, e, dt, d, dx, dy, aggro) {
    if (e.state === 'idle') {
      if (aggro) { e.state = 'windup'; e.windup = 0.75; }
    } else if (e.state === 'windup') {
      e.windup -= dt;
      e.dir = dx > 0 ? 1 : -1;
      if (e.windup <= 0) { e.state = 'charge'; e.t = 0; }
    } else if (e.state === 'charge') {
      e.vx = e.dir * e.speed;
      e.vy = dy / (d || 1) * e.speed * 0.12;
      if (e.t > 1.4 || Math.abs(e.vx) < 0.5) { e.state = 'recover'; e.t = 0; }
    } else if (e.state === 'recover') {
      if (e.t > 1.0) e.state = 'idle';
    }
  }

  function aiWisp(game, e, dt, d, dx, dy, aggro) {
    if (e.t > 0.4) {
      e.t = 0;
      var ang = aggro ? Math.atan2(dy, dx) + RR.lerp(-0.6, 0.6, Math.random())
                      : Math.random() * Math.PI * 2;
      e.vx = Math.cos(ang) * e.speed;
      e.vy = Math.sin(ang) * e.speed * 0.6;
    }
  }

  function aiSentinel(game, e, dt, d, dx, dy, aggro) {
    if (e.state === 'idle') {
      if (aggro) e.state = 'chase';
    } else if (e.state === 'chase') {
      if (d < 3.0) { e.state = 'windup'; e.windup = 0.9; return; }
      e.vx = dx / d * e.speed; e.vy = dy / d * e.speed * 0.6;
      e.dir = dx > 0 ? 1 : -1;
    } else if (e.state === 'windup') {
      e.windup -= dt;
      e.vx *= 0.85; e.vy *= 0.85;
      if (e.windup <= 0) {
        e.state = 'recover'; e.t = 0;
        game.renderer.shake(2.4, 0.25);
        game.audio.sfx('roar');
        game.fx.burst(e.x, e.y + 3, 18, { chars: ['*', 'o', '#'], colors: ['#8fb8b0', '#5f8880'], spMax: 10 });
        if (d < 4.2) game.player.hurt(e.dmg, dx / (d || 1) * 5, dy / (d || 1) * 2);
      }
    } else if (e.state === 'recover') {
      if (e.t > 1.2) e.state = 'chase';
    }
  }

  /* BOSS 1: THE GARDENER (unchanged logic) */
  function aiGardener(game, e, dt, d, dx, dy) {
    var pl = game.player;
    if (e.hp < e.maxHp * 0.66 && e.phase === 1) { e.phase = 2; summon(game, e, 1); }
    if (e.hp < e.maxHp * 0.33 && e.phase === 2) { e.phase = 3; summon(game, e, 2); }

    if (e.state === 'idle') {
      e.state = 'teleport'; e.windup = 0.5;
    } else if (e.state === 'teleport') {
      e.windup -= dt;
      if (e.windup <= 0) {
        game.fx.burst(e.x, e.y, 14, { chars: ['@', '*', '\u00b7'], colors: ['#fff2c8', '#ffb050'], spMax: 8 });
        e.x = RR.clamp(pl.x + RR.lerp(-9, 9, Math.random()), game.world.bossArena.x1 + 6, game.world.bossArena.x2 - 6);
        e.y = RR.clamp(pl.y + RR.lerp(-4, 4, Math.random()), 16, game.world.h - 10);
        game.fx.burst(e.x, e.y, 14, { chars: ['@', '*', '\u00b7'], colors: ['#fff2c8', '#ffb050'], spMax: 8 });
        game.audio.sfx('surge');
        e.state = 'vines'; e.t = 0;
        e.vineSpots = [];
        var n = e.phase + 2;
        for (var i = 0; i < n; i++) {
          e.vineSpots.push({
            x: pl.x + RR.lerp(-6, 6, Math.random()),
            y: pl.y + RR.lerp(-3, 3, Math.random()), t: 0
          });
        }
      }
    } else if (e.state === 'vines') {
      var erupted = 0;
      for (var v = 0; v < e.vineSpots.length; v++) {
        var spot = e.vineSpots[v];
        spot.t += dt;
        if (spot.t > 0.8 && !spot.done) {
          spot.done = true;
          game.fx.burst(spot.x, spot.y, 12, { chars: ['V', 'v', '|', '#'], colors: ['#8058c0', '#b090e0'], spMax: 7, up: 3 });
          game.audio.sfx('hit');
          if (RR.dist(pl.x, pl.y, spot.x, spot.y) < 2.6) pl.hurt(e.dmg, (pl.x - spot.x) * 2, (pl.y - spot.y));
          erupted++;
        }
      }
      if (e.t > 2.2) { e.state = 'slam'; e.t = 0; }
    } else if (e.state === 'slam') {
      if (e.t > 0.6 && !e._slammed) {
        e._slammed = true;
        game.audio.sfx('surge');
        game.renderer.shake(2, 0.3);
        game.renderer.flash = 0.25; game.renderer.flashColor = '#fff2c8';
        for (var a = 0; a < 10; a++) {
          var ang = a / 10 * Math.PI * 2;
          game.projectiles.push({
            x: e.x, y: e.y, vx: Math.cos(ang) * 9, vy: Math.sin(ang) * 9 * 0.62,
            type: 'halo', hostile: true, dmg: 10, life: 2.2, ch: '@', color: '#ffdf9a', trail: true
          });
        }
      }
      if (e.t > 1.4) { e.state = 'idle'; e._slammed = false; e.t = 0; }
    }
    game.fx.glow(e.x, e.y - 3, 6.5, '#ffdf9a');
  }

  function summon(game, e, n) {
    game.audio.sfx('roar');
    for (var i = 0; i < n; i++) {
      var w = spawnEnemy(game, 'emberwraith', e.x + RR.lerp(-8, 8, Math.random()), e.y + RR.lerp(-4, 4, Math.random()));
      game.fx.burst(w.x, w.y, 10, { chars: ['@', 'o', '\u00b7'], colors: ['#f09840', '#ffd070'] });
    }
  }

  /* BOSS 2: THE PALE CAVALIERS (unchanged) */
  function aiCavalier(game, e, dt, d, dx, dy) {
    var pl = game.player;
    var allies = game.enemies.filter(function (o) { return o.type === 'cavalier' && !o.dead; });
    var enraged = allies.length === 1;
    var spd = enraged ? 1.25 : 1;

    if (e.state === 'idle') {
      e.state = 'lane'; e.windup = 0.9 * (enraged ? 0.6 : 1);
      e.laneY = RR.clamp(pl.y + RR.lerp(-4, 4, Math.random()), 16, game.world.h - 12);
      e.dir = pl.x > e.x ? 1 : -1;
    } else if (e.state === 'lane') {
      e.windup -= dt;
      e.vy = (e.laneY - e.y) * 3;
      e.vx = e.dir * 1.2;
      if (e.windup <= 0) { e.state = 'charge'; e.t = 0; game.audio.sfx('gallop'); }
    } else if (e.state === 'charge') {
      e.vx = e.dir * e.speed * spd;
      if (Math.random() < dt * 20) {
        game.fx.spawn({ x: e.x - e.dir * 3, y: e.y + 3, vx: RR.lerp(-1, 1, Math.random()), vy: -1,
          maxLife: 0.4, ch: '\u00b7', color: '#8a9296', gravity: 0 });
      }
      if (e.t > 1.5 || (e.dir > 0 && e.x > game.world.bossArena.x2 - 8) || (e.dir < 0 && e.x < game.world.bossArena.x1 + 8)) {
        e.state = 'sweep'; e.t = 0;
        game.fx.slashArc(e.x, e.y, Math.atan2(pl.y - e.y, pl.x - e.x), '#d8dce0', true);
        if (d < 4.5) pl.hurt(e.dmg, dx / (d || 1) * 5, dy / (d || 1) * 2);
      }
    } else if (e.state === 'sweep') {
      if (e.t > 1.1 * (enraged ? 0.6 : 1)) { e.state = 'idle'; e.t = 0; }
    }
    game.fx.glow(e.x, e.y, 3.5, '#d8dce0');
  }

  /* BOSS 3: THE MOURNING SUN (unchanged) */
  function aiSun(game, e, dt, d, dx, dy) {
    var pl = game.player;
    var arena = game.world.bossArena;
    if (e.hp < e.maxHp * 0.5 && e.phase === 1) {
      e.phase = 2;
      game.audio.sfx('roar');
      game.renderer.flash = 0.6; game.renderer.flashColor = '#ffe8b0';
      game.renderer.shake(3, 0.6);
      game.story.say(['THE SUN REMEMBERS EVERY NAME THE RAIN HAS TAKEN.']);
    }
    e.x = arena.x1 + (arena.x2 - arena.x1) / 2 + Math.sin(e.t * 0.4) * (18 + e.phase * 4);
    e.y = 22 + Math.sin(e.t * 0.7) * 2;

    e.patternT = (e.patternT || 0) + dt;
    var interval = e.phase === 2 ? 2.1 : 3.0;
    if (e.patternT > interval) {
      e.patternT = 0;
      e.pattern = ((e.pattern || 0) + 1) % (e.phase === 2 ? 4 : 3);
      var words = ['FORGOT', 'DROWNED', 'ALONE', 'COLD', 'NAMELESS'];
      switch (e.pattern) {
        case 0:
          for (var i = 0; i < (e.phase === 2 ? 5 : 3); i++) {
            var tx = RR.clamp(pl.x + RR.lerp(-14, 14, Math.random()), arena.x1 + 6, arena.x2 - 6);
            game.projectiles.push({
              x: tx, y: 4, vx: 0, vy: 11, type: 'tear', hostile: true, dmg: 8,
              life: 6, ch: 'T', color: '#9fe8dc', trail: true, seed: Math.random() * 9
            });
          }
          game.audio.sfx('ember');
          break;
        case 1:
          for (var w = 0; w < (e.phase === 2 ? 3 : 2); w++) {
            var word = words[(Math.random() * words.length) | 0];
            var ang = Math.atan2(pl.y - e.y, pl.x - e.x) + RR.lerp(-0.4, 0.4, Math.random());
            for (var c = 0; c < word.length; c++) {
              game.projectiles.push({
                x: e.x + Math.cos(ang) * (3 + c * 1.6), y: e.y + 8 + Math.sin(ang) * c * 1.2,
                vx: Math.cos(ang) * 6.5, vy: Math.sin(ang) * 6.5,
                type: 'word', hostile: true, dmg: 12, life: 4,
                ch: word[c], color: '#ffd9a0', word: word, wi: c, homing: true
              });
            }
          }
          break;
        case 2:
          game.audio.sfx('surge');
          for (var a = 0; a < 12; a++) {
            var ang2 = a / 12 * Math.PI * 2 + e.t;
            game.projectiles.push({
              x: e.x, y: e.y + 6, vx: Math.cos(ang2) * 7, vy: Math.sin(ang2) * 7 * 0.55,
              type: 'spark', hostile: true, dmg: 9, life: 3, ch: '\u00b0', color: '#ffe8b0', trail: true
            });
          }
          break;
        case 3:
          for (var s = 0; s < 3; s++) {
            var ang3 = e.t * 2.4 + s * (Math.PI * 2 / 3);
            game.projectiles.push({
              x: e.x, y: e.y + 6, vx: Math.cos(ang3) * 6, vy: Math.abs(Math.sin(ang3)) * 5 + 2,
              type: 'tear', hostile: true, dmg: 8, life: 4, ch: 'T', color: '#9fe8dc'
            });
          }
          break;
      }
    }
    if (Math.random() < dt * (e.phase === 2 ? 14 : 7)) {
      game.fx.spawn({
        x: e.x + RR.lerp(-14, 14, Math.random()), y: e.y + 9,
        vx: 0, vy: RR.lerp(4, 8, Math.random()), maxLife: 1.6,
        ch: Math.random() < 0.5 ? 'T' : 't', color: '#9fe8dc', gravity: 2
      });
    }
    game.fx.glow(e.x, e.y + 4, 20, '#e8a850');
  }

  /* --------------------------------------------------------------- *
   * Projectiles (unchanged)
   * --------------------------------------------------------------- */
  function updateProjectiles(game, dt) {
    var pl = game.player;
    for (var i = game.projectiles.length - 1; i >= 0; i--) {
      var p = game.projectiles[i];
      p.life -= dt;
      if (p.type === 'xporb') {
        var dx = pl.x - p.x, dy = pl.y - p.y;
        var dd = Math.sqrt(dx * dx + dy * dy);
        if (dd < 14) {
          p.vx += dx / dd * 60 * dt; p.vy += dy / dd * 60 * dt;
        }
        p.vx *= 0.97; p.vy *= 0.97;
        if (dd < 1.2 || p.life <= 0) {
          pl.gainXp(p.value);
          game.fx.burst(p.x, p.y, 3, { chars: ['\u00b7', 'o'], colors: ['#ffdf9a'] });
          game.projectiles.splice(i, 1);
          continue;
        }
      } else {
        if (p.homing) {
          var hdx = pl.x - p.x, hdy = pl.y - p.y;
          var hdd = Math.sqrt(hdx * hdx + hdy * hdy) || 1;
          p.vx += hdx / hdd * 2.4 * dt; p.vy += hdy / hdd * 2.4 * dt;
          var sp = Math.sqrt(p.vx * p.vx + p.vy * p.vy);
          if (sp > 7.5) { p.vx *= 7.5 / sp; p.vy *= 7.5 / sp; }
        }
        if (p.trail && Math.random() < dt * 30) {
          game.fx.spawn({ x: p.x, y: p.y, vx: 0, vy: 0, maxLife: 0.3, ch: '\u00b7', color: p.color, gravity: 0 });
        }
        if (p.hostile && !pl.dead && RR.dist(pl.x, pl.y, p.x, p.y) < 1.3) {
          pl.hurt(p.dmg, p.vx * 0.3, p.vy * 0.3);
          game.projectiles.splice(i, 1);
          continue;
        }
        if (RR.World.collides(game.world, p.x, p.y, 0.2)) {
          game.fx.burst(p.x, p.y, 3, { chars: ['\u00b7', '.'], colors: [p.color] });
          game.projectiles.splice(i, 1);
          continue;
        }
      }
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.life <= 0) game.projectiles.splice(i, 1);
    }
  }

  function drawProjectiles(game, r) {
    for (var i = 0; i < game.projectiles.length; i++) {
      var p = game.projectiles[i];
      var ch = p.ch, col = p.color;
      if (p.type === 'xporb') {
        ch = (game.time * 6 + p.seed | 0) % 3 === 0 ? 'O' : 'o';
      }
      r.scr((p.x - r.camLeft()) | 0, (p.y - r.camTop()) | 0, ch, col);
      if (p.type === 'ember') {
        r.scr((p.x - r.camLeft() - (p.vx > 0 ? 1 : -1)) | 0, (p.y - r.camTop()) | 0, '\u00b7', '#a84c1c');
      }
    }
  }

  /* --------------------------------------------------------------- *
   * DRAWING (vector, into the scene canvas, y-sorted)
   * --------------------------------------------------------------- */
  var AURA = {
    hollow: '#4a5a54', gribbet: '#2e8868', emberwraith: '#a84c1c',
    thornhusk: '#5c3a94', hollowrider: '#6a746e', wisp: '#5cb8a8',
    sentinel: '#3f5c58', firsthollow: '#5a6a64'
  };

  function drawEnemy(game, e, sctx, r) {
    var t = game.time;
    /* gardener vine telegraphs on the field */
    if (e.type === 'gardener' && e.state === 'vines' && e.vineSpots) {
      for (var v = 0; v < e.vineSpots.length; v++) {
        var s = e.vineSpots[v];
        var p = Math.min(1, s.t / 0.8);
        sctx.save();
        sctx.strokeStyle = 'rgba(140,90,210,' + (0.25 + p * 0.4) + ')';
        sctx.lineWidth = 0.16;
        sctx.beginPath();
        sctx.ellipse(s.x, s.y, 1.6 + p * 1.4, 0.8 + p * 0.6, 0, 0, Math.PI * 2);
        sctx.stroke();
        sctx.restore();
      }
    }
    var flash = e.hurtFlash > 0;
    sctx.save();
    if (flash) {
      /* hurt: bright additive pass over the silhouette area */
      sctx.globalCompositeOperation = 'lighter';
      RR.Art.glow(sctx, e.x, e.y, Math.max(e.w, e.h) * 0.5, 'rgba(255,240,230,0.5)');
      sctx.globalCompositeOperation = 'source-over';
    }
    switch (e.type) {
      case 'hollow': RR.Art.hollow(sctx, e, t); break;
      case 'firsthollow':
        var big = { x: e.x, y: e.y, dir: e.dir, seed: e.seed };
        sctx.save();
        sctx.translate(e.x, e.y);
        sctx.scale(1.55, 1.55);
        sctx.translate(-e.x, -e.y);
        RR.Art.hollow(sctx, big, t);
        sctx.restore();
        break;
      case 'gribbet': RR.Art.gribbet(sctx, e, t); break;
      case 'emberwraith': RR.Art.emberwraith(sctx, e, t); break;
      case 'thornhusk': RR.Art.thornhusk(sctx, e, t); break;
      case 'hollowrider': RR.Art.hollowRider(sctx, e, t); break;
      case 'wisp': RR.Art.wisp(sctx, e, t); break;
      case 'sentinel': RR.Art.sentinel(sctx, e, t); break;
      case 'gardener': RR.Art.gardener(sctx, e, t); break;
      case 'cavalier': RR.Art.cavalier(sctx, e, t); break;
      case 'sun': RR.Art.sunBoss(sctx, e, t); break;
    }
    sctx.restore();
    if (AURA[e.type]) game.fx.glow(e.x, e.y, e.type === 'sentinel' || e.type === 'firsthollow' ? 3.2 : 2.4, AURA[e.type]);

    /* telegraph '!' + stun stars (overlay glyphs) */
    if (e.state === 'windup' && (t * 8 | 0) % 2 === 0) {
      r.wr(Math.round(e.x), Math.round(e.y - e.h / 2 - 2), '!', '#ffe9a0');
    }
    if (e.stun > 0) {
      var ang = t * 6;
      r.wr(Math.round(e.x + Math.cos(ang) * 2), Math.round(e.y - e.h / 2 - 1), '\u00b7', '#ffdf9a');
      r.wr(Math.round(e.x + Math.cos(ang + Math.PI) * 2), Math.round(e.y - e.h / 2 - 1), '\u00b7', '#ffdf9a');
    }
  }

  function drawEntities(game, sctx) {
    var r = game.renderer;
    var list = [];
    var i;
    for (i = 0; i < game.world.props.length; i++) list.push(game.world.props[i]);
    for (i = 0; i < game.world.npcs.length; i++) list.push(game.world.npcs[i]);
    for (i = 0; i < game.enemies.length; i++) if (!game.enemies[i].dead) list.push(game.enemies[i]);
    list.push(game.player);

    list.sort(function (a, b) { return (a.y + (a.h || 0)) - (b.y + (b.h || 0)); });

    for (i = 0; i < list.length; i++) {
      var o = list[i];
      if (o === game.player) { game.player.draw(sctx); continue; }
      if (o.name && o.name.indexOf('prop_') === 0) {
        RR.Art.prop(sctx, o, game.time);
      } else if (o.sprite) {
        /* NPC */
        var kind = o.id;
        RR.Art.npc(sctx, o.x, o.y, o.dir || 1, game.time, kind);
      } else {
        drawEnemy(game, o, sctx, r);
      }
    }
  }

  /* --------------------------------------------------------------- *
   * Contact damage (unchanged)
   * --------------------------------------------------------------- */
  function resolveTouch(game, dt) {
    var pl = game.player;
    if (pl.dead) return;
    for (var i = 0; i < game.enemies.length; i++) {
      var e = game.enemies[i];
      if (e.dead || !e.touch || e.stun > 0) continue;
      var d = RR.dist(pl.x, pl.y, e.x, e.y);
      if (d < 1.6) {
        var dx = pl.x - e.x, dy = pl.y - e.y;
        pl.hurt(e.dmg, dx / (d || 1) * 6, dy / (d || 1) * 3);
      }
    }
  }

  RR.Entities = {
    ENEMY_STATS: ENEMY_STATS,
    createPlayer: function (game) { return new Player(game); },
    spawnEnemy: spawnEnemy,
    hurtEnemy: hurtEnemy,
    updateEnemy: updateEnemy,
    updateProjectiles: updateProjectiles,
    drawEntities: drawEntities,
    drawProjectiles: drawProjectiles,
    resolveTouch: resolveTouch
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = RR;
})(typeof window !== 'undefined' ? window : globalThis);
