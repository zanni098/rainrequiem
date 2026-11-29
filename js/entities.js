/* ============================================================================
 * RAINREQUIEM - entities.js
 * Player, enemies, bosses, NPCs and projectiles. Combat uses 360-degree
 * directional attacks with arc sweeps, telegraphed enemy moves, i-frames,
 * knockback, hit-stop, crits, XP orbs and ember meter.
 * ========================================================================== */
(function (root) {
  'use strict';
  var RR = root.RR = root.RR || {};
  var P = RR.PLAYER;

  /* --------------------------------------------------------------- *
   * Stats table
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
    this.facing = 0;                 /* radians, last move dir */
    this.hp = P.maxHp; this.maxHp = P.maxHp;
    this.ember = 40; this.maxEmber = P.emberMax;
    this.level = 1; this.xp = 0;
    this.stats = { vigor: 0, edge: 0, swift: 0 };
    this.damp = 0;                   /* 0..1 memory erosion */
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
    var base = (this.mounted ? P.rideSpeed : P.walkSpeed) + this.stats.swift * P.speedPerSwift;
    return base;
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

    /* ---- movement ---- */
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

    /* dash */
    if (inp.pressed('dash') && this.dashCd <= 0 && this.dashT <= 0) {
      this.dashT = P.dashTime;
      this.dashCd = P.dashCooldown + (this.mounted ? 0.15 : 0);
      this.dashDir = moving ? this.facing : this.facing;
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

    /* attack */
    if (inp.pressed('attack') && this.attackCd <= 0) {
      this.attackCd = P.attackCooldown;
      this.attackT = 0.22;
      this.doAttack();
    }

    /* lantern surge */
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
      /* damage + stun in radius */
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

    /* mount / dismount */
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

    /* integrate + collide */
    var nx = this.x + this.vx * dt;
    var ny = this.y + this.vy * dt;
    var rad = this.mounted ? 1.6 : 0.8;
    if (!RR.World.collides(g.world, nx, this.y, rad)) this.x = nx;
    else this.vx = 0;
    if (!RR.World.collides(g.world, this.x, ny, rad)) this.y = ny;
    else this.vy = 0;

    /* arena walls during boss lock */
    var arena = g.world.bossArena;
    if (arena && arena.locked && arena.lockWalls) {
      this.x = RR.clamp(this.x, arena.x1 + 4, arena.x2 - 4);
    }

    /* ---- damp: the rain erodes memory ---- */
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

    /* lantern glow follows the rider */
    g.fx.glow(this.x, this.y, 4.2 + Math.sin(g.time * 3) * 0.3, '#ffcf70');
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
    /* slash also clears hostile projectiles */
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

  Player.prototype.spriteName = function () {
    if (this.mounted) {
      if (this.dashT > 0 || Math.abs(this.vx) + Math.abs(this.vy) > 2) return 'mount_gallop';
      return 'mount_idle';
    }
    if (this.hurtT > 0) return 'veyra_hurt';
    if (this.attackT > 0) return 'veyra_attack';
    if (this.dashT > 0) return 'veyra_dash';
    if (Math.abs(this.vx) + Math.abs(this.vy) > 1.2) return 'veyra_walk';
    return 'veyra_idle';
  };

  Player.prototype.animFrame = function () {
    var name = this.spriteName();
    var def = RR.Sprites.get(name);
    if (!def) return 0;
    if (name === 'veyra_idle') return (this.game.time * 2.2 | 0) % def.frames.length;
    if (name === 'veyra_walk') return (this.walkT | 0) % def.frames.length;
    if (name === 'mount_gallop') return (this.walkT | 0) % def.frames.length;
    if (name === 'veyra_attack') return Math.min(def.frames.length - 1, ((0.22 - this.attackT) / 0.22 * def.frames.length) | 0);
    return (this.game.time * 2 | 0) % def.frames.length;
  };

  Player.prototype.draw = function (r) {
    var name = this.spriteName();
    var def = RR.Sprites.get(name);
    if (!def) return;
    var gx = Math.round(this.x - def.w / 2);
    var gy = Math.round(this.y - def.h / 2);
    var flash = this.iFrames > 0 && (this.iFrames * 20 | 0) % 2 === 0 ? 0.7 : 0;
    var flip = Math.cos(this.facing) < -0.05;
    if (Math.abs(Math.cos(this.facing)) < 0.05) flip = this._lastFlip || false; else this._lastFlip = flip;
    /* soft shadow */
    for (var s = 0; s < def.w - 2; s++) r.scr(gx + 1 + s, gy + def.h, ',', '#10161c');
    /* wet crimson reflection bleeding below (the rider's one warm color
     * mirrors in the drowned ground like the reference videos) */
    for (var rf = 0; rf < 2; rf++) {
      var wob = Math.sin(this.game.time * 3 + rf * 1.4) * 1.2;
      for (var rx = 2; rx < def.w - 3; rx++) {
        if (RR.hash2(gx + rx, rf, 5) > 0.45) {
          r.scrAlpha(gx + rx + wob, gy + def.h + 1 + rf, rf === 0 ? '~' : '\u00b7',
            '#7a2424', 0.34 - rf * 0.14);
        }
      }
    }
    RR.Sprites.draw(name, this.animFrame(), gx, gy, r.wr.bind(r), { flip: flip, flash: flash });
    /* cloak drips in the rain */
    if (Math.random() < 0.3) {
      this.game.fx.spawn({
        x: this.x + RR.lerp(-1, 1, Math.random()), y: this.y + def.h / 2 - 1,
        vx: RR.lerp(-1, 1, Math.random()), vy: 2, maxLife: 0.3,
        ch: RR.Rng((Math.random() * 999) | 0).pick(['\u00b7', ',', '.']),
        color: '#8a3434', gravity: 6
      });
    }
  };

  /* --------------------------------------------------------------- *
   * ENEMIES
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
    /* XP orbs home to the player */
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

  /* --- per-type AI --- */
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
      case 'firsthollow':
        aiShambler(game, e, dt, d, dx, dy, aggro);
        break;
      case 'gribbet':
        aiCritter(game, e, dt, d, dx, dy, aggro);
        break;
      case 'emberwraith':
        aiWraith(game, e, dt, d, dx, dy, aggro);
        break;
      case 'thornhusk':
        aiThorn(game, e, dt, d, dx, dy, aggro);
        break;
      case 'hollowrider':
        aiRider(game, e, dt, d, dx, dy, aggro);
        break;
      case 'wisp':
        aiWisp(game, e, dt, d, dx, dy, aggro);
        break;
      case 'sentinel':
        aiSentinel(game, e, dt, d, dx, dy, aggro);
        break;
      case 'gardener':
        aiGardener(game, e, dt, d, dx, dy);
        break;
      case 'cavalier':
        aiCavalier(game, e, dt, d, dx, dy);
        break;
      case 'sun':
        aiSun(game, e, dt, d, dx, dy);
        break;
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
    /* leash */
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
    /* states: idle -> chase -> windup -> strike -> recover */
    if (e.state === 'idle') {
      if (aggro) e.state = 'chase';
      else { /* slow wander */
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
    /* zig-zag hop toward player */
    if (e.t > 0.55) {
      e.t = 0;
      var ang = Math.atan2(dy, dx) + RR.lerp(-0.9, 0.9, Math.random());
      e.vx = Math.cos(ang) * e.speed; e.vy = Math.sin(ang) * e.speed * 0.6;
    }
  }

  function aiWraith(game, e, dt, d, dx, dy, aggro) {
    /* drifts, keeps distance, throws embers */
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
    /* charges horizontally across the field */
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

  /* --------------------------------------------------------------- *
   * BOSS 1: THE GARDENER
   * Pattern: teleport-vines -> halo slam -> (66%/33%) summon wraiths.
   * Vines telegraph with dim glyphs, then erupt.
   * --------------------------------------------------------------- */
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
        e.y = RR.clamp(pl.y + RR.lerp(-4, 4, Math.random()), 14, game.world.h - 10);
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
      /* telegraph then erupt each spot */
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
      /* halo slam: radial ring of light bolts */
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
    /* halo glow */
    game.fx.glow(e.x, e.y, 6.5, '#ffdf9a');
  }

  function summon(game, e, n) {
    game.audio.sfx('roar');
    for (var i = 0; i < n; i++) {
      var w = spawnEnemy(game, 'emberwraith', e.x + RR.lerp(-8, 8, Math.random()), e.y + RR.lerp(-4, 4, Math.random()));
      game.fx.burst(w.x, w.y, 10, { chars: ['@', 'o', '\u00b7'], colors: ['#f09840', '#ffd070'] });
    }
  }

  /* --------------------------------------------------------------- *
   * BOSS 2: THE PALE CAVALIERS (twin mounted duel)
   * Charge across the arena in telegraphed lanes, then sweep-slash.
   * --------------------------------------------------------------- */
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
      /* align to the lane */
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

  /* --------------------------------------------------------------- *
   * BOSS 3: THE MOURNING SUN
   * Hovers at the arena top. Patterns rotate: tearfall columns, grief
   * words that drift at the player, corona pulse rings. Phase 2 at 50%
   * adds spiral weeping and faster tempo.
   * --------------------------------------------------------------- */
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
    /* hover drift */
    e.x = arena.x1 + (arena.x2 - arena.x1) / 2 + Math.sin(e.t * 0.4) * (18 + e.phase * 4);
    e.y = 22 + Math.sin(e.t * 0.7) * 2;

    e.patternT = (e.patternT || 0) + dt;
    var interval = e.phase === 2 ? 2.1 : 3.0;
    if (e.patternT > interval) {
      e.patternT = 0;
      e.pattern = ((e.pattern || 0) + 1) % (e.phase === 2 ? 4 : 3);
      var words = ['FORGOT', 'DROWNED', 'ALONE', 'COLD', 'NAMELESS'];
      switch (e.pattern) {
        case 0: /* tearfall columns */
          for (var i = 0; i < (e.phase === 2 ? 5 : 3); i++) {
            var tx = RR.clamp(pl.x + RR.lerp(-14, 14, Math.random()), arena.x1 + 6, arena.x2 - 6);
            game.projectiles.push({
              x: tx, y: 4, vx: 0, vy: 11, type: 'tear', hostile: true, dmg: 8,
              life: 6, ch: 'T', color: '#9fe8dc', trail: true, seed: Math.random() * 9
            });
          }
          game.audio.sfx('ember');
          break;
        case 1: /* grief words */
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
        case 2: /* corona pulse */
          game.audio.sfx('surge');
          for (var a = 0; a < 12; a++) {
            var ang2 = a / 12 * Math.PI * 2 + e.t;
            game.projectiles.push({
              x: e.x, y: e.y + 6, vx: Math.cos(ang2) * 7, vy: Math.sin(ang2) * 7 * 0.55,
              type: 'spark', hostile: true, dmg: 9, life: 3, ch: '\u00b0', color: '#ffe8b0', trail: true
            });
          }
          break;
        case 3: /* phase-2 spiral */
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
    /* eternal tears + glow */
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
   * Projectiles
   * --------------------------------------------------------------- */
  function updateProjectiles(game, dt) {
    var pl = game.player;
    for (var i = game.projectiles.length - 1; i >= 0; i--) {
      var p = game.projectiles[i];
      p.life -= dt;
      if (p.type === 'xporb') {
        /* home to player */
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
        /* hit player */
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
   * Drawing all world entities, y-sorted
   * --------------------------------------------------------------- */
  function drawEntities(game, r) {
    var list = [];
    var i;
    for (i = 0; i < game.world.props.length; i++) list.push(game.world.props[i]);
    for (i = 0; i < game.world.npcs.length; i++) list.push(game.world.npcs[i]);
    for (i = 0; i < game.enemies.length; i++) if (!game.enemies[i].dead) list.push(game.enemies[i]);
    list.push(game.player);

    list.sort(function (a, b) { return (a.y + (a.h || 0)) - (b.y + (b.h || 0)); });

    for (i = 0; i < list.length; i++) {
      var o = list[i];
      if (o === game.player) { game.player.draw(r); continue; }
      if (o.name && o.name.indexOf('prop_') === 0) {
        var def = RR.Sprites.get(o.name);
        if (!def) continue;
        var frame = def.frames.length > 1 && !o.frozen ? (game.time * 2.4 | 0) % def.frames.length : 0;
        RR.Sprites.draw(o.name, o.interactLit ? frame : (def.frames.length > 1 ? (game.time * 2.4 | 0) % def.frames.length : 0), o.x, o.y, r.wr.bind(r), {});
        if (o.glow) game.fx.glow(o.x + def.w / 2, o.y + def.h / 2, o.glow.r, o.glow.color);
      } else if (o.sprite) {
        /* NPC */
        var nd = RR.Sprites.get(o.sprite);
        if (nd) RR.Sprites.draw(o.sprite, (game.time * 1.6 | 0) % nd.frames.length, o.x, o.y, r.wr.bind(r), {});
      } else {
        /* enemy */
        drawEnemy(game, o, r);
      }
    }
    drawProjectiles(game, r);
  }

  function drawEnemy(game, e, r) {
    var def = RR.Sprites.get(e.type === 'firsthollow' ? 'hollow' : e.type);
    if (!def) return;
    var gx = Math.round(e.x - def.w / 2);
    var gy = Math.round(e.y - def.h / 2);
    var scale = e.type === 'firsthollow' ? 1.6 : 1;
    var flash = e.hurtFlash > 0 ? 0.8 : 0;
    /* shadow */
    for (var s = 0; s < def.w - 2; s++) r.scr(gx + 1 + s, gy + def.h, ',', '#10161c');
    var frame = (e.animT * (e.type === 'gribbet' || e.type === 'wisp' ? 8 : 3) | 0) % def.frames.length;
    if (e.type === 'sun') frame = (game.time * 1.2 | 0) % def.frames.length;
    var wr = r.wr.bind(r);
    if (scale > 1) {
      /* draw scaled by duplicating cells */
      for (var y = 0; y < def.h; y++) {
        var line = def.frames[frame][y] || '';
        for (var x = 0; x < line.length; x++) {
          var ch = line[x];
          if (ch === ' ' || ch === '.') continue;
          var col = def.map[ch];
          if (!col) continue;
          if (flash) col = '#ffffff';
          for (var sy = 0; sy < 2; sy++) for (var sx = 0; sx < 2; sx++) {
            wr(gx + x * 2 + sx, gy + y * 2 + sy, ch, col);
          }
        }
      }
    } else {
      RR.Sprites.draw(e.type === 'firsthollow' ? 'hollow' : e.type, frame, gx, gy, wr, { flip: e.dir < 0, flash: flash });
    }
    /* enemy aura: a dim colored halo separates foes from terrain noise */
    var AURA = {
      hollow: '#4a5a54', gribbet: '#2e8868', emberwraith: '#a84c1c',
      thornhusk: '#5c3a94', hollowrider: '#6a746e', wisp: '#5cb8a8',
      sentinel: '#3f5c58', firsthollow: '#5a6a64'
    };
    if (AURA[e.type]) game.fx.glow(e.x, e.y, e.type === 'sentinel' || e.type === 'firsthollow' ? 3.2 : 2.4, AURA[e.type]);
    /* telegraph '!' */
    if (e.state === 'windup' && (game.time * 8 | 0) % 2 === 0) {
      r.wr(Math.round(e.x), gy - 2, '!', '#ffe9a0');
    }
    /* stun stars */
    if (e.stun > 0) {
      var ang = game.time * 6;
      r.wr(Math.round(e.x + Math.cos(ang) * 2), gy - 1, '\u00b7', '#ffdf9a');
      r.wr(Math.round(e.x + Math.cos(ang + Math.PI) * 2), gy - 1, '\u00b7', '#ffdf9a');
    }
  }

  /* --------------------------------------------------------------- *
   * Contact damage + enemy touch resolution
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
    resolveTouch: resolveTouch
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = RR;
})(typeof window !== 'undefined' ? window : globalThis);
