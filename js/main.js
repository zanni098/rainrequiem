/* ============================================================================
 * RAINREQUIEM - main.js  (v2 field edition)
 * Game orchestrator: state machine, fixed-timestep loop, chapter loading,
 * triggers, interaction, resting/saving, and headless-capture hooks.
 *
 * RENDER PIPELINE (the v2 heart):
 *   1. RR.Field.begin(camera)   -> vector scene ctx
 *   2. RR.Scenes.paintWorld     -> sky, ridges, ground, rain curtain
 *   3. RR.Entities.drawEntities -> vector silhouettes (props, foes, rider)
 *   4. fx.drawField             -> additive glows
 *   5. overlay cells (rain filaments, particles, HUD, dialogue)
 *   6. renderer.present()       -> field integrates -> dense glyph frame
 *   7. fade on top
 * ========================================================================== */
(function (root) {
  'use strict';
  var RR = root.RR = root.RR || {};

  function Game(canvas) {
    this.canvas = canvas;
    this.renderer = new RR.Renderer(canvas);
    this.fx = new RR.Effects();
    this.audio = RR.Audio;
    this.dialogue = new RR.Dialogue(this);
    this.story = new RR.Story(this);
    this.ui = new RR.UI(this);
    this.player = RR.Entities.createPlayer(this);
    this.enemies = [];
    this.projectiles = [];
    this.world = null;
    this.chapterId = 0;
    this.state = 'title';
    this.time = 0;
    this.hitstop = 0;
    this.deathCount = 0;
    this.activeBoss = null;
    this.pendingLevelUp = false;
    this.settings = {};
    this._thunderWired = false;
    this._acc = 0;
    this._last = 0;
  }

  /* --------------------------------------------------------------- *
   * Chapter / scene management
   * --------------------------------------------------------------- */
  Game.prototype.loadChapter = function (id, keepPlayer) {
    this.chapterId = id;
    this.world = RR.World.build(id);
    this.enemies = [];
    this.projectiles = [];
    this.activeBoss = null;
    this.world.spawns.forEach(function (s) {
      RR.Entities.spawnEnemy(this, s.type, s.x, s.y);
    }, this);
    if (!keepPlayer) {
      this.player.x = 10; this.player.y = 28;
      this.player.vx = 0; this.player.vy = 0;
    }
    this.renderer.setPalette(this.world.palette);
    this.renderer.follow(this.player.x, this.player.y, this.world.w, this.world.h, 0, true);
    var cfg = RR.CHAPTERS[id];
    this.fx.setWeather(cfg.rainDensity, cfg.wind);
    this.audio.setMood(cfg.music);
    this.audio.setRain(cfg.rainDensity);
    if (cfg.thunder && !this._thunderWired) {
      this._thunderWired = true;
      this.fx.thunder(7, 15, function (s) {
        this.renderer.flash = 0.35 * s;
        this.renderer.flashColor = '#dfeef2';
        this.audio.thunder(s);
      }.bind(this));
    } else if (!cfg.thunder) {
      this._thunderWired = false;
      this.fx.lightningCallback = null;
    }
    this.renderer.crtOn = !!(this.settings && this.settings.crt);
  };

  Game.prototype.nextChapter = function (id) {
    var g = this;
    g.audio.sfx('chapter');
    g.ui.fadeOut(function () {
      g.loadChapter(id);
      g.saveGame();
      g.setState('play');
      g.ui.showCard(RR.CHAPTERS[id].name, [
        'the drowned road', 'Lanternreach, forty lamps against the dark',
        'the Orchard of Doors', 'the Hollow Field', 'the Weeping Gate'
      ][id]);
      g.ui.fade = 0; g.ui.fadeDir = -1;
      if (id === 0) {
        g.story.chapterIntro(0);
      }
    });
  };

  Game.prototype.startNewGame = function () {
    var g = this;
    this.story = new RR.Story(this);
    this.player = RR.Entities.createPlayer(this);
    g.ui.fadeOut(function () {
      g.loadChapter(0);
      g.saveGame();
      g.setState('play');
      g.ui.showCard(RR.CHAPTERS[0].name, 'the drowned road');
      g.ui.fade = 0; g.ui.fadeDir = -1;
      g.story.chapterIntro(0);
    });
  };

  Game.prototype.continueGame = function () {
    var data = RR.Save.read();
    if (!data || !RR.Save.validate(data)) { this.startNewGame(); return; }
    var g = this;
    g.ui.fadeOut(function () {
      g.story = new RR.Story(g);
      g.player = RR.Entities.createPlayer(g);
      g.loadChapter(data.chapter);
      var p = g.player;
      p.x = data.player.x; p.y = data.player.y;
      p.hp = data.player.hp; p.maxHp = data.player.maxHp;
      p.ember = data.player.ember; p.maxEmber = data.player.maxEmber;
      p.level = data.player.level; p.xp = data.player.xp;
      p.stats = data.player.stats; p.damp = data.player.damp;
      p.mounted = data.player.mounted;
      Object.keys(data.flags).forEach(function (k) { g.story.flags[k] = data.flags[k]; });
      g.world.fired = data.fired || {};
      (data.relitLamps || []).forEach(function (lampId) {
        g.world.props.forEach(function (pr) {
          if (pr.interact === lampId) {
            pr.light = true; pr.name = 'prop_lantern_lit';
            pr.glow = { r: 5.5, color: '#ffb050' };
          }
        });
      });
      g.setState('play');
      g.ui.fade = 0; g.ui.fadeDir = -1;
      g.ui.showHint('The rain resumes where it left off.');
    });
  };

  Game.prototype.setState = function (s) {
    this.state = s;
    if (s === 'dead') { this.deathCount++; this.ui.deathT = 0; }
    if (s === 'title') {
      this.audio.setMood('title'); this.audio.setRain(0.7);
      this.fx.setWeather(0.7, 0.4);
      this.renderer.setPalette(RR.World.PALETTES.road);
    }
  };

  /* --------------------------------------------------------------- *
   * Saving
   * --------------------------------------------------------------- */
  Game.prototype.saveGame = function () {
    RR.Save.write(this);
  };

  Game.prototype.saveSettings = function () {
    this.settings = this.settings || {};
    this.settings.crt = this.renderer.crtOn;
    this.settings.sound = this.audio.enabled;
    RR.Save.writeSettings(this.settings);
  };

  Game.prototype.restAtLantern = function () {
    var pl = this.player;
    pl.hp = pl.maxHp;
    pl.damp = 0;
    pl.ember = Math.max(pl.ember, 40);
    this.enemies = this.enemies.filter(function (e) { return e.boss; });
    this.world.spawns.forEach(function (s) {
      RR.Entities.spawnEnemy(this, s.type, s.x, s.y);
    }, this);
    this.saveGame();
    this.audio.sfx('lamp');
    this.fx.burst(pl.x, pl.y, 14, {
      chars: ['\u00b7', '*', 'o'], colors: ['#ffdf9a', '#fff4d0'],
      spMax: 6, gravity: -2
    });
    this.ui.showHint('The flame drinks the Damp. The road waits. (saved)');
  };

  Game.prototype.onPlayerDeath = function () {
    var g = this;
    g.renderer.slowmo = 1.2;
    g.audio.sfx('hollow');
    setTimeout(function () { g.setState('dead'); }, 700);
  };

  Game.prototype.showEnding = function (id) {
    var g = this;
    g.story.choiceMade = id;
    RR.Save.clear();
    g.ui.fadeOut(function () {
      g.setState('ending');
      g.ui.startEnding(id);
      g.ui.fade = 0; g.ui.fadeDir = -1;
      g.renderer.slowmo = 0;
      g.fx.setWeather(id === 'hollow' ? 1.1 : 0.5, 0.4);
      g.audio.setRain(id === 'hollow' ? 1 : 0.4);
    });
  };

  Game.prototype.showHint = function (t) { this.ui.showHint(t); };

  /* --------------------------------------------------------------- *
   * Update
   * --------------------------------------------------------------- */
  Game.prototype.update = function (dt) {
    this.time += dt;
    var r = this.renderer;

    r.flash = Math.max(0, r.flash - dt * 1.6);

    switch (this.state) {
      case 'title':
        this.ui.updateTitle(dt);
        this.fx.update(dt, r, null, this);
        break;

      case 'help':
      case 'about':
        if (RR.Input.pressed('interact') || RR.Input.pressed('attack') || RR.Input.pressed('pause')) {
          this.setState(this._helpReturn || 'title');
          this._helpReturn = null;
        }
        break;

      case 'play': {
        if (RR.Input.pressed('pause')) { this.setState('pause'); break; }
        if (RR.Input.pressed('toggleCrt')) { r.crtOn = !r.crtOn; this.saveSettings(); }
        if (RR.Input.pressed('toggleRain')) { this.fx.rainEnabled = !this.fx.rainEnabled; }

        if (this.hitstop > 0) { this.hitstop -= dt; break; }

        var scale = 1;
        if (r.slowmo > 0) { r.slowmo -= dt; scale = 0.25; }
        var sdt = dt * scale;

        if (this.dialogue.active) {
          /* frozen world, dialogue advances */
        } else {
          if (this.pendingLevelUp) { this.setState('levelup'); break; }
          this.player.update(sdt);
          for (var i = 0; i < this.enemies.length; i++) {
            RR.Entities.updateEnemy(this, this.enemies[i], sdt);
          }
          this.enemies = this.enemies.filter(function (e) { return !e.dead; });
          RR.Entities.updateProjectiles(this, sdt);
          RR.Entities.resolveTouch(this, sdt);
          this.checkTriggers();
          this.checkInteract();
        }
        this.dialogue.update(dt);
        this.fx.update(sdt, r, this.world, this);
        this.audio.updateMusic(dt);
        this.audio.tickThunder(dt, null);
        r.follow(this.player.x, this.player.y, this.world.w, this.world.h, sdt);
        break;
      }

      case 'pause':
        this.ui.updatePause();
        break;

      case 'levelup':
        this.ui.updateLevelUp();
        break;

      case 'dead':
        this.ui.deathT += dt;
        this.fx.update(dt * 0.4, r, this.world, this);
        if (this.ui.deathT > 1.2) {
          if (RR.Input.pressed('interact') || RR.Input.pressed('attack')) {
            if (RR.Save.hasSave()) this.continueGame();
            else this.startNewGame();
          }
          if (RR.Input.pressed('dash')) this.setState('title');
        }
        break;

      case 'ending':
        this.fx.update(dt, r, null, this);
        this.audio.updateMusic(dt);
        break;
    }

    r.updateShake(dt);
    this.ui.update(dt);
  };

  Game.prototype.checkTriggers = function () {
    var pl = this.player;
    for (var i = 0; i < this.world.triggers.length; i++) {
      var t = this.world.triggers[i];
      if (this.world.fired[t.id]) continue;
      if (pl.x >= t.x1 && pl.x <= t.x2) {
        this.world.fired[t.id] = true;
        this.story.onTrigger(t.id);
      }
    }
  };

  Game.prototype.checkInteract = function () {
    var pl = this.player;
    var best = null, bestD = 1e9, bestKind = null;
    for (var i = 0; i < this.world.props.length; i++) {
      var p = this.world.props[i];
      if (!p.interact) continue;
      var d = RR.dist(pl.x, pl.y, p.x + 2, p.y + 3);
      if (d < 4.5 && d < bestD) {
        bestD = d; best = p; bestKind = 'prop';
      }
    }
    for (var n = 0; n < this.world.npcs.length; n++) {
      var npc = this.world.npcs[n];
      var nd = RR.dist(pl.x, pl.y, npc.x + 4, npc.y + 6);
      if (nd < 4 && nd < bestD) { bestD = nd; best = npc; bestKind = 'npc'; }
    }
    if (best) {
      if (bestKind === 'prop') {
        this.ui.setInteractPrompt(best.light ? 'rest' : 'relight');
      } else {
        this.ui.setInteractPrompt('speak');
      }
      if (RR.Input.pressed('interact')) {
        if (bestKind === 'prop') this.story.onInteract(best);
        else this.story.onNpc(best);
      }
    } else {
      this.ui.setInteractPrompt(null);
    }
  };

  /* --------------------------------------------------------------- *
   * Render
   * --------------------------------------------------------------- */
  Game.prototype.render = function () {
    var r = this.renderer;
    var g = this;
    r.clearBuf();

    /* ---- menu / ending states: painted vista + UI ---- */
    if (this.state === 'title' || this.state === 'help' || this.state === 'about' || this.state === 'ending') {
      var pal = this.world ? this.world.palette : RR.World.PALETTES.road;
      r.setPalette(pal);
      var sctx = RR.Field.beginScreen();
      if (this.state === 'ending') {
        RR.Scenes.paintEnding(sctx, this.time, this.ui.ending ? this.ui.ending.id : 'dawn');
      } else {
        RR.Scenes.paintTitle(sctx, this.time, this.fx.rainEnabled ? this.fx.density : 0);
      }
      this.fx.drawRain(r, pal);
      if (this.state === 'title') this.ui.drawTitle(r);
      else if (this.state === 'help') this.ui.drawHelp(r, 'HOW TO PLAY', this.ui.HELP_LINES);
      else if (this.state === 'about') this.ui.drawHelp(r, 'ABOUT', this.ui.ABOUT_LINES);
      else this.ui.drawEnding(r);
      this.ui.drawOverlays(r);
      r.present();
      this.ui.drawFade(r);
      return;
    }

    /* ---- world scene ---- */
    var w = this.world;
    var sctx2 = RR.Field.begin(r.camLeftF(), r.camTopF());
    RR.Scenes.paintWorld(sctx2, r, w, this.time, r.flash);
    RR.Entities.drawEntities(this, sctx2);
    this.fx.drawField(sctx2, w.palette);
    this.fx.drawDust(r, w.palette);
    this.fx.drawRain(r, w.palette);
    this.fx.draw(r, w.palette);
    RR.Entities.drawProjectiles(this, r);

    if (this.state === 'dead') this.ui.drawDeath(r);
    else this.ui.drawHud(r, w.palette);
    if (this.state === 'pause') this.ui.drawPause(r);
    if (this.state === 'levelup') this.ui.drawLevelUp(r);

    this.ui.drawOverlays(r);
    r.present();
    this.ui.drawFade(r);
  };

  /* --------------------------------------------------------------- *
   * Main loop
   * --------------------------------------------------------------- */
  Game.prototype.start = function () {
    var g = this;
    this.settings = RR.Save.readSettings() || {};
    this.renderer.crtOn = !!(this.settings && this.settings.crt);
    if (this.settings.sound === false) { this.audio.enabled = false; }

    function frame(ts) {
      if (!g._last) g._last = ts;
      var dt = Math.min(RR.MAX_FRAME, (ts - g._last) / 1000);
      g._last = ts;
      g._acc += dt;
      var steps = 0;
      while (g._acc >= RR.TICK && steps < 6) {
        g.update(RR.TICK);
        RR.Input.endFrame();
        g._acc -= RR.TICK;
        steps++;
      }
      g.render();
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  };

  /* --------------------------------------------------------------- *
   * Headless capture hooks (used by docs/screenshots build)
   * --------------------------------------------------------------- */
  Game.prototype.captureScene = function (name, afterSec) {
    var g = this;
    function ready() {
      g.setState('play');
      g.player.dead = false;
      g.pendingLevelUp = false;
    }
    var mounted = function () { g.player.mounted = true; };

    switch (name) {
      case 'title':
        g.setState('title');
        return;
      case 'help':
        g.setState('help');
        return;
      case 'ch1':
        g.loadChapter(0); ready(); mounted();
        g.player.x = 96; g.player.y = 28;
        g.player.hp = 74;
        return;
      case 'ch1_intro':
        g.loadChapter(0); ready();
        g.player.x = 20; g.player.y = 27;
        g.story.flags.hasHorse = true;
        g.dialogue.say([
          { who: 'orven', text: 'Ride for Lanternreach. The lamplighter owes me a warm floor. And Veyra...' },
          { who: 'orven', text: '...do not stand still in the rain. Not for anyone. Not even me.' }
        ]);
        g.dialogue.shown = 999; g.dialogue.done = true;
        return;
      case 'ch2':
        g.loadChapter(1); ready();
        g.player.x = 62; g.player.y = 34;
        g.dialogue.say([{ who: 'marek', text: 'Marek. I light the lamps. What\'s left of them. You\'ll be wanting dry floor, and then you\'ll be wanting the Orchard of Doors.' }]);
        g.dialogue.shown = 999; g.dialogue.done = true;
        return;
      case 'ch2_fence':
        g.loadChapter(1); ready();
        g.player.x = 200; g.player.y = 30;
        g.story.flags.lanternsLit = 1;
        for (var i = 0; i < 5; i++) RR.Entities.spawnEnemy(g, 'gribbet', 206 + i * 3, 26 + i);
        g.player.attackT = 0.2; g.player.facing = 0;
        return;
      case 'ch3':
        g.loadChapter(2); ready(); mounted();
        g.player.x = 150; g.player.y = 26;
        return;
      case 'boss1':
        g.loadChapter(2); ready();
        g.player.x = 326; g.player.y = 30;
        g.world.bossArena.locked = true;
        var b1 = RR.Entities.spawnEnemy(g, 'gardener', 352, 24, { boss: true });
        b1.state = 'idle';
        g.activeBoss = b1;
        g.player.hp = 66;
        return;
      case 'ch4':
        g.loadChapter(3); ready(); mounted();
        g.player.x = 190; g.player.y = 26;
        g.renderer.flash = 0.3;
        return;
      case 'boss2':
        g.loadChapter(3); ready(); mounted();
        g.player.x = 452; g.player.y = 28;
        g.world.bossArena.locked = true;
        var c1 = RR.Entities.spawnEnemy(g, 'cavalier', 486, 22, { boss: true });
        var c2 = RR.Entities.spawnEnemy(g, 'cavalier', 496, 34, { boss: true }); c2.dir = -1;
        g.activeBoss = c1;
        g.player.hp = 58;
        return;
      case 'ch5':
        g.loadChapter(4); ready();
        g.player.x = 100; g.player.y = 28;
        g.player.hp = 70; g.player.damp = 0.55;
        return;
      case 'boss3':
        g.loadChapter(4); ready();
        g.player.x = 240; g.player.y = 38;
        g.world.bossArena.locked = true;
        var s1 = RR.Entities.spawnEnemy(g, 'sun', 258, 22, { boss: true });
        s1.t = 2; s1.patternT = 2.2;
        g.activeBoss = s1;
        g.player.hp = 52; g.player.ember = 100;
        return;
      case 'ending':
        g.loadChapter(4); ready();
        g.setState('ending');
        g.ui.startEnding('dawn');
        g.ui.ending.t = 20; g.ui.ending.shown = 99999; g.ui.endingDone = true;
        return;
    }
  };

  /* expose for tests/capture */
  root.__rr = { game: null };

  RR.boot = function (canvas) {
    RR.Input.attach(root.document);
    var game = new Game(canvas);
    root.__rr.game = game;
    game.setState('title');

    function fit() {
      var sw = root.innerWidth, sh = root.innerHeight;
      var scale = Math.min(sw / RR.CANVAS_W, sh / RR.CANVAS_H);
      canvas.style.width = (RR.CANVAS_W * scale | 0) + 'px';
      canvas.style.height = (RR.CANVAS_H * scale | 0) + 'px';
    }
    root.addEventListener('resize', fit);
    fit();

    var unlock = function () {
      game.audio.init();
      game.audio.resume();
      root.removeEventListener('keydown', unlock);
      root.removeEventListener('pointerdown', unlock);
    };
    root.addEventListener('keydown', unlock);
    root.addEventListener('pointerdown', unlock);

    var q = new URLSearchParams(root.location.search);
    var scene = q.get('scene');
    if (scene) {
      game.captureScene(scene, parseFloat(q.get('t') || '0'));
      var warm = parseFloat(q.get('t') || '2');
      for (var i = 0; i < warm * 60; i++) game.update(RR.TICK);
      game.render();
    } else if (q.get('autostart') === '1') {
      game.startNewGame();
    }

    game.start();
    return game;
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = RR;
})(typeof window !== 'undefined' ? window : globalThis);
