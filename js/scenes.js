/* ============================================================================
 * RAINREQUIEM - scenes.js
 * CHAPTER SCENE PAINTERS. Every frame the world is painted as a vector
 * landscape onto the scene canvas (world cell coordinates, camera transform
 * already applied by field.begin()):
 *
 *   sky gradient + cloud strata + stars + lightning bolts
 *   far parallax silhouettes (ridges, tree walls, village lights, ruins)
 *   rain curtain IN THE AIR (becomes dim glyph rain behind every entity)
 *   ground plane: gradient + noise + winding road + puddles + ripples
 *   chapter-specific mid features
 *   edge-of-world glyph walls
 *
 * The horizontal world axis is left-right; the vertical world axis reads as
 * DEPTH: the horizon sits at world y = HORIZON (12), the walkable band
 * stretches below it, so the frame always reads as a landscape with a sky
 * exactly like the reference footage.
 * ========================================================================== */
(function (root) {
  'use strict';
  var RR = root.RR = root.RR || {};
  var HORIZON = 12;

  /* ------------------------------------------------------------------ *
   * helpers
   * ------------------------------------------------------------------ */
  function hx(ctx, h, x, y) { return RR.hash2(x | 0, y | 0, h); }

  /* ------------------------------------------------------------------ *
   * SKY (screen space, parallax ~0)
   * ctx transform: camera transform is ACTIVE; we only need the rect that
   * covers the visible sky: from camTop-1 up to HORIZON.
   * ------------------------------------------------------------------ */
  function sky(ctx, camLeft, camTop, t, pal, storm) {
    var x0 = camLeft - 2, x1 = camLeft + RR.COLS + 2;
    var top = camTop - 2;
    var g = ctx.createLinearGradient(0, top, 0, HORIZON + 2);
    g.addColorStop(0, pal.bgTop || '#04080e');
    g.addColorStop(0.62, pal.bgMid || '#081016');
    g.addColorStop(1, pal.horizon || '#101c1e');
    ctx.fillStyle = g;
    ctx.fillRect(x0, top, x1 - x0, HORIZON + 4 - top);

    /* cloud strata: long soft bands drifting with the wind */
    for (var i = 0; i < 5; i++) {
      var cy = top + 1.5 + i * 2.1 + Math.sin(t * 0.11 + i * 2.4) * 0.7;
      var drift = (t * (1.1 + i * 0.5) + i * 37) % (RR.COLS + 30);
      var cw = 30 + (i * 17) % 42;
      var ccx = camLeft - 15 + drift;
      var gg = ctx.createLinearGradient(0, cy - 1.4, 0, cy + 1.4);
      var a1 = 0.05 + (i % 3) * 0.02;
      gg.addColorStop(0, 'rgba(0,0,0,0)');
      gg.addColorStop(0.5, 'rgba(120,160,168,' + a1 + ')');
      gg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = gg;
      ctx.fillRect(ccx - cw / 2, cy - 1.4, cw, 2.8);
      ctx.fillRect(ccx - cw / 2 + cw * 0.62, cy - 0.6, cw * 0.55, 1.2);
    }

    /* sparse sky specks: dim glyphs hanging in the dark (integrate just
     * above the render threshold so the sky keeps faint texture) */
    for (var s = 0; s < 46; s++) {
      var sx = camLeft + (s * 37.7) % (RR.COLS + 4) - 2;
      var sy = top + 1 + (RR.hash2(s, 5, 91) * (HORIZON - top - 2));
      var tw = 0.5 + 0.5 * Math.sin(t * (0.6 + (s % 5) * 0.21) + s * 2.1);
      ctx.fillStyle = 'rgba(122,166,158,' + (0.10 + tw * 0.10) + ')';
      ctx.fillRect(sx, sy, 0.34, 0.34);
    }

    /* a drowned moon behind the rain: dim, cloud-bitten, every chapter */
    var mnX = camLeft + RR.COLS * 0.79, mnY = top + 3.4;
    if (mnY < HORIZON - 1.5) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      var mng = ctx.createRadialGradient(mnX, mnY, 0, mnX, mnY, 7.5);
      mng.addColorStop(0, 'rgba(196,224,226,0.4)');
      mng.addColorStop(0.4, 'rgba(150,200,200,0.12)');
      mng.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = mng;
      ctx.beginPath(); ctx.arc(mnX, mnY, 7.5, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      ctx.fillStyle = 'rgba(206,228,224,0.9)';
      ctx.beginPath(); ctx.arc(mnX, mnY, 1.6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = pal.bgTop || '#04080e';
      ctx.beginPath(); ctx.ellipse(mnX - 0.6, mnY - 0.8, 1.35, 0.4, 0.2, 0, Math.PI * 2); ctx.fill();
    }

    /* lightning bolt while the flash is fresh */
    if (storm && ctx._flash > 0.28) {
      var seed = Math.floor(t * 9);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      var bx = camLeft + (RR.hash2(seed, 1, 55) * RR.COLS * 0.8 + RR.COLS * 0.1);
      var bolt = [[bx, top]];
      var yy = top;
      var xx = bx;
      while (yy < HORIZON - 0.5) {
        yy += 1.2 + RR.hash2(seed, yy | 0, 71) * 1.6;
        xx += (RR.hash2(seed, (yy + 7) | 0, 73) - 0.5) * 2.2;
        bolt.push([xx, yy]);
      }
      ctx.strokeStyle = 'rgba(226,240,244,0.9)';
      ctx.lineWidth = 0.3;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(bolt[0][0], bolt[0][1]);
      for (var bi = 1; bi < bolt.length; bi++) ctx.lineTo(bolt[bi][0], bolt[bi][1]);
      ctx.stroke();
      /* glow pass */
      ctx.strokeStyle = 'rgba(160,210,220,0.4)';
      ctx.lineWidth = 1.1;
      ctx.stroke();
      ctx.restore();
    }
  }

  /* ------------------------------------------------------------------ *
   * FAR PARALLAX LAYERS (drawn in screen-cell space)
   * ------------------------------------------------------------------ */
  function farLayer(ctx, camLeft, camTop, t, kind, pal) {
    ctx.save();
    /* screen-cell transform with 0.45 parallax on x */
    var par = 0.45;
    ctx.setTransform(RR.Field.S, 0, 0, RR.Field.S, -camLeft * par * RR.Field.S, 0);
    var ox = camLeft * par;                    /* feature x = ox + screen x */
    var i0 = Math.floor(ox) - 3, i1 = i0 + RR.COLS + 6;
    var hy = HORIZON - camTop * 0.35 + 1;     /* horizon screen y (world-ish) */

    if (kind === 'road' || kind === 'field' || kind === 'gate') {
      /* two ridge lines of dark pine wall */
      for (var layer = 0; layer < 2; layer++) {
        var base = hy + 1.6 + layer * 1.3;
        var amp = 2.2 - layer * 0.7;
        var col = layer === 0 ? (pal.ridgeFar || '#0d1a20') : (pal.ridgeNear || '#122430');
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.moveTo(i0, base + 4);
        for (var i = i0; i <= i1; i++) {
          var hgt = base - (RR.hash2(i, layer * 7, 31) * amp + Math.sin(i * 0.28 + layer) * 0.7) - 1;
          ctx.lineTo(i, hgt);
          ctx.lineTo(i + 0.5, hgt - RR.hash2(i, layer, 33) * 1.2);
        }
        ctx.lineTo(i1, base + 4);
        ctx.closePath();
        ctx.fill();
      }
    }
    if (kind === 'village') {
      /* distant warm houses */
      var base2 = hy + 1.8;
      ctx.fillStyle = pal.ridgeFar || '#0d1a20';
      ctx.beginPath(); ctx.moveTo(i0, base2 + 3);
      for (var i2 = i0; i2 <= i1; i2++) {
        ctx.lineTo(i2, base2 - RR.hash2(i2, 3, 41) * 1.6);
      }
      ctx.lineTo(i1, base2 + 3); ctx.closePath(); ctx.fill();
      for (var h2 = Math.floor(i0 / 5); h2 <= Math.ceil(i1 / 5); h2++) {
        if (RR.hash2(h2, 9, 43) < 0.35) continue;
        var hxp = h2 * 5 + RR.hash2(h2, 1, 45) * 3;
        var hw = 1.6 + RR.hash2(h2, 2, 47) * 1.6;
        var hh2 = 1.1 + RR.hash2(h2, 3, 49) * 1.3;
        var hb = base2 + 0.2;
        ctx.fillStyle = '#1c2028';
        ctx.fillRect(hxp, hb - hh2, hw, hh2);
        /* roof */
        ctx.beginPath();
        ctx.moveTo(hxp - 0.3, hb - hh2);
        ctx.lineTo(hxp + hw / 2, hb - hh2 - 0.9);
        ctx.lineTo(hxp + hw + 0.3, hb - hh2);
        ctx.closePath();
        ctx.fill();
        /* tiny warm window */
        if (RR.hash2(h2, 4, 51) > 0.3) {
          ctx.fillStyle = 'rgba(255,190,100,0.85)';
          ctx.fillRect(hxp + hw * 0.3, hb - hh2 * 0.6, 0.4, 0.4);
          ctx.save(); ctx.globalCompositeOperation = 'lighter';
          var wg = ctx.createRadialGradient(hxp + hw / 2, hb - hh2 * 0.55, 0, hxp + hw / 2, hb - hh2 * 0.55, 1.6);
          wg.addColorStop(0, 'rgba(255,190,100,0.5)');
          wg.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = wg;
          ctx.beginPath(); ctx.arc(hxp + hw / 2, hb - hh2 * 0.55, 1.6, 0, Math.PI * 2); ctx.fill();
          ctx.restore();
        }
      }
    }
    if (kind === 'orchard') {
      /* rows of dead trees marching to the horizon */
      var base3 = hy + 1.6;
      for (var row = 0; row < 2; row++) {
        var sc = 1 - row * 0.36;
        ctx.strokeStyle = row === 0 ? '#342850' : '#403462';
        ctx.lineCap = 'round';
        for (var i3 = Math.floor(i0 / 4); i3 <= Math.ceil(i1 / 4); i3++) {
          var tx = i3 * 4 + (row ? 2 : 0);
          var th = 2.6 * sc + RR.hash2(i3, row, 61) * 1.4 * sc;
          ctx.lineWidth = 0.42 * sc;
          ctx.beginPath();
          ctx.moveTo(tx, base3 + row * 0.8);
          ctx.lineTo(tx + (RR.hash2(i3, row, 63) - 0.5) * 0.8, base3 + row * 0.8 - th);
          ctx.stroke();
          /* branch */
          ctx.beginPath();
          ctx.moveTo(tx, base3 + row * 0.8 - th * 0.6);
          ctx.lineTo(tx + 1.0 * sc, base3 + row * 0.8 - th * 0.8);
          ctx.stroke();
        }
      }
    }
    if (kind === 'gate') {
      /* the ruin wall along the horizon */
      var base4 = hy + 1.2;
      ctx.fillStyle = '#151f26';
      ctx.fillRect(i0, base4, i1 - i0, 4);
      ctx.fillStyle = '#1c2830';
      for (var i4 = Math.floor(i0 / 3); i4 <= Math.ceil(i1 / 3); i4++) {
        var wxp = i4 * 3;
        var wh = 1.4 + RR.hash2(i4, 1, 71) * 2.2;
        ctx.fillRect(wxp, base4 - wh, 2.2, wh + 1);
        if (RR.hash2(i4, 2, 73) > 0.72) {
          /* broken arch gap */
          ctx.clearRect ? null : null;
          ctx.fillStyle = 'rgba(8,12,16,1)';
          ctx.beginPath();
          ctx.arc(wxp + 1.1, base4 - 0.5, 0.8, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#1c2830';
        }
      }
      /* faint wisp lights above the ruins */
      for (var wi = 0; wi < 7; wi++) {
        var wx2 = i0 + (wi * 23.3) % (i1 - i0);
        var wy2 = base4 - 2 - RR.hash2(wi, 3, 77) * 4;
        var tw2 = 0.5 + 0.5 * Math.sin(t * 1.3 + wi * 2.2);
        ctx.fillStyle = 'rgba(120,220,205,' + (0.25 + tw2 * 0.3) + ')';
        ctx.fillRect(wx2, wy2, 0.3, 0.3);
      }
    }
    ctx.restore();
  }

  /* ------------------------------------------------------------------ *
   * RAIN CURTAIN in the air (behind entities, in world space):
   * slanted dim streaks => dim glyph rain occluded by solid masses.
   * ------------------------------------------------------------------ */
  function rainCurtain(ctx, camLeft, camTop, t, density, wind, pal) {
    if (density <= 0.01) return;
    ctx.save();
    ctx.strokeStyle = pal.curtain || 'rgba(96,150,142,0.16)';
    ctx.lineWidth = 0.22;
    var n = Math.round(38 * density);
    var phase = (t * 26) % 6;
    for (var i = 0; i < n; i++) {
      var sx = camLeft + (i * 7.19 + ((t * (4 + i % 5)) % (RR.COLS + 20))) % (RR.COLS + 8) - 4;
      var sy = camTop - 3 + ((i * 5.31 + t * (14 + (i % 4) * 5)) % (RR.ROWS + 6));
      var len = 2.5 + (i % 6) * 1.1;
      ctx.globalAlpha = 0.5 + (i % 3) * 0.25;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx - wind * len * 0.6, sy + len);
      ctx.stroke();
    }
    ctx.restore();
  }

  /* ------------------------------------------------------------------ *
   * GROUND PLANE (world space)
   * ------------------------------------------------------------------ */
  function ground(ctx, camLeft, camTop, t, w, pal) {
    var x0 = camLeft - 2, x1 = camLeft + RR.COLS + 2;
    var y0 = HORIZON - 1, y1 = camTop + RR.ROWS + 3;

    /* base gradient: darker at the horizon, brighter close to the camera */
    var g = ctx.createLinearGradient(0, y0, 0, y1);
    g.addColorStop(0, pal.groundFar || '#0c141a');
    g.addColorStop(0.28, pal.groundDim || '#152622');
    g.addColorStop(1, pal.ground || '#243c34');
    ctx.fillStyle = g;
    ctx.fillRect(x0, y0, x1 - x0, y1 - y0);

    /* noise texture: the value grain that becomes mid-ramp glyphs */
    var px = 4 / RR.Field.S;  /* noise() works in pixels; ctx is in cells */
    ctx.save();
    ctx.scale(1 / RR.Field.S, 1 / RR.Field.S);
    var nx = x0 * RR.Field.S, ny = y0 * RR.Field.S;
    var nw = (x1 - x0) * RR.Field.S, nh = (y1 - y0) * RR.Field.S;
    if (!groundPattern) {
      var c = document.createElement('canvas');
      c.width = 64; c.height = 64;
      var nc = c.getContext('2d');
      for (var i = 0; i < 1500; i++) {
        var v = Math.random();
        nc.fillStyle = v > 0.5 ? 'rgba(190,230,220,0.5)' : 'rgba(0,0,0,0.55)';
        nc.fillRect((Math.random() * 64) | 0, (Math.random() * 64) | 0, 1, 1);
      }
      groundPattern = c;
    }
    ctx.globalAlpha = 0.16;
    ctx.fillStyle = ctx.createPattern(groundPattern, 'repeat');
    ctx.translate(nx % 64, ny % 64);
    ctx.fillRect(-64, -64, nw + 128, nh + 128);
    ctx.restore();

    /* the winding drowned road - ONE polygon, one gradient (perf) */
    var pc = w.h / 2;
    var rgrad = ctx.createLinearGradient(0, pc - 11, 0, pc + 11);
    rgrad.addColorStop(0, 'rgba(0,0,0,0)');
    rgrad.addColorStop(0.5, pal.path || '#4c4438');
    rgrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rgrad;
    ctx.beginPath();
    for (var x2 = Math.floor(x0); x2 <= x1 + 1; x2++) {
      var cy2 = pc + Math.sin(x2 * 0.045 + w.seed) * 7;
      if (x2 === Math.floor(x0)) ctx.moveTo(x2, cy2 - 3.4);
      else ctx.lineTo(x2, cy2 - 3.4);
    }
    for (var x3 = Math.ceil(x1); x3 >= Math.floor(x0); x3--) {
      ctx.lineTo(x3, pc + Math.sin(x3 * 0.045 + w.seed) * 7 + 3.4);
    }
    ctx.closePath();
    ctx.fill();
    /* wet ruts: dark line down the road centre */
    ctx.strokeStyle = 'rgba(10,12,10,0.5)';
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    for (var x4 = Math.floor(x0); x4 <= x1 + 1; x4++) {
      var cy4 = pc + Math.sin(x4 * 0.045 + w.seed) * 7;
      if (x4 === Math.floor(x0)) ctx.moveTo(x4, cy4); else ctx.lineTo(x4, cy4);
    }
    ctx.stroke();
    /* path edge glints */
    ctx.fillStyle = pal.pathBright || '#5c5444';
    for (var x5 = Math.floor(x0); x5 <= x1; x5++) {
      if (RR.hash2(x5, 1, w.seed + 61) > 0.86) {
        ctx.fillRect(x5, pc + Math.sin(x5 * 0.045 + w.seed) * 7 - 2.6 + RR.hash2(x5, 2, 3) * 5, 0.5, 0.3);
      }
    }

    /* puddles: pooled water with animated ripple rings */
    var step = 5;
    var gy0 = Math.max(y0 + 2, Math.floor((y0 + 2) / step) * step);
    for (var py = gy0; py < y1; py += step) {
      for (var pxx = Math.floor(x0 / step) * step; pxx < x1; pxx += step) {
        var h1 = RR.hash2(pxx / step, py / step, w.seed + 5);
        if (h1 < 0.62) continue;
        var pw = 1.4 + h1 * 3.4, phh = 0.7 + h1 * 1.4;
        var pcx = pxx + RR.hash2(pxx / step, py / step, 7) * step;
        var pcy = py + RR.hash2(pxx / step, py / step, 11) * step;
        if (pcy < y0 + 1) continue;
        ctx.fillStyle = pal.puddle || '#1c3038';
        ctx.beginPath();
        ctx.ellipse(pcx, pcy, pw, phh, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = pal.puddleBright || '#2c4a52';
        ctx.beginPath();
        ctx.ellipse(pcx, pcy, pw * 0.5, phh * 0.5, 0, 0, Math.PI * 2);
        ctx.fill();
        /* ripple ring */
        var rip = (t * 1.7 + h1 * 9) % 3;
        if (rip < 2.2) {
          ctx.strokeStyle = 'rgba(150,220,212,' + (0.5 - rip * 0.2) + ')';
          ctx.lineWidth = 0.12;
          ctx.beginPath();
          ctx.ellipse(pcx, pcy, rip * (pw * 0.4), rip * (phh * 0.35), 0, 0, Math.PI * 2);
          ctx.stroke();
        }
        /* sky glint on the water */
        ctx.fillStyle = 'rgba(150,210,200,0.24)';
        ctx.fillRect(pcx - pw * 0.3, pcy - phh * 0.25, pw * 0.35, 0.16);
      }
    }

    /* grass tufts swaying in the wind (denser in the field chapter) */
    var tuftP = w.key === 'field' ? 0.4 : 0.2;
    ctx.strokeStyle = pal.tuft || '#3a6e58';
    ctx.lineWidth = 0.14;
    ctx.lineCap = 'round';
    for (var ty = Math.max(gy0, HORIZON + 3); ty < y1; ty += 1) {
      for (var txx = Math.floor(x0); txx < x1; txx += 1) {
        var hh = RR.hash2(txx, ty, w.seed + 41);
        if (hh > tuftP) continue;
        var sway = Math.sin(t * 2.1 + txx * 0.7) * 0.22;
        ctx.globalAlpha = 0.62 + hh;
        ctx.beginPath();
        ctx.moveTo(txx + 0.5, ty + 0.8);
        ctx.quadraticCurveTo(txx + 0.5 + sway, ty - 0.2, txx + 0.5 + sway * 2, ty - 0.7 - hh * 0.7);
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;

    /* low drifting mist bands (depth cue above the close ground) */
    for (var mi2 = 0; mi2 < 3; mi2++) {
      var mby = HORIZON + 4 + mi2 * 9 + Math.sin(t * 0.22 + mi2) * 1.4;
      var mbx = camLeft - 10 + ((t * (3 + mi2) + mi2 * 53) % (RR.COLS + 30));
      var mgd = ctx.createLinearGradient(0, mby - 1.1, 0, mby + 1.1);
      mgd.addColorStop(0, 'rgba(0,0,0,0)');
      mgd.addColorStop(0.5, 'rgba(126,164,166,0.10)');
      mgd.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = mgd;
      ctx.fillRect(mbx, mby - 1.1, 34 + mi2 * 9, 2.2);
    }

    /* chapter ground accents */
    if (w.key === 'orchard') {
      /* fallen ember leaves */
      for (var e = 0; e < 40; e++) {
        var ex = camLeft + (e * 13.7 + t * 0.7) % (RR.COLS + 4) - 2;
        var ey = HORIZON + 3 + ((e * 7.3) % (RR.ROWS - 6));
        var ea = 0.25 + 0.2 * Math.sin(t * 1.4 + e);
        ctx.fillStyle = 'rgba(240,152,64,' + ea.toFixed(2) + ')';
        ctx.fillRect(ex, ey, 0.35, 0.22);
      }
    }

    /* wet-ground glint shimmer across every chapter: bright dashes that
     * twinkle where the rain lands, so the ground plane reads as living
     * light exactly like the reference renders */
    for (var gl = 0; gl < 110; gl++) {
      var gy2 = y0 + 3 + (gl * 7.31) % (y1 - y0 - 4);
      var gx3 = camLeft + (gl * 13.77) % (RR.COLS + 4) - 2;
      var ph2 = 0.4 + 0.6 * Math.sin(t * (2.1 + (gl % 5) * 0.37) + gl * 1.9);
      if (ph2 < 0.5) continue;
      ctx.fillStyle = 'rgba(170,230,216,' + (0.09 + ph2 * 0.17).toFixed(2) + ')';
      ctx.fillRect(gx3, gy2, 0.45 + ph2 * 0.5, 0.2);
    }
    if (w.key === 'village') {
      /* warm light spilling from unseen windows onto the ground */
      for (var v = 0; v < 4; v++) {
        var vx2 = camLeft + 14 + v * 30 + Math.sin(v * 2.4) * 4;
        var vy2 = pc + Math.sin(vx2 * 0.045 + w.seed) * 7 + 6;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        var vg = ctx.createRadialGradient(vx2, vy2, 0, vx2, vy2, 5);
        vg.addColorStop(0, 'rgba(255,170,80,0.13)');
        vg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = vg;
        ctx.beginPath(); ctx.ellipse(vx2, vy2, 5, 2.2, 0, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
    }
  }
  var groundPattern = null;

  /* ------------------------------------------------------------------ *
   * WORLD EDGE WALLS: dense dark tree-mass columns at the world bounds,
   * so the "invisible walls" read as thick glyph masses.
   * ------------------------------------------------------------------ */
  function edgeWalls(ctx, camLeft, camTop, t, w, pal) {
    var y0 = camTop - 2, y1 = camTop + RR.ROWS + 2;
    function wall(wx) {
      var g = ctx.createLinearGradient(wx - 3, 0, wx + 3, 0);
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(0.5, pal.wall || '#0d1618');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(wx - 3, y0, 6, y1 - y0);
      /* trunk masses */
      ctx.fillStyle = pal.wallBright || '#1e333c';
      for (var yy = Math.floor(y0 / 3) * 3; yy < y1; yy += 3) {
        var hh = RR.hash2(Math.floor(wx), yy, 29);
        if (hh < 0.6) continue;
        ctx.globalAlpha = 0.5 + hh * 0.4;
        ctx.fillRect(wx - 1.4 + (hh - 0.5) * 1.4, yy, 1.1, 2.4);
      }
      ctx.globalAlpha = 1;
    }
    if (camLeft < 6) wall(2.5);
    if (camLeft + RR.COLS > w.w - 6) wall(w.w - 2.5);
    /* ceiling haze above the horizon: falling rain veil */
    if (camTop < HORIZON + 1) {
      var zg = ctx.createLinearGradient(0, camTop - 2, 0, HORIZON + 3);
      zg.addColorStop(0, 'rgba(4,8,12,0.9)');
      zg.addColorStop(1, 'rgba(4,8,12,0)');
      ctx.fillStyle = zg;
      ctx.fillRect(camLeft - 2, camTop - 2, RR.COLS + 4, HORIZON + 5 - camTop);
    }
  }

  /* ------------------------------------------------------------------ *
   * Full world paint (called every frame with camera transform active)
   * ------------------------------------------------------------------ */
  function paintWorld(ctx, r, w, t, flash) {
    var camLeft = r.camLeft(), camTop = r.camTop();
    ctx._flash = flash;
    var pal = w.palette;
    pal.horizon = pal.horizon || '#101c1e';
    pal.groundFar = pal.groundFar || '#0c141a';
    pal.ridgeFar = pal.ridgeFar || '#0d1a20';
    pal.ridgeNear = pal.ridgeNear || '#122430';
    pal.puddleBright = pal.puddleBright || '#2c4a52';
    pal.curtain = pal.curtain || 'rgba(96,150,142,0.16)';

    sky(ctx, camLeft, camTop, t, pal, w.thunder);
    farLayer(ctx, camLeft, camTop, t, w.key, pal);
    ground(ctx, camLeft, camTop, t, w, pal);
    rainCurtain(ctx, camLeft, camTop, t, w.rainDensity || 0.8, w.wind || 0.4, pal);
    edgeWalls(ctx, camLeft, camTop, t, w, pal);
  }

  /* ------------------------------------------------------------------ *
   * TITLE / MENU VISTA (screen-cell space): a lone rider crosses a
   * drowned valley under heavy rain - the signature shot.
   * ------------------------------------------------------------------ */
  function paintTitle(ctx, t, density) {
    var COLS = RR.COLS, ROWS = RR.ROWS;
    /* sky */
    var g = ctx.createLinearGradient(0, 0, 0, ROWS * 0.55);
    g.addColorStop(0, '#03060b');
    g.addColorStop(0.7, '#081016');
    g.addColorStop(1, '#12222a');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, COLS, ROWS * 0.56);
    /* stars */
    for (var s = 0; s < 40; s++) {
      var sx = (s * 41.3) % COLS, sy = (RR.hash2(s, 5, 91) * ROWS * 0.4);
      var tw = 0.5 + 0.5 * Math.sin(t * 0.9 + s * 2.3);
      ctx.fillStyle = 'rgba(140,190,190,' + (0.1 + tw * 0.12) + ')';
      ctx.fillRect(sx, sy, 0.4, 0.4);
    }
    /* far ridge */
    ctx.fillStyle = '#122430';
    ctx.beginPath();
    ctx.moveTo(0, ROWS * 0.56);
    for (var i = 0; i <= COLS; i += 2) {
      ctx.lineTo(i, ROWS * 0.5 - RR.hash2(i, 0, 31) * 3 - Math.sin(i * 0.16) * 1.4);
    }
    ctx.lineTo(COLS, ROWS * 0.56);
    ctx.closePath(); ctx.fill();
    /* nearer ridge */
    ctx.fillStyle = '#182f38';
    ctx.beginPath();
    ctx.moveTo(0, ROWS * 0.6);
    for (var i2 = 0; i2 <= COLS; i2 += 2) {
      ctx.lineTo(i2, ROWS * 0.56 - RR.hash2(i2, 1, 37) * 2.2);
    }
    ctx.lineTo(COLS, ROWS * 0.6);
    ctx.closePath(); ctx.fill();
    /* the moon and its broken reflection column - the focal anchor that
     * ties sky to water (like the reference's horizon glow) */
    var moonX = COLS * 0.84, moonY = ROWS * 0.10;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    var mg = ctx.createRadialGradient(moonX, moonY, 0, moonX, moonY, 9);
    mg.addColorStop(0, 'rgba(214,238,238,0.5)');
    mg.addColorStop(0.4, 'rgba(150,200,200,0.16)');
    mg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = mg;
    ctx.beginPath(); ctx.arc(moonX, moonY, 9, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#e8f4ef';
    ctx.beginPath(); ctx.arc(moonX, moonY, 2.1, 0, Math.PI * 2); ctx.fill();
    /* cloud bite across the moon */
    ctx.fillStyle = '#0a141a';
    ctx.beginPath(); ctx.ellipse(moonX - 0.8, moonY - 1.1, 1.8, 0.55, 0.25, 0, Math.PI * 2); ctx.fill();

    /* water plane: the BRIGHT zone of the frame (dense glyph fill) */
    var wg = ctx.createLinearGradient(0, ROWS * 0.55, 0, ROWS);
    wg.addColorStop(0, '#23424a');
    wg.addColorStop(1, '#46705f');
    ctx.fillStyle = wg;
    ctx.fillRect(0, ROWS * 0.56, COLS, ROWS * 0.44);
    /* glint shimmer: bright dashes everywhere the rain lands (the wet
     * ground reads as living light in the reference) */
    for (var gl = 0; gl < 230; gl++) {
      var gy = ROWS * 0.58 + (gl * 7.31) % (ROWS * 0.4);
      var gx = (gl * 13.77) % COLS;
      var ph = 0.4 + 0.6 * Math.sin(t * (2.2 + (gl % 5) * 0.4) + gl * 1.9);
      ctx.fillStyle = 'rgba(178,240,218,' + (0.14 + ph * 0.24).toFixed(2) + ')';
      ctx.fillRect(gx, gy, 0.5 + ph * 0.6, 0.2);
    }
    /* ripples */
    ctx.strokeStyle = 'rgba(150,225,212,0.34)';
    ctx.lineWidth = 0.16;
    for (var rp = 0; rp < 30; rp++) {
      var ry = ROWS * 0.58 + (rp * 7.13) % (ROWS * 0.4);
      var rx = (rp * 23.7 + t * (2 + rp % 3)) % (COLS + 20) - 10;
      var rw = 2 + RR.hash2(rp, 2, 13) * 5;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.quadraticCurveTo(rx + rw / 2, ry - 0.3, rx + rw, ry);
      ctx.stroke();
    }
    /* moon reflection ON the water (after ripples so it stays bright) */
    for (var mr2 = 0; mr2 < 26; mr2++) {
      var my2 = ROWS * 0.57 + mr2 * (ROWS * 0.42 / 26);
      var wob2 = Math.sin(t * 1.3 + mr2 * 1.8) * (1 + mr2 * 0.3);
      var mw2 = 2.2 + mr2 * 0.5;
      var ma2 = 0.5 - mr2 * 0.014 + 0.12 * Math.sin(t * 2.1 + mr2);
      if (ma2 <= 0) break;
      ctx.fillStyle = 'rgba(196,232,226,' + ma2.toFixed(2) + ')';
      ctx.fillRect(moonX - mw2 / 2 + wob2, my2, mw2, 0.26);
    }
    /* a lone rider crosses the far water - distant, lantern-lit, the
     * poetic hero shot that never fights the title lockup */
    var rideX = ((t * 3.2 + 52) % (COLS + 60)) - 30;
    var ry2 = ROWS * 0.645;
    ctx.save();
    ctx.translate(rideX + 1, ry2);
    ctx.scale(1.15, 1.15);
    ctx.translate(-(rideX + 1), -ry2);
    /* reflection first */
    ctx.save();
    ctx.globalAlpha = 0.2;
    ctx.translate(0, ry2 + 9);
    ctx.scale(1, -0.55);
    ctx.translate(0, -(ry2 + 9));
    RR.Art.rider(ctx, rideX + 1, ry2, t, 2, 1, {});
    ctx.restore();
    RR.Art.rider(ctx, rideX + 1, ry2, t, 2, 1, {});
    ctx.restore();
    /* rain curtain in the air - WIDE for the title: the whole vista rains */
    ctx.save();
    ctx.strokeStyle = 'rgba(110,170,160,0.18)';
    ctx.lineWidth = 0.24;
    var n = Math.round(64 * Math.max(0.35, density));
    for (var i3 = 0; i3 < n; i3++) {
      var sx2 = (i3 * 7.19 + ((t * (4 + i3 % 5)) % (COLS + 20)));
      var sy2 = ((i3 * 5.31 + t * (14 + (i3 % 4) * 5)) % (ROWS + 6)) - 3;
      ctx.beginPath();
      ctx.moveTo(sx2 % (COLS + 6), sy2);
      ctx.lineTo(sx2 % (COLS + 6) - 1.2, sy2 + 4);
      ctx.stroke();
    }
    ctx.restore();
  }

  /* ------------------------------------------------------------------ *
   * ENDING SCENES
   * ------------------------------------------------------------------ */
  function paintEnding(ctx, t, id) {
    var COLS = RR.COLS, ROWS = RR.ROWS;
    if (id === 'dawn') {
      var g = ctx.createLinearGradient(0, 0, 0, ROWS);
      g.addColorStop(0, '#2e2438');
      g.addColorStop(0.3, '#7c4a3e');
      g.addColorStop(0.5, '#d8955c');
      g.addColorStop(0.58, '#f0c488');
      g.addColorStop(0.7, '#38404a');
      g.addColorStop(1, '#141c22');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, COLS, ROWS);
      /* the risen sun */
      var sy = ROWS * 0.5;
      RR.Art.glow(ctx, COLS / 2, sy, 26, 'rgba(255,230,180,0.7)');
      ctx.fillStyle = '#fff2cc';
      ctx.beginPath(); ctx.arc(COLS / 2, sy, 3.4, 0, Math.PI * 2); ctx.fill();
      /* cloud bars */
      for (var i = 0; i < 6; i++) {
        ctx.fillStyle = 'rgba(60,50,66,' + (0.25 + (i % 3) * 0.1) + ')';
        var cy = ROWS * 0.1 + i * ROWS * 0.06;
        var cx2 = ((i * 37 - t * 1.2) % (COLS + 40)) - 20;
        ctx.fillRect(cx2, cy, 34 - i * 3, 1.2);
      }
      /* dark water with light path */
      var wg = ctx.createLinearGradient(0, ROWS * 0.55, 0, ROWS);
      wg.addColorStop(0, '#3c3444');
      wg.addColorStop(1, '#10161c');
      ctx.fillStyle = wg;
      ctx.fillRect(0, ROWS * 0.55, COLS, ROWS * 0.45);
      ctx.fillStyle = 'rgba(255,220,150,0.35)';
      ctx.beginPath();
      ctx.moveTo(COLS / 2 - 3, ROWS * 0.55);
      ctx.lineTo(COLS / 2 + 3, ROWS * 0.55);
      ctx.lineTo(COLS / 2 + 16, ROWS);
      ctx.lineTo(COLS / 2 - 16, ROWS);
      ctx.closePath(); ctx.fill();
      for (var rp = 0; rp < 18; rp++) {
        var ry2 = ROWS * 0.58 + (rp * 9.13) % (ROWS * 0.4);
        ctx.fillStyle = 'rgba(255,225,160,' + (0.25 + 0.2 * Math.sin(t * 1.4 + rp)) + ')';
        ctx.fillRect(COLS / 2 - 4 + (RR.hash2(rp, 1, 21) - 0.5) * 26, ry2, 8, 0.25);
      }
    } else if (id === 'vigil') {
      paintTitle(ctx, t, 0.4);
      /* a row of lit lanterns across the water */
      for (var li = 0; li < 7; li++) {
        var lx = 12 + li * ((COLS - 24) / 6);
        var ly = ROWS * 0.66;
        RR.Art.glow(ctx, lx, ly - 5, 4.6, 'rgba(255,190,90,0.5)');
        ctx.fillStyle = '#2c333c';
        ctx.fillRect(lx - 0.2, ly - 5, 0.4, 5);
        ctx.fillStyle = '#ffdf9a';
        ctx.fillRect(lx - 0.5, ly - 6.6, 1.0, 1.4);
      }
    } else {
      /* hollow: monochrome monsoon */
      ctx.fillStyle = '#05070a';
      ctx.fillRect(0, 0, COLS, ROWS);
      ctx.fillStyle = '#0d1216';
      ctx.beginPath();
      ctx.moveTo(0, ROWS * 0.5);
      for (var i4 = 0; i4 <= COLS; i4 += 2) {
        ctx.lineTo(i4, ROWS * 0.48 - RR.hash2(i4, 0, 31) * 2.4);
      }
      ctx.lineTo(COLS, ROWS * 0.5); ctx.closePath(); ctx.fill();
      var hg = ctx.createLinearGradient(0, ROWS * 0.5, 0, ROWS);
      hg.addColorStop(0, '#0a1014');
      hg.addColorStop(1, '#1a2226');
      ctx.fillStyle = hg;
      ctx.fillRect(0, ROWS * 0.5, COLS, ROWS * 0.5);
      /* the lone hollow */
      var hx2 = COLS * 0.62, hy2 = ROWS * 0.68;
      var fake = { x: hx2, y: hy2, dir: -1, seed: 3 };
      RR.Art.hollow(ctx, fake, t);
    }
  }

  RR.Scenes = {
    HORIZON: HORIZON,
    paintWorld: paintWorld,
    paintTitle: paintTitle,
    paintEnding: paintEnding
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = RR;
})(typeof window !== 'undefined' ? window : globalThis);
