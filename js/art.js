/* ============================================================================
 * RAINREQUIEM - art.js
 * VECTOR SILHOUETTE ART LIBRARY. Every creature, prop and portrait is drawn
 * as a full-colour vector silhouette onto the scene canvas (world cell
 * units). The field renderer then converts that imagery into dense glyph
 * masses - the exact "3D render turned into ASCII" language of the
 * reference footage:
 *
 *   - SOLID MASSES with interior shading zones (never outline drawings)
 *   - RIM LIGHT on the sky side of every silhouette
 *   - SOFT EDGE DISSOLVE (wide low-alpha stroke) so shapes fade into the
 *     glyph field instead of ending in a hard border
 *   - VALUE INVERSION: the rider + horse are bright neutral silver against
 *     a coloured world, so the eye finds them instantly
 *   - GLOW = additive radial gradients -> glyph density falloff
 * ========================================================================== */
(function (root) {
  'use strict';
  var RR = root.RR = root.RR || {};

  /* ------------------------------------------------------------------ *
   * Shared colour scheme
   * ------------------------------------------------------------------ */
  var C = {
    /* Ash, the horse - bright silver (value inversion against the world) */
    horseBody: '#c2ced8', horseLit: '#f8fcfe', horseMid: '#dee7ed',
    horseDark: '#7c8894', horseDeep: '#2e343c', mane: '#23282f',
    hooves: '#181c22', eye: '#0c0e12',
    /* Veyra */
    cloak: '#a02020', cloakLit: '#e04848', cloakDeep: '#4c0d0d',
    hood: '#7e1616', face: '#d9c5a0', faceShade: '#8a7a5e',
    steel: '#cfdbe2', steelShade: '#7e8c96',
    /* hollows */
    hollowBody: '#3d4a4c', hollowDark: '#1d2628', hollowEye: '#9fe8dc',
    /* ember / wraith */
    emberCore: '#ffd070', emberMid: '#e07820', emberDeep: '#7a2e0a',
    /* thorn */
    thornBody: '#3a2a52', thornDark: '#1e1430', thornLit: '#8a5cc8',
    /* stone / sentinel */
    stoneBody: '#5a6a70', stoneDark: '#2c383e', stoneLit: '#93a5ac',
    mossLit: '#4a8a70',
    /* wisp */
    wispCore: '#dffff8', wispMid: '#7fe8d0', wispDeep: '#1e6a5c',
    /* gate / ruins */
    ruinBody: '#4a565e', ruinDark: '#242e34', ruinLit: '#7c8e96',
    doorGlow: '#ffb658', doorCore: '#ffe9b0',
    houseBody: '#4a4038', houseDark: '#262019', houseRoof: '#2e2822',
    windowLit: '#ffcf7e',
    wood: '#5c4a34', woodDark: '#332818',
    banner: '#6e1414', bannerLit: '#a83030',
    cloth: '#7a8288'
  };

  /* ------------------------------------------------------------------ *
   * Geometry helpers (all coords in CELL units)
   * ------------------------------------------------------------------ */
  function blob(ctx, pts, close) {
    ctx.beginPath();
    var n = pts.length;
    ctx.moveTo((pts[0][0] + pts[n - 1][0]) / 2, (pts[0][1] + pts[n - 1][1]) / 2);
    for (var i = 0; i < n; i++) {
      var a = pts[i], b = pts[(i + 1) % n];
      ctx.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
    }
    if (close !== false) ctx.closePath();
  }

  /* Fill + interior shade + rim + dissolve edge, the house style */
  function mass(ctx, pts, fill, opts) {
    opts = opts || {};
    blob(ctx, pts);
    ctx.fillStyle = fill;
    ctx.fill();
    /* soft dissolve edge: widen the silhouette at low alpha */
    if (opts.dissolve !== 0) {
      ctx.lineJoin = 'round';
      ctx.lineWidth = opts.dissolveW || 0.34;
      ctx.strokeStyle = fill;
      ctx.globalAlpha = (opts.dissolveA !== undefined ? opts.dissolveA : 0.42);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }

  function limb(ctx, x0, y0, x1, y1, x2, y2, w, color) {
    /* two-segment tapered leg */
    ctx.strokeStyle = color;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo(x1, y1, x2, y2);
    ctx.lineWidth = w;
    ctx.stroke();
  }

  /* Radial additive glow - becomes glyph-density falloff */
  function glow(ctx, x, y, r, inner, outer) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    var g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, inner);
    g.addColorStop(0.5, inner.replace(/[\d.]+\)$/, '0.14)'));
    g.addColorStop(1, outer || 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  /* Ground contact shadow (dark ellipse) */
  function shadow(ctx, x, y, w, h, a) {
    ctx.save();
    ctx.globalAlpha = a === undefined ? 0.55 : a;
    ctx.fillStyle = '#060a0e';
    ctx.beginPath();
    ctx.ellipse(x, y, w, h, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  /* Speckle texture inside a rect: pre-rendered noise pattern */
  var noisePattern = null;
  function noise(ctx, x, y, w, h, alpha, comp) {
    if (!noisePattern) {
      var c = document.createElement('canvas');
      c.width = 48; c.height = 48;
      var nc = c.getContext('2d');
      for (var i = 0; i < 700; i++) {
        var v = Math.random();
        nc.fillStyle = v > 0.5 ? 'rgba(255,255,255,0.5)' : 'rgba(0,0,0,0.5)';
        nc.fillRect((Math.random() * 48) | 0, (Math.random() * 48) | 0, 1, 1);
      }
      noisePattern = c;
    }
    ctx.save();
    ctx.globalAlpha = alpha;
    if (comp) ctx.globalCompositeOperation = comp;
    ctx.translate(x, y);
    ctx.fillStyle = ctx.createPattern(noisePattern, 'repeat');
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  /* Mirror the next draws (facing) */
  function face(ctx, x, dir, drawFn) {
    if (dir >= 0) { drawFn(); return; }
    ctx.save();
    ctx.translate(x, 0);
    ctx.scale(-1, 1);
    ctx.translate(-x, 0);
    drawFn();
    ctx.restore();
  }

  function lerp(a, b, t) { return a + (b - a) * t; }

  /* ================================================================== *
   * THE RIDER - VEYRA + ASH (mounted)
   * Anchor (x,y) = body centre. Facing right in local space.
   * gait: 0 idle, 1 walk, 2 gallop. t = animation clock.
   * ================================================================== */
  function rider(ctx, x, y, t, gait, dir, opts) {
    opts = opts || {};
    var bob = gait === 2 ? Math.sin(t * 14) * 0.22 : (gait === 1 ? Math.sin(t * 7) * 0.12 : Math.sin(t * 1.6) * 0.06);
    var lean = gait === 2 ? 0.5 : 0.15;
    var cloakT = t * (gait === 2 ? 9 : 4);

    face(ctx, x, dir, function () {
      ctx.save();
      ctx.translate(x, y + bob);

      /* ---- the dark pool: a soft radial shadow aura BEHIND the horse so
       * the bright mass reads against it (smooth, no hard ellipse edge) ---- */
      var poolG = ctx.createRadialGradient(0.6, 0.4, 1, 0.6, 0.4, 12.5);
      poolG.addColorStop(0, 'rgba(4,8,12,0.8)');
      poolG.addColorStop(0.55, 'rgba(4,8,12,0.55)');
      poolG.addColorStop(1, 'rgba(4,8,12,0)');
      ctx.fillStyle = poolG;
      ctx.beginPath();
      ctx.ellipse(0.6, 0.4, 12.5, 8.2, 0, 0, Math.PI * 2);
      ctx.fill();
      /* extra-dark band in the LEG zone: the gaps between the bright
       * leg columns must read as clear dark slots */
      var legG = ctx.createLinearGradient(0, 0.5, 0, 6.4);
      legG.addColorStop(0, 'rgba(4,7,10,0.74)');
      legG.addColorStop(1, 'rgba(4,7,10,0.30)');
      ctx.fillStyle = legG;
      ctx.fillRect(-7.2, 0.5, 14.4, 5.9);
      shadow(ctx, 0.6, 6.9, 9.6, 1.7, 0.6);

      /* ---- legs: four long bright columns, wide stance, clear gaps ---- */
      var phases = [0, Math.PI * 0.85, Math.PI * 0.15, Math.PI];
      var hips = [
        { x: -4.6, y: 0.85, reach: -1.15 },  /* rear pair, wide stance */
        { x: -1.9, y: 0.7, reach: -0.5 },
        { x: 2.6, y: 0.9, reach: 1.25 },    /* front pair, wide stance */
        { x: 5.2, y: 0.8, reach: 0.75 }
      ];
      var swings = gait === 2 ? 1 : (gait === 1 ? 0.45 : 0.06);
      for (var li = 0; li < 4; li++) {
        var hp = hips[li];
        var ph = t * (gait === 2 ? 13 : 6.5) + phases[li];
        var sw = Math.sin(ph) * swings;
        var front = hp.reach > 0;
        var kx = hp.x + hp.reach * 0.6 * (0.35 + sw * 0.55);
        var ky = hp.y + 2.6 + Math.cos(ph) * 0.35;
        var fx = hp.x + hp.reach * (0.6 + sw * 0.5);
        var fy = 6.2 - Math.abs(Math.sin(ph)) * (gait === 2 ? 0.6 : 0.12);
        limb(ctx, hp.x, hp.y, kx, ky, fx, fy, 1.1, li % 2 === 0 ? C.horseMid : C.horseBody);
        ctx.fillStyle = C.hooves;
        ctx.beginPath();
        ctx.ellipse(fx + (front ? 0.25 : -0.2), fy + 0.3, 0.55, 0.36, 0, 0, Math.PI * 2);
        ctx.fill();
        /* splash ring where the hoof strikes the water */
        ctx.strokeStyle = 'rgba(178,238,226,0.5)';
        ctx.lineWidth = 0.14;
        ctx.beginPath();
        ctx.ellipse(fx, fy + 0.75, 0.95 + (Math.sin(ph) * 0.5 + 0.5) * 0.8, 0.36, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      /* ---- tail: a LONG bright silver fan off the rump ---- */
      ctx.strokeStyle = C.horseDark;
      ctx.lineCap = 'round';
      for (var ti = 0; ti < 5; ti++) {
        ctx.lineWidth = 0.44 - ti * 0.05;
        ctx.globalAlpha = 0.95 - ti * 0.12;
        ctx.beginPath();
        ctx.moveTo(-4.9, -0.9 + ti * 0.5);
        ctx.quadraticCurveTo(-7.6 - ti * 0.5, -1.0 + ti * 0.65 + Math.sin(cloakT * 0.8 + ti) * 0.55,
                             -9.8 - ti * 0.55, 0.2 + ti * 0.9 + Math.sin(cloakT * 0.7 + ti * 1.7) * 0.95);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;

      /* ---- THE HORSE: barrel + neck + head as ONE unified bold mass
       * (a single silhouette reads best at cell resolution) ---- */
      mass(ctx, [
        /* barrel: rump -> back -> chest -> belly */
        [-5.2, -2.0], [-2.4, -2.6], [1.4, -2.7], [4.0, -2.5],
        /* shoulder up the neck (arched forward, not vertical) */
        [4.9, -1.6], [5.6, -2.5], [6.3, -3.7], [6.9, -4.9], [7.2, -5.6],
        /* poll -> forehead -> muzzle (head tips forward-down) */
        [8.1, -5.7], [8.9, -5.2], [9.9, -4.4], [10.5, -3.6], [10.2, -3.0],
        /* jaw -> throat -> chest */
        [9.3, -2.95], [8.3, -3.1], [7.5, -3.4], [6.9, -2.6], [6.2, -1.5],
        [5.2, -0.7],
        /* belly -> rump */
        [4.6, 0.55], [1.4, 1.15], [-2.4, 1.1], [-4.6, 0.5], [-5.4, -0.6]
      ], C.horseMid, { dissolveA: 0.2 });

      /* bright top line: spine + crest, the brightest edge of the animal */
      ctx.strokeStyle = C.horseLit; ctx.lineWidth = 0.4; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-4.7, -1.9);
      ctx.quadraticCurveTo(-0.5, -2.6, 3.4, -2.5);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(4.6, -2.2);
      ctx.quadraticCurveTo(5.9, -4.0, 7.0, -5.5);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(7.3, -5.6);
      ctx.quadraticCurveTo(8.4, -5.6, 9.2, -5.0);
      ctx.stroke();

      /* belly shade: one soft pass, kept subtle */
      ctx.globalAlpha = 0.4;
      mass(ctx, [[-3.9, 0.6], [-1.2, 1.2], [2.2, 1.2], [3.9, 0.7], [2.6, 1.32], [-1.4, 1.32], [-3.6, 0.95]], C.horseDark, { dissolve: 0, dissolveA: 0.25 });
      ctx.globalAlpha = 1;

      /* muzzle tip + nostril */
      ctx.fillStyle = 'rgba(50,58,68,0.85)';
      ctx.beginPath(); ctx.ellipse(9.95, -3.3, 0.55, 0.34, 0.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(226,242,248,0.85)';
      ctx.beginPath(); ctx.arc(10.15, -3.5, 0.2, 0, Math.PI * 2); ctx.fill();

      /* ears above the poll - short and bold */
      limb(ctx, 7.0, -5.6, 6.85, -6.3, 6.6, -6.9, 0.5, C.horseDark);
      limb(ctx, 7.6, -5.7, 7.85, -6.4, 8.15, -6.85, 0.46, C.horseMid);
      /* eye: dark pool + bright glint */
      ctx.fillStyle = 'rgba(20,24,30,0.9)';
      ctx.beginPath(); ctx.arc(8.35, -4.75, 0.34, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#dceef4';
      ctx.beginPath(); ctx.arc(8.42, -4.82, 0.13, 0, Math.PI * 2); ctx.fill();

      /* ---- saddle ---- */
      mass(ctx, [[-1.5, -2.75], [1.2, -2.87], [1.75, -1.9], [-1.0, -1.8]], C.woodDark, { dissolve: 0, dissolveA: 0.4 });

      /* ---- THE RIDER: seated, leaning into the ride ---- */
      var shX = 0.95 + lean, shY = -5.35;
      /* rider leg at the flank */
      mass(ctx, [[-0.6, -2.0], [0.8, -1.9], [1.45, -0.6], [0.35, 0.0], [-0.75, -0.4]], C.cloakDeep, { dissolve: 0 });
      /* torso */
      mass(ctx, [
        [-0.95, -2.1], [-0.3, -3.9], [shX - 0.15, shY + 0.4], [shX + 0.8, shY + 0.55],
        [1.6, -2.9], [1.2, -1.8]
      ], C.cloakDeep, { dissolve: 0, dissolveA: 0.3 });

      /* streaming cloak: the crimson banner of the Watchriders */
      var cw = Math.sin(cloakT) * 0.55, cw2 = Math.sin(cloakT + 1.9) * 0.7;
      mass(ctx, [
        [shX - 0.3, shY + 0.1], [shX + 0.6, shY + 0.35],
        [shX - 1.1 + cw * 0.4, shY + 1.6], [shX - 3.0 + cw, shY + 3.0 + cw2 * 0.4],
        [shX - 4.6 + cw2, shY + 2.1 + cw * 0.5], [shX - 2.6, shY + 0.55], [shX - 1.2, shY - 0.25]
      ], C.cloak, { dissolveA: 0.45 });
      /* cloak interior: darker underside so the streaming mass reads with
       * an internal fold, not one flat red ribbon */
      ctx.globalAlpha = 0.75;
      mass(ctx, [
        [shX - 0.2, shY + 0.7], [shX + 0.5, shY + 0.5],
        [shX - 1.3 + cw * 0.4, shY + 2.0], [shX - 2.9 + cw, shY + 3.2 + cw2 * 0.4],
        [shX - 4.1 + cw2, shY + 2.5 + cw * 0.5], [shX - 2.2, shY + 1.1], [shX - 0.8, shY + 0.2]
      ], C.cloakDeep, { dissolve: 0, dissolveA: 0.4 });
      ctx.globalAlpha = 1;
      ctx.strokeStyle = C.cloakLit; ctx.lineWidth = 0.24; ctx.globalAlpha = 0.9;
      ctx.beginPath();
      ctx.moveTo(shX + 0.55, shY + 0.4);
      ctx.quadraticCurveTo(shX - 1.3, shY + 1.1, shX - 4.4 + cw2, shY + 2.3 + cw * 0.5);
      ctx.stroke();
      ctx.globalAlpha = 1;

      /* hood + face: the head reads as a clear unit */
      mass(ctx, [
        [shX - 0.6, shY - 1.1], [shX + 0.1, shY - 1.45], [shX + 0.9, shY - 0.95],
        [shX + 0.95, shY - 0.1], [shX + 0.35, shY + 0.3], [shX - 0.65, shY + 0.14],
        [shX - 1.0, shY - 0.5]
      ], '#7e1616', { dissolve: 0, dissolveA: 0.3 });
      /* lit hood rim */
      ctx.strokeStyle = '#e05858'; ctx.lineWidth = 0.2; ctx.globalAlpha = 0.9;
      ctx.beginPath();
      ctx.moveTo(shX - 0.55, shY - 1.05);
      ctx.quadraticCurveTo(shX + 0.15, shY - 1.5, shX + 0.85, shY - 0.95);
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.fillStyle = C.face;
      ctx.beginPath();
      ctx.ellipse(shX + 0.35, shY - 0.45, 0.33, 0.42, -0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(20,14,10,0.95)';
      ctx.beginPath(); ctx.arc(shX + 0.47, shY - 0.55, 0.11, 0, Math.PI * 2); ctx.fill();

      /* sword arm (attack pose raises the blade) */
      if (opts.attack) {
        limb(ctx, shX + 0.45, shY + 0.75, shX + 1.75, shY - 0.55, shX + 2.55, shY - 1.85, 0.45, C.cloak);
        limb(ctx, shX + 2.35, shY - 1.65, shX + 3.65, shY - 3.3, shX + 4.5, shY - 4.6, 0.28, C.steel);
        glow(ctx, shX + 4.3, shY - 4.4, 1.8, 'rgba(210,230,240,0.55)');
      } else {
        limb(ctx, shX + 0.45, shY + 0.75, shX + 1.55, shY + 0.95, shX + 2.3, shY + 0.4, 0.45, C.cloak);
      }
      /* lantern at the hip */
      glow(ctx, 1.9, -1.2, 1.6, 'rgba(255,195,100,0.6)');

      ctx.restore();
    });
  }

  /* ================================================================== *
   * VEYRA ON FOOT - anchor centre, ~4 x 8 cells
   * ================================================================== */
  function veyraFoot(ctx, x, y, t, moving, dir, opts) {
    opts = opts || {};
    var step = moving ? Math.sin(t * 9) : 0;
    face(ctx, x, dir, function () {
      ctx.save();
      ctx.translate(x, y);
      shadow(ctx, 0, 4.1, 2.4, 0.7, 0.5);

      /* cloak body mass */
      mass(ctx, [
        [-1.5, 3.4], [-1.9, 1.2], [-1.3, -1.1], [0.2, -1.7], [1.4, -0.9],
        [1.7, 1.4], [1.2, 3.3], [-0.4, 3.7]
      ], C.cloak, { dissolveA: 0.45 });
      /* inner shade */
      mass(ctx, [[-1.4, 3.1], [-1.1, 0.4], [-0.4, -1.2], [0.6, -0.7], [0.9, 3.2], [-0.3, 3.5]], C.cloakDeep, { dissolve: 0, dissolveA: 0.4 });
      /* hood */
      mass(ctx, [[-0.85, -1.35], [0.0, -1.85], [0.8, -1.5], [0.85, -0.7], [0.2, -0.5], [-0.7, -0.6]], C.hood, { dissolve: 0, dissolveA: 0.4 });
      ctx.fillStyle = C.face;
      ctx.beginPath(); ctx.ellipse(0.3, -1.05, 0.25, 0.3, 0, 0, Math.PI * 2); ctx.fill();
      /* rim light on the cloak shoulder */
      ctx.strokeStyle = C.cloakLit; ctx.lineWidth = 0.2; ctx.globalAlpha = 0.9;
      ctx.beginPath();
      ctx.moveTo(0.6, -1.4);
      ctx.quadraticCurveTo(1.5, -0.4, 1.55, 1.1);
      ctx.stroke();
      ctx.globalAlpha = 1;

      /* legs */
      limb(ctx, -0.35, 3.2, -0.35 + step * 0.5, 3.8, -0.35 + step, 4.3, 0.42, C.horseDeep);
      limb(ctx, 0.35, 3.2, 0.35 - step * 0.5, 3.8, 0.35 - step, 4.3, 0.42, '#3c444c');

      /* sword */
      if (opts.attack) {
        limb(ctx, 0.7, -0.2, 1.9, -1.6, 2.9, -3.0, 0.26, C.steel);
        glow(ctx, 2.8, -2.9, 1.3, 'rgba(210,230,240,0.45)');
      } else {
        limb(ctx, 0.6, 0.2, 1.1, 1.2, 1.35, 2.2, 0.22, C.steelShade);
      }
      glow(ctx, 0.4, 0.6, 1.1, 'rgba(255,190,90,0.5)');
      ctx.restore();
    });
  }

  /* ================================================================== *
   * ENEMIES (anchor centre)
   * ================================================================== */
  function hollow(ctx, e, t) {
    var sway = Math.sin(t * 1.7 + e.seed) * 0.25;
    var x = e.x, y = e.y;
    face(ctx, x, e.dir, function () {
      ctx.save(); ctx.translate(x, y + sway * 0.3);
      shadow(ctx, 0, 6.4, 3.4, 0.9, 0.45);
      /* hunched ragged mass */
      mass(ctx, [
        [-4.2, 6.2], [-4.6, 3.4], [-3.6, 0.4], [-1.6, -1.9], [0.8, -2.4],
        [2.9, -1.2], [4.0, 1.6], [4.3, 4.4], [3.2, 6.4], [1.4, 5.8], [0.4, 6.5], [-1.2, 6.0], [-2.6, 6.6]
      ], C.hollowBody, { dissolveA: 0.5 });
      /* interior darkness */
      mass(ctx, [[-3.2, 5.6], [-3.4, 2.6], [-2.2, 0.2], [0.2, -1.2], [2.2, -0.2], [3.0, 3.2], [1.8, 5.8], [-1.4, 5.4]], C.hollowDark, { dissolve: 0, dissolveA: 0.55 });
      /* rim */
      ctx.strokeStyle = '#6a7a80'; ctx.lineWidth = 0.2; ctx.globalAlpha = 0.7;
      ctx.beginPath(); ctx.moveTo(-1.6, -1.9); ctx.quadraticCurveTo(0.8, -2.5, 2.9, -1.2); ctx.stroke();
      ctx.globalAlpha = 1;
      /* pale eyes */
      ctx.fillStyle = C.hollowEye;
      ctx.beginPath(); ctx.arc(-0.4, -0.9, 0.16, 0, Math.PI * 2); ctx.arc(0.6, -0.95, 0.16, 0, Math.PI * 2); ctx.fill();
      glow(ctx, 0.1, -0.9, 1.0, 'rgba(120,230,214,0.35)');
      ctx.restore();
    });
  }

  function gribbet(ctx, e, t) {
    var hop = Math.abs(Math.sin(t * 8 + e.seed)) * 1.1;
    var x = e.x, y = e.y - hop * 0.4;
    shadow(ctx, x, y + 2.4, 2.2, 0.6, 0.4);
    mass(ctx, [
      [x - 2.6, y + 1.2], [x - 3.0, y - 0.8], [x - 1.2, y - 2.1], [x + 1.4, y - 1.8],
      [x + 2.9, y - 0.2], [x + 2.4, y + 1.4], [x - 0.6, y + 1.9]
    ], '#2e5a46', { dissolveA: 0.45 });
    ctx.fillStyle = '#8affbe';
    ctx.beginPath(); ctx.arc(x - 0.9, y - 0.9, 0.18, 0, Math.PI * 2); ctx.arc(x + 0.7, y - 1.0, 0.18, 0, Math.PI * 2); ctx.fill();
    glow(ctx, x, y, 1.4, 'rgba(70,220,150,0.4)');
  }

  function emberwraith(ctx, e, t) {
    var fl = Math.sin(t * 3.1 + e.seed);
    var x = e.x, y = e.y + Math.sin(t * 2 + e.seed) * 0.7;
    glow(ctx, x, y, 3.4, 'rgba(255,150,50,0.35)');
    /* tattered flame body */
    mass(ctx, [
      [x - 3.2, y + 3.2], [x - 4.0, y + 0.6], [x - 2.6, y - 1.8], [x - 0.8, y - 3.6 + fl * 0.5],
      [x + 1.0, y - 3.2 - fl * 0.4], [x + 2.8, y - 1.4], [x + 3.8, y + 0.8], [x + 2.6, y + 3.0],
      [x + 1.0, y + 4.2 + fl * 0.4], [x - 1.2, y + 3.9], [x - 2.4, y + 4.4 - fl * 0.3]
    ], C.emberMid, { dissolveA: 0.55 });
    mass(ctx, [[x - 1.8, y + 2.6], [x - 2.2, y - 0.4], [x - 0.6, y - 2.2], [x + 1.2, y - 1.6], [x + 2.0, y + 1.8], [x + 0.2, y + 3.2]], C.emberDeep, { dissolve: 0, dissolveA: 0.6 });
    mass(ctx, [[x - 0.7, y + 1.4], [x - 0.9, y - 0.6], [x + 0.3, y - 1.7], [x + 1.0, y - 0.2], [x + 0.6, y + 1.2]], C.emberCore, { dissolve: 0, dissolveA: 0.6 });
    /* dark hood-face */
    ctx.fillStyle = 'rgba(20,8,4,0.85)';
    ctx.beginPath(); ctx.ellipse(x - 0.2, y - 0.6, 0.8, 1.0, 0, 0, Math.PI * 2); ctx.fill();
  }

  function thornhusk(ctx, e, t) {
    var x = e.x, y = e.y;
    shadow(ctx, x, y + 5.6, 3.6, 1.0, 0.5);
    mass(ctx, [
      [x - 3.6, y + 5.4], [x - 4.2, y + 1.8], [x - 3.0, y - 2.4], [x - 1.0, y - 4.6],
      [x + 1.2, y - 4.2], [x + 3.4, y - 1.8], [x + 4.0, y + 1.8], [x + 3.0, y + 5.2],
      [x + 1.0, y + 4.6], [x - 1.4, y + 5.0]
    ], C.thornBody, { dissolveA: 0.5 });
    mass(ctx, [[x - 2.4, y + 4.0], [x - 2.8, y], [x - 1.2, y - 3.2], [x + 1.0, y - 3.4], [x + 2.4, y + 1.6], [x + 1.2, y + 4.2]], C.thornDark, { dissolve: 0, dissolveA: 0.6 });
    /* thorns */
    ctx.strokeStyle = C.thornLit; ctx.lineWidth = 0.22; ctx.lineCap = 'round';
    for (var i = 0; i < 6; i++) {
      var a = -Math.PI / 2 + (i - 2.5) * 0.5 + Math.sin(t * 0.8 + i) * 0.06;
      var ox = Math.sin(a) * 3.4, oy = Math.cos(a) * 4.6 - 0.4;
      ctx.beginPath();
      ctx.moveTo(x + ox * 0.7, y + oy * 0.7);
      ctx.lineTo(x + ox * 1.45, y + oy * 1.25);
      ctx.stroke();
    }
    glow(ctx, x, y - 3.6, 1.6, 'rgba(150,90,220,0.4)');
  }

  /* Hollow rider - grey galloper (uses the same rig as the player, but
   * ashen, desaturated, rain-eaten) */
  function hollowRider(ctx, e, t) {
    var spd = Math.abs(e.vx) > 3 ? 2 : 1;
    var x = e.x, y = e.y;
    face(ctx, x, e.dir, function () {
      ctx.save();
      ctx.translate(x, y);
      shadow(ctx, 0.6, 5.4, 8.2, 1.4, 0.5);
      var phases = [0, Math.PI, Math.PI * 0.5, Math.PI * 1.5];
      var hips = [[-3.4, 0.6, 1], [-2.1, 0.6, -1], [3.2, 0.7, -1], [4.3, 0.7, 1]];
      for (var li = 0; li < 4; li++) {
        var hp = hips[li];
        var ph = t * 13 + phases[li];
        var sw = Math.sin(ph) * (spd === 2 ? 0.8 : 0.3);
        limb(ctx, hp[0], hp[1], hp[0] + 0.8 + sw, hp[1] + 2.2, hp[0] + sw * 2.2, 4.5, 0.6, C.hollowDark);
      }
      mass(ctx, [
        [-5.0, -1.9], [-2.2, -2.3], [1.6, -2.45], [4.4, -2.0], [5.3, -0.6],
        [4.5, 0.9], [1.5, 1.4], [-2.4, 1.3], [-4.6, 0.6], [-5.2, -0.5]
      ], '#49545a', { dissolveA: 0.4 });
      /* neck + head, drooping */
      mass(ctx, [
        [3.6, -1.6], [4.6, -2.5], [5.6, -3.8], [6.6, -4.6], [7.4, -4.4],
        [8.2, -3.9], [8.0, -3.3], [7.0, -3.2], [6.1, -2.5], [5.2, -1.2]
      ], '#55606a', { dissolveA: 0.4 });
      ctx.fillStyle = C.eye;
      ctx.beginPath(); ctx.arc(7.2, -3.9, 0.2, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = C.mane;
      for (var mi = 0; mi < 4; mi++) {
        ctx.lineWidth = 0.3;
        ctx.beginPath();
        ctx.moveTo(4.3 + mi * 0.6, -2.5 - mi * 0.45);
        ctx.quadraticCurveTo(3.8 + mi * 0.6, -2.8 - mi * 0.45, 3.2 + mi * 0.6, -2.3 - mi * 0.4);
        ctx.stroke();
      }
      /* ashen rider, featureless hood */
      mass(ctx, [[-1.0, -1.8], [-0.3, -3.5], [0.6, -4.4], [1.3, -3.4], [1.4, -2.2], [0.9, -1.4]], '#2b3136', { dissolve: 0, dissolveA: 0.4 });
      mass(ctx, [[-0.6, -4.1], [0.4, -4.5], [0.9, -3.9], [0.3, -3.6]], '#1d2126', { dissolve: 0 });
      ctx.fillStyle = C.hollowEye;
      ctx.beginPath(); ctx.arc(0.35, -3.9, 0.14, 0, Math.PI * 2); ctx.fill();
      /* tattered grey cloak */
      var cw = Math.sin(t * 7) * 0.5;
      mass(ctx, [[0.2, -4.2], [0.9, -4.0], [0.2 - 1.6 + cw, -2.2], [-2.8 + cw, -0.6], [-3.6 + cw, 0.8], [-2.2, -1.4], [-0.4, -2.8]], '#3c4248', { dissolveA: 0.45 });
      ctx.restore();
    });
  }

  function wisp(ctx, e, t) {
    var x = e.x, y = e.y + Math.sin(t * 2.4 + e.seed) * 0.5;
    glow(ctx, x, y, 2.6, 'rgba(120,240,220,0.5)');
    mass(ctx, [[x, y - 1.6], [x + 1.1, y - 0.4], [x + 0.7, y + 1.2], [x - 0.7, y + 1.2], [x - 1.1, y - 0.4]], C.wispMid, { dissolveA: 0.5 });
    mass(ctx, [[x, y - 0.9], [x + 0.5, y], [x, y + 0.8], [x - 0.5, y]], C.wispCore, { dissolve: 0 });
    /* trailing tail opposite of motion */
    var tx = x - (e.vx || 0) * 0.3, ty = y - (e.vy || 0) * 0.3;
    ctx.strokeStyle = C.wispDeep; ctx.lineWidth = 0.3; ctx.globalAlpha = 0.6;
    ctx.beginPath(); ctx.moveTo(x, y + 0.8); ctx.quadraticCurveTo(tx, ty + 1.6, tx - (e.vx || 0) * 0.4, ty + 2.2); ctx.stroke();
    ctx.globalAlpha = 1;
  }

  function sentinel(ctx, e, t) {
    var x = e.x, y = e.y;
    face(ctx, x, e.dir, function () {
      ctx.save(); ctx.translate(x, y);
      shadow(ctx, 0, 7.0, 4.2, 1.1, 0.55);
      mass(ctx, [
        [-4.4, 7.0], [-5.0, 3.2], [-4.4, -1.4], [-3.0, -4.6], [-0.6, -6.6],
        [1.8, -5.4], [3.6, -2.4], [4.4, 1.6], [4.0, 5.2], [2.2, 7.0], [0.0, 6.4], [-2.2, 6.8]
      ], C.stoneBody, { dissolveA: 0.45 });
      mass(ctx, [[-3.2, 6.0], [-3.8, 2.4], [-3.0, -1.6], [-1.6, -4.6], [0.4, -5.6], [1.6, -3.0], [2.4, 1.2], [2.0, 5.6], [0.0, 6.0], [-1.8, 5.6]], C.stoneDark, { dissolve: 0, dissolveA: 0.55 });
      /* cracks with moss light */
      ctx.strokeStyle = C.mossLit; ctx.lineWidth = 0.18; ctx.globalAlpha = 0.8;
      ctx.beginPath();
      ctx.moveTo(-1.4, -4.0); ctx.lineTo(-0.6, -1.0); ctx.lineTo(-1.4, 2.0); ctx.lineTo(-0.4, 5.0);
      ctx.moveTo(1.8, -2.0); ctx.lineTo(1.0, 1.4); ctx.lineTo(1.9, 4.4);
      ctx.stroke();
      ctx.globalAlpha = 1;
      /* single glowing eye */
      glow(ctx, 0.5, -4.6, 1.6, 'rgba(120,255,220,0.5)');
      ctx.fillStyle = '#cffff0';
      ctx.beginPath(); ctx.ellipse(0.55, -4.7, 0.32, 0.18, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    });
  }

  /* ================================================================== *
   * BOSSES
   * ================================================================== */
  function gardener(ctx, e, t) {
    var x = e.x, y = e.y + Math.sin(t * 0.9) * 0.4;
    face(ctx, x, e.dir, function () {
      ctx.save(); ctx.translate(x, y);
      /* dark pool so the boss reads as one figure */
      var gp = ctx.createRadialGradient(0, 0, 1, 0, 0, 14);
      gp.addColorStop(0, 'rgba(3,6,10,0.72)');
      gp.addColorStop(1, 'rgba(3,6,10,0)');
      ctx.fillStyle = gp;
      ctx.beginPath(); ctx.ellipse(0, 1, 14, 10, 0, 0, Math.PI * 2); ctx.fill();
      shadow(ctx, 0, 7.0, 5.2, 1.4, 0.6);
      /* robe */
      mass(ctx, [
        [-5.6, 7.0], [-6.2, 3.0], [-4.6, -1.6], [-2.4, -4.4], [0.2, -5.4],
        [2.6, -4.0], [4.4, -0.8], [5.2, 3.4], [4.4, 7.0], [2.2, 6.4], [0.0, 7.0], [-2.4, 6.4]
      ], '#74582f', { dissolveA: 0.4 });
      mass(ctx, [[-4.0, 6.0], [-4.6, 2.2], [-3.2, -1.8], [-1.2, -4.2], [1.0, -3.6], [2.8, -0.4], [3.4, 4.0], [1.6, 6.2], [-1.6, 5.8]], '#33261a', { dissolve: 0, dissolveA: 0.6 });
      /* hood + hidden face */
      mass(ctx, [[-1.6, -4.8], [0.0, -6.2], [1.8, -5.2], [2.0, -4.0], [0.6, -3.4], [-1.2, -3.8]], '#4a3a24', { dissolve: 0, dissolveA: 0.4 });
      ctx.fillStyle = 'rgba(255,220,150,0.9)';
      ctx.beginPath(); ctx.ellipse(0.35, -4.6, 0.14, 0.1, 0, 0, Math.PI * 2); ctx.fill();
      /* staff */
      limb(ctx, 4.2, -3.6, 4.6, 1.4, 4.4, 6.8, 0.34, C.woodDark);
      /* THE HALO - bright, continuous, raised clear of the boss bar */
      var hx = 0.1, hy = -9.0;
      /* dark slot directly behind the ring so it can't blend into the sky */
      var hs = ctx.createRadialGradient(hx, hy, 1.2, hx, hy, 5.6);
      hs.addColorStop(0, 'rgba(3,6,10,0.85)');
      hs.addColorStop(1, 'rgba(3,6,10,0)');
      ctx.fillStyle = hs;
      ctx.beginPath(); ctx.arc(hx, hy, 5.6, 0, Math.PI * 2); ctx.fill();
      glow(ctx, hx, hy, 6.2, 'rgba(255,220,140,0.66)');
      /* the halo as BEADS: bold filled dots orbiting above the hood -
       * each bead is a full cell, so the ring reads at glyph resolution */
      for (var i = 0; i < 10; i++) {
        var a = t * 1.1 + i * Math.PI / 5;
        var bx2 = hx + Math.cos(a) * 3.1;
        var by2 = hy + Math.sin(a) * 3.1 * 0.58;
        var pulse2 = 0.7 + 0.3 * Math.sin(t * 3 + i);
        ctx.fillStyle = 'rgba(255,237,176,' + pulse2.toFixed(2) + ')';
        ctx.beginPath(); ctx.arc(bx2, by2, 0.44, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(255,250,220,' + (pulse2 * 0.8).toFixed(2) + ')';
        ctx.beginPath(); ctx.arc(bx2, by2 - 0.08, 0.22, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = '#fff6d8';
      ctx.beginPath(); ctx.arc(hx, hy, 0.66, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    });
  }

  function cavalier(ctx, e, t) {
    var gait = Math.abs(e.vx) > 4 ? 2 : 1;
    var x = e.x, y = e.y;
    face(ctx, x, e.dir, function () {
      ctx.save(); ctx.translate(x, y + Math.sin(t * 13) * 0.15);
      /* dark pool behind the boss */
      var cp2 = ctx.createRadialGradient(0, 0, 1, 0, 0, 13.5);
      cp2.addColorStop(0, 'rgba(3,6,10,0.7)');
      cp2.addColorStop(1, 'rgba(3,6,10,0)');
      ctx.fillStyle = cp2;
      ctx.beginPath(); ctx.ellipse(0, 0.5, 13.5, 9, 0, 0, Math.PI * 2); ctx.fill();
      shadow(ctx, 0.6, 5.8, 8.6, 1.5, 0.6);
      var phases = [0, Math.PI, Math.PI * 0.5, Math.PI * 1.5];
      var hips = [[-3.4, 0.6, 1], [-2.1, 0.6, -1], [3.2, 0.7, -1], [4.3, 0.7, 1]];
      for (var li = 0; li < 4; li++) {
        var hp = hips[li];
        var ph = t * 12.4 + phases[li];
        var sw = Math.sin(ph) * (gait === 2 ? 0.85 : 0.35);
        limb(ctx, hp[0], hp[1], hp[0] + 0.8 + sw, hp[1] + 2.2, hp[0] + sw * 2.3, 4.5, 0.6, '#4c545c');
      }
      mass(ctx, [
        [-5.0, -1.9], [-2.2, -2.3], [1.6, -2.45], [4.4, -2.0], [5.3, -0.6],
        [4.5, 0.9], [1.5, 1.4], [-2.4, 1.3], [-4.6, 0.6], [-5.2, -0.5]
      ], '#6a737c', { dissolveA: 0.4 });
      mass(ctx, [
        [3.6, -1.6], [4.6, -2.5], [5.6, -3.9], [6.6, -4.8], [7.4, -4.5],
        [8.3, -3.8], [8.0, -3.2], [7.0, -3.1], [6.1, -2.4], [5.2, -1.1]
      ], '#79838e', { dissolveA: 0.4 });
      ctx.fillStyle = C.eye;
      ctx.beginPath(); ctx.arc(7.2, -3.9, 0.2, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#cfd8e0'; ctx.lineWidth = 0.16; ctx.globalAlpha = 0.8;
      ctx.beginPath(); ctx.moveTo(3.9, -2.2); ctx.quadraticCurveTo(5.4, -4.2, 6.6, -4.75); ctx.stroke();
      ctx.globalAlpha = 1;
      /* armored rider */
      mass(ctx, [[-1.1, -1.8], [-0.4, -3.6], [0.5, -4.6], [1.5, -3.5], [1.6, -2.1], [1.0, -1.4]], '#3a424a', { dissolve: 0, dissolveA: 0.4 });
      /* helmet: closed slit */
      mass(ctx, [[-0.7, -4.4], [0.4, -5.3], [1.5, -4.9], [1.6, -4.0], [0.8, -3.7], [-0.3, -3.9]], '#59636e', { dissolve: 0, dissolveA: 0.4 });
      ctx.strokeStyle = '#dfe8f0'; ctx.lineWidth = 0.14;
      ctx.beginPath(); ctx.moveTo(-0.15, -4.5); ctx.lineTo(1.2, -4.35); ctx.stroke();
      /* ash-crimson tattered cloak */
      var cw = Math.sin(t * 8) * 0.6;
      mass(ctx, [[0.0, -4.6], [0.8, -4.3], [0.4 - 1.8 + cw, -2.4], [-3.0 + cw, -0.4], [-4.2 + cw, 1.2], [-2.6, -1.2], [-0.6, -3.0]], '#5c1414', { dissolveA: 0.5 });
      ctx.strokeStyle = '#a03030'; ctx.lineWidth = 0.2; ctx.globalAlpha = 0.8;
      ctx.beginPath(); ctx.moveTo(0.7, -4.3); ctx.quadraticCurveTo(-1.6, -2.8, -3.9 + cw, 0.9); ctx.stroke();
      ctx.globalAlpha = 1;
      /* lance */
      limb(ctx, 1.4, -2.6, 3.4, -3.6, 6.2, -4.6, 0.22, C.steelShade);
      glow(ctx, 1.2, -2.4, 1.2, 'rgba(220,228,236,0.35)');
      ctx.restore();
    });
  }

  function sunBoss(ctx, e, t) {
    var x = e.x, y = e.y;
    var breathe = 1 + Math.sin(t * 0.8) * 0.05;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(breathe * 1.25, breathe * 1.25);
    /* the storm darkens around the sun so its light reads */
    var sg0 = ctx.createRadialGradient(0, 0, 6, 0, 0, 26);
    sg0.addColorStop(0, 'rgba(3,5,8,0.55)');
    sg0.addColorStop(1, 'rgba(3,5,8,0)');
    ctx.fillStyle = sg0;
    ctx.beginPath(); ctx.arc(0, 0, 26, 0, Math.PI * 2); ctx.fill();
    /* corona glow (additive, huge, bright) */
    glow(ctx, 0, 0, 20, 'rgba(255,190,90,0.6)');
    glow(ctx, 0, 0, 11.5, 'rgba(255,224,150,0.7)');
    glow(ctx, 0, 0, 6.5, 'rgba(255,240,200,0.8)');
    /* ray crown - long bright rays, breathing */
    ctx.strokeStyle = 'rgba(255,214,130,0.9)';
    ctx.lineCap = 'round';
    for (var i = 0; i < 18; i++) {
      var a = t * 0.25 + i * Math.PI / 9;
      var l1 = 5.4 + Math.sin(t * 1.7 + i * 1.3) * 1.6;
      ctx.lineWidth = 0.34;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 4.8, Math.sin(a) * 3.1);
      ctx.lineTo(Math.cos(a) * l1, Math.sin(a) * (l1 * 0.64));
      ctx.stroke();
    }
    /* the disc: bright amber with a white-hot heart */
    mass(ctx, [[-6.5, -1.6], [-4.5, -3.4], [0, -4.1], [4.5, -3.3], [6.5, -1.4],
               [5.8, 1.6], [2.4, 3.4], [-2.4, 3.5], [-5.8, 1.7]], '#f2b25a', { dissolveA: 0.4 });
    mass(ctx, [[-4.6, -1.2], [-2.6, -2.8], [1.4, -2.9], [4.2, -1.6], [3.6, 1.6], [0, 2.6], [-3.4, 1.6]], '#ffd894', { dissolve: 0, dissolveA: 0.4 });
    mass(ctx, [[-2.4, -0.8], [0.4, -1.9], [2.6, -0.4], [1.6, 1.5], [-0.8, 1.7]], '#fff6dd', { dissolve: 0 });
    /* closed weeping eyes: dark slits ON the bright disc */
    ctx.strokeStyle = '#4a2306'; ctx.lineWidth = 0.42; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-3.2, -0.6); ctx.quadraticCurveTo(-2.2, 0, -1.2, -0.6);
    ctx.moveTo(1.2, -0.6); ctx.quadraticCurveTo(2.2, 0, 3.2, -0.6);
    ctx.stroke();
    /* tear streams falling from the eyes */
    for (var teye = -1; teye <= 1; teye += 2) {
      var tex = teye * 2.2;
      for (var s = 0; s < 4; s++) {
        var ty = (t * 3 + s * 1.4) % 3.4;
        ctx.fillStyle = 'rgba(180,240,232,0.9)';
        ctx.beginPath();
        ctx.ellipse(tex + Math.sin(ty + s) * 0.22, 0.2 + ty * 1.7, 0.16, 0.34, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  /* ================================================================== *
   * PROPS (anchor: x,y = top-left cell, sizes from ART_SIZES)
   * ================================================================== */
  var ART_SIZES = {
    prop_lantern_lit: { w: 6, h: 10 },
    prop_lantern_dead: { w: 6, h: 10 },
    prop_fence: { w: 7, h: 6 },
    prop_tree: { w: 14, h: 17 },
    prop_sprout: { w: 5, h: 6 },
    prop_stone: { w: 8, h: 6 },
    prop_ruin: { w: 12, h: 13 },
    prop_door: { w: 8, h: 11 },
    prop_house: { w: 26, h: 15 },
    prop_loom: { w: 11, h: 8 },
    prop_banner: { w: 7, h: 13 },
    prop_gate: { w: 28, h: 21 }
  };

  function lanternPost(ctx, p, t, lit) {
    var x = p.x + 3, yBase = p.y + 10;
    shadow(ctx, x, yBase - 0.4, 2.0, 0.6, 0.5);
    limb(ctx, x, yBase, x + 0.2, yBase - 4, x, yBase - 7.4, 0.4, '#3e464e');
    limb(ctx, x - 1.2, yBase - 0.5, x + 1.2, yBase - 0.7, x + 1.2, yBase - 1.0, 0.3, '#333a42');
    /* cage */
    mass(ctx, [[x - 1.1, yBase - 9.6], [x + 1.1, yBase - 9.6], [x + 0.9, yBase - 7.2], [x - 0.9, yBase - 7.2]], '#2c333c', { dissolve: 0, dissolveA: 0.4 });
    if (lit) {
      glow(ctx, x, yBase - 8.4, 5.2, 'rgba(255,190,90,0.6)');
      mass(ctx, [[x - 0.45, yBase - 9.2], [x + 0.45, yBase - 9.2], [x + 0.3, yBase - 7.6], [x - 0.3, yBase - 7.6]], '#ffdf9a', { dissolve: 0 });
      var fl = 0.16 + Math.abs(Math.sin(t * 6)) * 0.1;
      ctx.fillStyle = '#fff6d8';
      ctx.beginPath(); ctx.ellipse(x, yBase - 8.4, fl + 0.1, fl + 0.18, 0, 0, Math.PI * 2); ctx.fill();
    } else {
      mass(ctx, [[x - 0.4, yBase - 9.0], [x + 0.4, yBase - 9.0], [x + 0.25, yBase - 7.7], [x - 0.25, yBase - 7.7]], '#1a1f26', { dissolve: 0 });
    }
  }

  function pineTree(ctx, p, t, seed) {
    var x = p.x + 7, yBase = p.y + 17;
    shadow(ctx, x, yBase - 0.4, 4.6, 1.2, 0.55);
    /* trunk void */
    mass(ctx, [[x - 1.0, yBase], [x - 0.6, yBase - 6], [x + 0.6, yBase - 6], [x + 1.0, yBase]], '#0e141a', { dissolve: 0, dissolveA: 0.4 });
    /* layered canopy - three tier blobs with rim */
    var sway = Math.sin(t * 0.7 + seed * 6) * 0.4;
    var tiers = [
      { y: yBase - 6.5, w: 6.6, h: 5.2 },
      { y: yBase - 9.5, w: 5.2, h: 4.6 },
      { y: yBase - 12.2, w: 3.6, h: 4.2 }
    ];
    for (var i = 0; i < tiers.length; i++) {
      var tr = tiers[i];
      var swy = sway * (i + 1) * 0.35;
      mass(ctx, [
        [x - tr.w + swy, tr.y], [x - tr.w * 0.45 + swy, tr.y - tr.h * 0.55],
        [x + swy, tr.y - tr.h], [x + tr.w * 0.5 + swy, tr.y - tr.h * 0.5],
        [x + tr.w + swy, tr.y], [x + tr.w * 0.3 + swy, tr.y + tr.h * 0.28], [x - tr.w * 0.4 + swy, tr.y + tr.h * 0.3]
      ], i === 0 ? '#1a3028' : (i === 1 ? '#1e382e' : '#244236'), { dissolveA: 0.5 });
      /* lit needle tips on the left-rim (moon side) */
      ctx.strokeStyle = '#3f6a52'; ctx.lineWidth = 0.2; ctx.globalAlpha = 0.8;
      ctx.beginPath();
      ctx.moveTo(x - tr.w * 0.85 + swy, tr.y + tr.h * 0.1);
      ctx.quadraticCurveTo(x - tr.w * 0.4 + swy, tr.y - tr.h * 0.5, x + swy, tr.y - tr.h);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }

  function deadTree(ctx, p, t, seed) {
    var x = p.x + 5, yBase = p.y + 12;
    shadow(ctx, x, yBase - 0.3, 3.0, 0.9, 0.5);
    ctx.strokeStyle = '#2c2434'; ctx.lineCap = 'round';
    limb(ctx, x, yBase, x + Math.sin(seed * 9) * 0.6, yBase - 5, x - 0.4, yBase - 8.5, 0.7, '#2c2434');
    var br = [
      [0, -3.4, -2.8, -5.6], [0.3, -5.2, 2.6, -7.0], [-0.2, -6.4, -1.6, -9.6], [0.1, -7.6, 1.8, -9.8]
    ];
    for (var i = 0; i < br.length; i++) {
      limb(ctx, x + br[i][0], yBase + br[i][1], x + br[i][0] * 0.4 + (br[i][2] - br[i][0]) * 0.5, yBase + (br[i][1] + br[i][3]) / 2, x + br[i][2], yBase + br[i][3], 0.34, '#332a3e');
    }
  }

  function sprout(ctx, p, t, seed) {
    var x = p.x + 2.5, yBase = p.y + 6;
    var gr = Math.sin(t * 1.4 + seed * 8) * 0.3;
    limb(ctx, x, yBase, x + gr, yBase - 2.4, x + gr * 1.5, yBase - 4.2, 0.3, '#3a2a52');
    mass(ctx, [[x - 1.4 + gr, yBase - 4.0], [x + gr, yBase - 5.2], [x + 1.2 + gr, yBase - 3.6], [x + gr * 0.5, yBase - 2.8]], '#5c3a94', { dissolveA: 0.4 });
    glow(ctx, x, yBase - 4.4, 1.4, 'rgba(140,90,210,0.35)');
  }

  function stone(ctx, p) {
    var x = p.x + 4, yBase = p.y + 6;
    shadow(ctx, x, yBase - 0.3, 3.2, 0.9, 0.5);
    mass(ctx, [
      [x - 3.4, yBase], [x - 3.8, yBase - 2.4], [x - 2.2, yBase - 4.2], [x + 0.6, yBase - 4.6],
      [x + 3.0, yBase - 3.4], [x + 3.6, yBase - 1.2], [x + 3.0, yBase]
    ], C.stoneBody, { dissolveA: 0.45 });
    mass(ctx, [[x - 2.4, yBase - 0.8], [x - 2.6, yBase - 2.6], [x - 0.6, yBase - 3.8], [x + 1.6, yBase - 3.0], [x + 2.2, yBase - 1.0], [x + 0.4, yBase - 0.4]], C.stoneDark, { dissolve: 0, dissolveA: 0.5 });
    ctx.strokeStyle = C.mossLit; ctx.lineWidth = 0.16; ctx.globalAlpha = 0.6;
    ctx.beginPath(); ctx.moveTo(x - 1.4, yBase - 1.2); ctx.lineTo(x - 0.2, yBase - 2.8); ctx.stroke();
    ctx.globalAlpha = 1;
  }

  function ruinArch(ctx, p) {
    var x = p.x + 6, yBase = p.y + 13;
    shadow(ctx, x, yBase - 0.4, 5.6, 1.4, 0.55);
    /* two pillars + broken arch */
    mass(ctx, [[x - 5.4, yBase], [x - 5.0, yBase - 9], [x - 3.4, yBase - 9], [x - 3.8, yBase]], C.ruinBody, { dissolveA: 0.45 });
    mass(ctx, [[x + 3.8, yBase], [x + 4.2, yBase - 7.4], [x + 5.8, yBase - 7.4], [x + 5.4, yBase]], C.ruinBody, { dissolveA: 0.45 });
    mass(ctx, [[x - 5.4, yBase - 9.4], [x - 2.0, yBase - 11.6], [x + 2.6, yBase - 11.0], [x + 5.8, yBase - 7.8], [x + 4.6, yBase - 8.2], [x + 1.6, yBase - 9.8], [x - 3.6, yBase - 9.8], [x - 5.0, yBase - 8.8]], C.ruinDark, { dissolveA: 0.5 });
    /* inner shading + rim */
    mass(ctx, [[x - 5.0, yBase - 1.0], [x - 4.7, yBase - 8.4], [x - 3.9, yBase - 8.4], [x - 4.2, yBase - 1.0]], C.ruinDark, { dissolve: 0, dissolveA: 0.5 });
    ctx.strokeStyle = C.ruinLit; ctx.lineWidth = 0.2; ctx.globalAlpha = 0.7;
    ctx.beginPath(); ctx.moveTo(x - 5.0, yBase - 8.6); ctx.quadraticCurveTo(x - 1.8, yBase - 11.2, x + 2.2, yBase - 10.6); ctx.stroke();
    ctx.globalAlpha = 1;
  }

  function emberDoor(ctx, p, t) {
    var x = p.x + 4, yBase = p.y + 11;
    shadow(ctx, x, yBase - 0.3, 3.6, 1.1, 0.55);
    /* dark pool so the door reads as an object in the orchard */
    var dp = ctx.createRadialGradient(x, yBase - 5, 1, x, yBase - 5, 9);
    dp.addColorStop(0, 'rgba(3,6,10,0.5)');
    dp.addColorStop(1, 'rgba(3,6,10,0)');
    ctx.fillStyle = dp;
    ctx.beginPath(); ctx.ellipse(x, yBase - 5, 9, 7, 0, 0, Math.PI * 2); ctx.fill();
    /* frame: two jambs + lintel - reads as a DOOR */
    mass(ctx, [[x - 3.4, yBase], [x - 3.6, yBase - 9.2], [x, yBase - 11.4], [x + 3.6, yBase - 9.2], [x + 3.4, yBase], [x + 1.8, yBase], [x + 1.7, yBase - 8.2], [x, yBase - 10.0], [x - 1.7, yBase - 8.2], [x - 1.8, yBase]], '#4a3424', { dissolveA: 0.4 });
    /* the warm light leaking through: bold interior + halo */
    var pulse = 0.85 + Math.sin(t * 2.1 + p.x) * 0.15;
    glow(ctx, x, yBase - 5, 7.5 * pulse, 'rgba(255,150,55,0.6)');
    mass(ctx, [[x - 1.6, yBase - 0.5], [x - 1.7, yBase - 8.1], [x, yBase - 9.8], [x + 1.7, yBase - 8.1], [x + 1.6, yBase - 0.5]], '#f0a048', { dissolve: 0, dissolveA: 0.3 });
    mass(ctx, [[x - 0.9, yBase - 1.3], [x - 1.0, yBase - 7.5], [x, yBase - 9.0], [x + 1.0, yBase - 7.5], [x + 0.9, yBase - 1.3]], '#ffe4b0', { dissolve: 0 });
  }

  function house(ctx, p, t) {
    var x = p.x + 13, yBase = p.y + 15;
    var w = 11, hh = 6.2;
    /* dark ground pool so the house reads as a structure */
    var hp2 = ctx.createRadialGradient(x, yBase - hh / 2, 2, x, yBase - hh / 2, 16);
    hp2.addColorStop(0, 'rgba(4,7,10,0.55)');
    hp2.addColorStop(1, 'rgba(4,7,10,0)');
    ctx.fillStyle = hp2;
    ctx.beginPath();
    ctx.ellipse(x, yBase - hh / 2, 16, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    shadow(ctx, x, yBase - 0.4, w, 1.6, 0.55);
    /* walls */
    mass(ctx, [[x - w, yBase], [x - w, yBase - hh], [x + w, yBase - hh], [x + w, yBase]], '#584c40', { dissolveA: 0.35 });
    mass(ctx, [[x - w + 1.2, yBase - 0.8], [x - w + 1.4, yBase - hh + 1.2], [x - 2.5, yBase - hh + 1.4], [x - 3.0, yBase - 0.8]], '#322a20', { dissolve: 0, dissolveA: 0.5 });
    /* roof */
    mass(ctx, [[x - w - 1.8, yBase - hh], [x, yBase - hh - 5.4], [x + w + 1.8, yBase - hh], [x + w - 0.6, yBase - hh + 0.5], [x - w + 0.6, yBase - hh + 0.5]], '#332b22', { dissolveA: 0.4 });
    ctx.strokeStyle = '#6a5e50'; ctx.lineWidth = 0.22; ctx.globalAlpha = 0.85;
    ctx.beginPath(); ctx.moveTo(x - w - 1.2, yBase - hh + 0.2); ctx.quadraticCurveTo(x, yBase - hh - 4.8, x + w + 1.2, yBase - hh + 0.2); ctx.stroke();
    ctx.globalAlpha = 1;
    /* glowing arch windows - the signature of Lanternreach, bold + haloed */
    var windows = [[-6.4], [1.4], [6.2]];
    for (var i = 0; i < windows.length; i++) {
      var wx = x + windows[i][0];
      glow(ctx, wx, yBase - 3.2, 4.4, 'rgba(255,190,100,0.6)');
      mass(ctx, [[wx - 1.0, yBase - 1.6], [wx - 1.1, yBase - 3.8], [wx, yBase - 4.8], [wx + 1.1, yBase - 3.8], [wx + 1.0, yBase - 1.6]], '#ffd488', { dissolve: 0, dissolveA: 0.3 });
    }
    /* door */
    mass(ctx, [[x - 0.9, yBase], [x - 1.0, yBase - 2.9], [x + 1.0, yBase - 2.9], [x + 0.9, yBase]], '#191410', { dissolve: 0 });
    /* rain streaks off the roof */
    ctx.strokeStyle = 'rgba(150,190,200,0.45)'; ctx.lineWidth = 0.14;
    for (var r = 0; r < 3; r++) {
      var rx = x - w + 2 + r * (w - 1);
      var drip = (t * 4 + r) % 2;
      ctx.beginPath(); ctx.moveTo(rx, yBase - hh + 0.8); ctx.lineTo(rx, yBase - hh + 1.5 + drip); ctx.stroke();
    }
  }

  function loom(ctx, p) {
    var x = p.x + 5.5, yBase = p.y + 8;
    shadow(ctx, x, yBase - 0.3, 4.2, 1.1, 0.5);
    limb(ctx, x - 3.4, yBase, x - 3.2, yBase - 6.4, x - 3.4, yBase - 6.8, 0.34, C.woodDark);
    limb(ctx, x + 3.4, yBase, x + 3.2, yBase - 6.4, x + 3.4, yBase - 6.8, 0.34, C.woodDark);
    limb(ctx, x - 3.5, yBase - 6.6, x, yBase - 7.6, x + 3.5, yBase - 6.6, 0.3, C.wood);
    /* woven threads */
    ctx.strokeStyle = '#8a3434'; ctx.lineWidth = 0.16; ctx.globalAlpha = 0.8;
    for (var i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.moveTo(x - 2.8, yBase - 5.6 + i * 1.1);
      ctx.lineTo(x + 2.8, yBase - 5.4 + i * 1.1);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  function banner(ctx, p, t) {
    var x = p.x + 3.5, yBase = p.y + 13;
    limb(ctx, x, yBase, x + 0.3, yBase - 12.4, x, yBase - 12.8, 0.3, '#3a3430');
    var sway = Math.sin(t * 1.8 + p.x * 0.3) * 0.7;
    mass(ctx, [
      [x + 0.2, yBase - 12.4], [x + 3.2, yBase - 11.8], [x + 3.0 + sway * 0.4, yBase - 7.6],
      [x + 1.6 + sway, yBase - 5.2], [x + 0.2 + sway * 0.6, yBase - 6.8]
    ], C.banner, { dissolveA: 0.5 });
    ctx.strokeStyle = C.bannerLit; ctx.lineWidth = 0.2; ctx.globalAlpha = 0.85;
    ctx.beginPath(); ctx.moveTo(x + 3.1, yBase - 11.8); ctx.quadraticCurveTo(x + 3.2 + sway, yBase - 8.6, x + 1.7 + sway, yBase - 5.4); ctx.stroke();
    ctx.globalAlpha = 1;
  }

  function weepingGate(ctx, p, t) {
    var x = p.x + 14, yBase = p.y + 21;
    shadow(ctx, x, yBase - 0.5, 12, 2.4, 0.6);
    /* colossal arch */
    mass(ctx, [[x - 12, yBase], [x - 12.4, yBase - 13], [x - 8, yBase - 19.5], [x - 1, yBase - 21.4], [x + 7.5, yBase - 19.0], [x + 12.4, yBase - 12.4], [x + 12, yBase], [x + 8.6, yBase], [x + 8.8, yBase - 12.6], [x + 4.6, yBase - 17.6], [x - 1, yBase - 19.0], [x - 6.6, yBase - 17.8], [x - 8.8, yBase - 12.6], [x - 8.6, yBase]], '#46525c', { dissolveA: 0.5 });
    mass(ctx, [[x - 11.4, yBase - 1.4], [x - 11.6, yBase - 12.4], [x - 8.4, yBase - 17.4], [x - 5.6, yBase - 18.6], [x - 7.6, yBase - 13.0], [x - 8.0, yBase - 1.4]], C.ruinDark, { dissolve: 0, dissolveA: 0.55 });
    /* inner void glow - the gate weeps pale light */
    glow(ctx, x, yBase - 8, 10, 'rgba(110,220,205,0.30)');
    /* falling light through the arch */
    ctx.strokeStyle = 'rgba(150,235,220,0.5)'; ctx.lineWidth = 0.18;
    for (var i = 0; i < 6; i++) {
      var fx2 = x - 6 + i * 2.4;
      var fl = (t * 5 + i * 1.7) % 8;
      ctx.globalAlpha = 0.7 - fl / 10;
      ctx.beginPath(); ctx.moveTo(fx2, yBase - 18 + fl * 0.4); ctx.lineTo(fx2, yBase - 16 + fl); ctx.stroke();
    }
    ctx.globalAlpha = 1;
    /* rim */
    ctx.strokeStyle = C.ruinLit; ctx.lineWidth = 0.24; ctx.globalAlpha = 0.75;
    ctx.beginPath(); ctx.moveTo(x - 12.2, yBase - 12.8); ctx.quadraticCurveTo(x - 1, yBase - 21.6, x + 12.2, yBase - 12.6); ctx.stroke();
    ctx.globalAlpha = 1;
  }

  /* Prop dispatch */
  function prop(ctx, p, t) {
    var seed = RR.hash2(p.x, p.y, 17);
    switch (p.name) {
      case 'prop_lantern_lit': lanternPost(ctx, p, t, true); break;
      case 'prop_lantern_dead': lanternPost(ctx, p, t, false); break;
      case 'prop_tree': pineTree(ctx, p, t, seed); break;
      case 'prop_sprout': sprout(ctx, p, t, seed); break;
      case 'prop_stone': stone(ctx, p); break;
      case 'prop_ruin': ruinArch(ctx, p); break;
      case 'prop_door': emberDoor(ctx, p, t); break;
      case 'prop_house': house(ctx, p, t); break;
      case 'prop_loom': loom(ctx, p); break;
      case 'prop_banner': banner(ctx, p, t); break;
      case 'prop_gate': weepingGate(ctx, p, t); break;
      case 'prop_fence': fence(ctx, p, t, seed); break;
    }
  }

  function fence(ctx, p, t, seed) {
    var x = p.x + 3, yBase = p.y + 6;
    limb(ctx, x - 2.6, yBase, x - 2.4, yBase - 5.2, x - 2.6, yBase - 5.6, 0.34, C.woodDark);
    limb(ctx, x + 2.6, yBase, x + 2.4, yBase - 5.2, x + 2.6, yBase - 5.6, 0.34, C.woodDark);
    ctx.strokeStyle = C.wood; ctx.lineWidth = 0.22; ctx.globalAlpha = 0.9;
    ctx.beginPath(); ctx.moveTo(x - 3.4, yBase - 3.6); ctx.lineTo(x + 3.4, yBase - 3.4); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x - 3.4, yBase - 1.6); ctx.lineTo(x + 3.4, yBase - 1.5); ctx.stroke();
    ctx.globalAlpha = 1;
  }

  /* ================================================================== *
   * NPCS (anchor centre, world coords)
   * ================================================================== */
  function npcFigure(ctx, x, y, dir, t, kind) {
    face(ctx, x, dir, function () {
      ctx.save();
      ctx.translate(x, y);
      switch (kind) {
        case 'orven': /* fallen rider, lying in the road */
          shadow(ctx, 0, 1.6, 5.4, 1.2, 0.55);
          mass(ctx, [[-5.4, 0.4], [-4.0, -1.0], [-0.5, -1.4], [3.2, -0.6], [5.2, 0.2], [4.6, 1.4], [-3.0, 1.5]], '#4c565c', { dissolveA: 0.5 });
          mass(ctx, [[-5.0, -0.2], [-2.0, -1.1], [1.4, -0.4], [2.0, 0.6], [-1.0, 1.0], [-4.2, 0.8]], '#2e363c', { dissolve: 0, dissolveA: 0.5 });
          /* grey cloak puddled */
          mass(ctx, [[-2.5, 0.9], [-1.0, -0.4], [2.8, 0.0], [4.0, 1.2], [1.6, 1.7], [-1.2, 1.5]], '#6e7a80', { dissolveA: 0.45 });
          /* open hand */
          ctx.fillStyle = '#b8c0c6';
          ctx.beginPath(); ctx.ellipse(5.0, 0.4, 0.5, 0.3, 0.3, 0, Math.PI * 2); ctx.fill();
          break;
        case 'marek': /* lamplighter with pole */
          shadow(ctx, 0, 4.2, 2.6, 0.8, 0.5);
          mass(ctx, [[-1.6, 4.0], [-1.8, 1.0], [-1.0, -1.4], [0.6, -1.8], [1.6, -0.8], [1.8, 1.2], [1.2, 4.0], [-0.4, 4.3]], '#5c5244', { dissolveA: 0.45 });
          mass(ctx, [[-0.9, -1.5], [0.0, -2.6], [0.9, -2.1], [1.0, -1.2], [0.2, -0.8], [-0.6, -1.0]], '#726454', { dissolve: 0, dissolveA: 0.4 });
          ctx.fillStyle = '#d8c8a8';
          ctx.beginPath(); ctx.ellipse(0.2, -1.9, 0.24, 0.3, 0, 0, Math.PI * 2); ctx.fill();
          limb(ctx, 0.9, -1.0, 2.0, -0.4, 2.6, 0.4, 0.34, '#5c5244');
          limb(ctx, 2.2, -2.4, 2.9, -4.4, 3.1, -6.4, 0.22, C.woodDark);
          glow(ctx, 3.1, -6.9, 2.6, 'rgba(255,190,90,0.55)');
          ctx.fillStyle = '#ffdf9a';
          ctx.beginPath(); ctx.arc(3.1, -6.9, 0.42, 0, Math.PI * 2); ctx.fill();
          break;
        case 'seli': /* old weaver, hunched */
          shadow(ctx, 0, 4.0, 2.6, 0.8, 0.5);
          mass(ctx, [[-1.8, 4.0], [-2.2, 1.2], [-1.6, -1.2], [-0.2, -2.4], [1.2, -1.4], [1.8, 0.8], [1.4, 4.0], [-0.2, 4.3]], '#6a5a74', { dissolveA: 0.45 });
          mass(ctx, [[-1.2, -1.4], [-0.4, -2.9], [0.8, -2.5], [1.1, -1.6], [0.2, -1.2]], '#84748f', { dissolve: 0, dissolveA: 0.4 });
          ctx.fillStyle = '#d8c8b0';
          ctx.beginPath(); ctx.ellipse(0.1, -2.1, 0.26, 0.3, 0, 0, Math.PI * 2); ctx.fill();
          /* wool threads from her hand */
          ctx.strokeStyle = '#a86a9a'; ctx.lineWidth = 0.14; ctx.globalAlpha = 0.8;
          for (var s2 = 0; s2 < 3; s2++) {
            ctx.beginPath();
            ctx.moveTo(1.2, 0.4 + s2 * 0.3);
            ctx.quadraticCurveTo(2.2, 1.2 + Math.sin(t * 2 + s2) * 0.3, 3.0, 0.8 + s2 * 0.5);
            ctx.stroke();
          }
          ctx.globalAlpha = 1;
          break;
        case 'pip': /* small kid */
          shadow(ctx, 0, 3.2, 1.8, 0.6, 0.45);
          mass(ctx, [[-1.2, 3.0], [-1.3, 0.8], [-0.7, -1.0], [0.5, -1.2], [1.2, 0.0], [1.3, 2.0], [0.8, 3.1], [-0.3, 3.3]], '#7a6e56', { dissolveA: 0.45 });
          mass(ctx, [[-0.7, -1.1], [0.0, -2.0], [0.8, -1.6], [0.8, -0.9], [0.1, -0.6]], '#9a8c72', { dissolve: 0, dissolveA: 0.4 });
          ctx.fillStyle = '#e8d8b8';
          ctx.beginPath(); ctx.ellipse(0.1, -1.5, 0.3, 0.32, 0, 0, Math.PI * 2); ctx.fill();
          /* bright eyes */
          ctx.fillStyle = '#fdfdf2';
          ctx.beginPath(); ctx.arc(0.0, -1.55, 0.08, 0, Math.PI * 2); ctx.arc(0.25, -1.55, 0.08, 0, Math.PI * 2); ctx.fill();
          break;
      }
      ctx.restore();
    });
  }

  /* ================================================================== *
   * DIALOGUE PORTRAITS - vector faces rendered to a canvas, later
   * converted to dense glyph cells (see dialogue.js).
   * Canvas: cols x rows cells at 4px/cell.
   * ================================================================== */
  var PORTRAIT_CACHE = {};
  function portraitCanvas(who) {
    if (PORTRAIT_CACHE[who]) return PORTRAIT_CACHE[who];
    var cols = 24, rows = 10, px = 4;
    var c = document.createElement('canvas');
    c.width = cols * px; c.height = rows * px;
    var g = c.getContext('2d');
    g.scale(px, px);
    var cx = cols / 2;

    function hood(headColor, faceColor, shadeColor) {
      mass(g, [[cx - 8, 10], [cx - 7.4, 3.4], [cx - 3.6, 0.4], [cx + 1.2, 0.1], [cx + 5.6, 2.2], [cx + 7.6, 6.4], [cx + 7.4, 10]], headColor, { dissolveA: 0.4 });
      mass(g, [[cx - 4.6, 10], [cx - 4.2, 4.6], [cx - 1.6, 2.4], [cx + 2.6, 2.6], [cx + 4.4, 6.2], [cx + 4.2, 10]], shadeColor, { dissolve: 0 });
      mass(g, [[cx - 2.4, 4.4], [cx - 1.8, 2.9], [cx + 1.4, 2.8], [cx + 3.0, 4.2], [cx + 2.6, 8.2], [cx - 1.8, 8.6]], faceColor, { dissolve: 0, dissolveA: 0.35 });
    }
    function eyes(color, y) {
      g.fillStyle = color;
      g.beginPath(); g.ellipse(cx - 1.1, y, 0.5, 0.3, 0, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.ellipse(cx + 1.1, y, 0.5, 0.3, 0, 0, Math.PI * 2); g.fill();
    }

    switch (who) {
      case 'veyra':
        hood(C.hood, C.face, '#2c0808');
        eyes('#1c1512', 5.0);
        /* lantern light from below on the face */
        glow(g, cx + 0.4, 8.4, 5.4, 'rgba(255,180,90,0.5)');
        g.fillStyle = 'rgba(255,200,120,0.35)';
        g.beginPath(); g.ellipse(cx + 0.4, 7.6, 3.0, 1.4, 0, 0, Math.PI * 2); g.fill();
        /* crimson rim on hood */
        g.strokeStyle = C.cloakLit; g.lineWidth = 0.3; g.globalAlpha = 0.85;
        g.beginPath(); g.moveTo(cx - 6.4, 8.6); g.quadraticCurveTo(cx - 7.6, 3.4, cx - 3.6, 0.6); g.stroke();
        g.globalAlpha = 1;
        break;
      case 'orven':
        hood('#5c666c', '#c8bba2', '#262e34');
        /* closed eyes */
        g.strokeStyle = '#3c3226'; g.lineWidth = 0.26;
        g.beginPath(); g.moveTo(cx - 1.8, 5.0); g.quadraticCurveTo(cx - 1.1, 5.4, cx - 0.4, 5.0); g.stroke();
        g.beginPath(); g.moveTo(cx + 0.4, 5.0); g.quadraticCurveTo(cx + 1.1, 5.4, cx + 1.8, 5.0); g.stroke();
        /* grey beard */
        mass(g, [[cx - 1.9, 6.0], [cx + 2.0, 6.0], [cx + 1.6, 9.0], [cx - 1.4, 8.8]], '#b8bcc0', { dissolveA: 0.35 });
        break;
      case 'marek':
        hood('#5a4c34', '#d8b888', '#2a2418');
        eyes('#241c10', 5.0);
        glow(g, cx + 4.6, 3.4, 3.4, 'rgba(255,190,90,0.55)');
        g.fillStyle = '#ffdf9a';
        g.beginPath(); g.arc(cx + 4.6, 3.4, 0.7, 0, Math.PI * 2); g.fill();
        break;
      case 'seli':
        hood('#6a5a74', '#d8c0a8', '#322a3e');
        /* cataract eyes */
        g.fillStyle = '#e8e4da';
        g.beginPath(); g.ellipse(cx - 1.1, 5.0, 0.5, 0.34, 0, 0, Math.PI * 2); g.fill();
        g.beginPath(); g.ellipse(cx + 1.1, 5.0, 0.5, 0.34, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#5a4a3a';
        g.beginPath(); g.arc(cx - 1.1, 5.0, 0.14, 0, Math.PI * 2); g.arc(cx + 1.1, 5.0, 0.14, 0, Math.PI * 2); g.fill();
        break;
      case 'pip':
        hood('#8a7c5c', '#ecdcbe', '#4a4230');
        g.fillStyle = '#fdfdf2';
        g.beginPath(); g.ellipse(cx - 1.0, 5.0, 0.5, 0.5, 0, 0, Math.PI * 2); g.fill();
        g.beginPath(); g.ellipse(cx + 1.2, 5.0, 0.5, 0.5, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#1c1810';
        g.beginPath(); g.arc(cx - 1.0, 5.0, 0.18, 0, Math.PI * 2); g.arc(cx + 1.2, 5.0, 0.18, 0, Math.PI * 2); g.fill();
        break;
      case 'gardener':
        hood('#4a3a24', '#0c0a06', '#241c10');
        /* hidden face + one dim ember eye */
        g.fillStyle = 'rgba(255,220,150,0.9)';
        g.beginPath(); g.ellipse(cx + 0.9, 5.2, 0.3, 0.2, 0, 0, Math.PI * 2); g.fill();
        /* the halo above */
        glow(g, cx, 0.6, 4.4, 'rgba(255,220,140,0.6)');
        g.strokeStyle = '#ffe9a8'; g.lineWidth = 0.34;
        g.beginPath(); g.ellipse(cx, 0.8, 3.4, 0.9, 0, 0, Math.PI * 2); g.stroke();
        break;
      case 'cavalier':
      case 'hollowdennet':
        var pale = who === 'cavalier';
        mass(g, [[cx - 8, 10], [cx - 7.2, 3.2], [cx - 3.0, 0.2], [cx + 1.6, 0.0], [cx + 5.8, 2.4], [cx + 7.6, 6.6], [cx + 7.2, 10]], pale ? '#59636e' : '#3a424a', { dissolveA: 0.4 });
        mass(g, [[cx - 4.4, 10], [cx - 4.0, 4.4], [cx - 1.2, 2.2], [cx + 2.8, 2.4], [cx + 4.6, 6.0], [cx + 4.2, 10]], pale ? '#39424c' : '#232a30', { dissolve: 0 });
        /* visor slit with pale light */
        g.fillStyle = pale ? '#cfe0ea' : '#6a7a80';
        g.fillRect(cx - 2.6, 4.6, 5.2, 0.5);
        /* crest */
        mass(g, [[cx - 1.2, 0.2], [cx + 0.4, -1.4], [cx + 1.4, 0.4]], pale ? '#8a949e' : '#4c545c', { dissolve: 0 });
        if (!pale) glow(g, cx, 5.0, 3.0, 'rgba(120,230,214,0.30)');
        break;
      case 'sun':
        glow(g, cx, 5, 11, 'rgba(255,180,80,0.6)');
        mass(g, [[cx - 7.4, 6.8], [cx - 4.6, 1.6], [cx + 0.2, 0.2], [cx + 5.2, 1.8], [cx + 7.4, 6.6], [cx + 3.4, 9.4], [cx - 3.2, 9.4]], '#e8a44c', { dissolveA: 0.5 });
        mass(g, [[cx - 4.4, 5.8], [cx - 2.2, 2.2], [cx + 2.4, 2.2], [cx + 4.6, 5.6], [cx + 2.0, 8.2], [cx - 2.0, 8.2]], '#ffd48e', { dissolve: 0, dissolveA: 0.4 });
        /* closed weeping eyes */
        g.strokeStyle = '#7a3c10'; g.lineWidth = 0.4; g.lineCap = 'round';
        g.beginPath(); g.moveTo(cx - 3.6, 4.6); g.quadraticCurveTo(cx - 2.4, 5.4, cx - 1.2, 4.6); g.stroke();
        g.beginPath(); g.moveTo(cx + 1.2, 4.6); g.quadraticCurveTo(cx + 2.4, 5.4, cx + 3.6, 4.6); g.stroke();
        /* tears */
        g.fillStyle = '#a0ebe1';
        g.beginPath(); g.ellipse(cx - 2.4, 7.4, 0.24, 0.6, 0, 0, Math.PI * 2); g.fill();
        g.beginPath(); g.ellipse(cx + 2.4, 7.6, 0.24, 0.6, 0, 0, Math.PI * 2); g.fill();
        /* rays */
        g.strokeStyle = 'rgba(255,205,120,0.8)'; g.lineWidth = 0.3;
        for (var i = 0; i < 7; i++) {
          var a = -Math.PI * 0.5 + (i - 3) * 0.38;
          g.beginPath();
          g.moveTo(cx + Math.cos(a) * 7.6, 5 + Math.sin(a) * 6.2);
          g.lineTo(cx + Math.cos(a) * 10.2, 5 + Math.sin(a) * 8.6);
          g.stroke();
        }
        break;
      default:
        hood('#5c666c', '#c8bba2', '#262e34');
        eyes('#222', 5.0);
    }
    PORTRAIT_CACHE[who] = c;
    return c;
  }

  /* ------------------------------------------------------------------ *
   * Exports
   * ------------------------------------------------------------------ */
  RR.Art = {
    C: C,
    ART_SIZES: ART_SIZES,
    rider: rider,
    veyraFoot: veyraFoot,
    hollow: hollow,
    gribbet: gribbet,
    emberwraith: emberwraith,
    thornhusk: thornhusk,
    hollowRider: hollowRider,
    wisp: wisp,
    sentinel: sentinel,
    gardener: gardener,
    cavalier: cavalier,
    sunBoss: sunBoss,
    prop: prop,
    npc: npcFigure,
    glow: glow,
    shadow: shadow,
    portraitCanvas: portraitCanvas
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = RR;
})(typeof window !== 'undefined' ? window : globalThis);
