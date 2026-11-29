/* ============================================================================
 * RAINREQUIEM - sprites.js
 * Dense glyph-shaded sprite art. Every sprite is an array of frames; every
 * frame is an array of equal-length strings. Each sprite carries its own
 * char -> color map. Glyph choice encodes luminance (like the reference
 * videos): bright rim chars on lit edges, dark fill inside silhouettes.
 *
 * Legend used across this file:
 *   '@' brightest rim/highlight   '#' bright body
 *   '%' mid body                  '&' mid-dark
 *   '+' '=' ':' ',' '.' descending shade
 *   ' ' transparent
 * ========================================================================== */
(function (root) {
  'use strict';
  var RR = root.RR = root.RR || {};
  var S = RR.Sprites = RR.Sprites || { defs: {} };

  S.def = function (name, defn) {
    defn.frames = defn.frames.map(function (f) {
      if (typeof f === 'string') return f.split('\n').filter(function (l) { return l.length > 0; });
      return f;
    });
    var w = 0, h = 0;
    defn.frames.forEach(function (f) {
      h = Math.max(h, f.length);
      f.forEach(function (l) { w = Math.max(w, l.length); });
    });
    /* normalize: pad every row to the sprite width so ragged art can
     * never leak stray glyph columns into the world */
    defn.frames.forEach(function (f) {
      for (var i = 0; i < f.length; i++) {
        while (f[i].length < w) f[i] += ' ';
      }
      while (f.length < h) f.push(' '.repeat(w));
    });
    defn.w = w; defn.h = h;
    S.defs[name] = defn;
    return defn;
  };

  S.get = function (name) { return S.defs[name]; };

  /* Draw a frame into a cell-writer. wr(x, y, ch, color).
   * opts: { flip:bool, flash:0..1 (white-out), tint:{ch->color override},
   *         anchor:'center'|'bottom' } gx,gy = top-left cell in grid coords. */
  S.draw = function (name, frameIdx, gx, gy, wr, opts) {
    var d = S.defs[name];
    if (!d) return;
    var f = d.frames[frameIdx % d.frames.length];
    var flash = opts && opts.flash ? opts.flash : 0;
    for (var y = 0; y < f.length; y++) {
      var line = f[y];
      for (var x = 0; x < line.length; x++) {
        var ch = line[x];
        if (ch === ' ' || ch === '.') continue;
        var col = (opts && opts.tint && opts.tint[ch]) || d.map[ch];
        if (!col) continue;
        if (flash > 0) col = flash >= 0.6 ? '#ffffff' : RR.mix(col.charAt(0) === '#' ? col : '#888888', '#ffffff', flash);
        var dx = (opts && opts.flip) ? gx + (line.length - 1 - x) : gx + x;
        wr(dx, gy + y, ch, col);
      }
    }
  };

  /* ======================================================================
   * VEYRA - THE LAST WATCHRIDER (on foot) - 12x16, 3-tier shading
   * with animated cape trail (k chars stream behind while walking).
   * ==================================================================== */
  var VEYRA_MAP = {
    '@': '#ef6666',  /* crimson rim light      */
    'H': '#9c1e1e',  /* hood crimson           */
    'h': '#5c1010',  /* hood shadow            */
    'F': '#e6dfcb',  /* face bone              */
    'f': '#948a76',  /* face shadow            */
    'C': '#b52424',  /* cloak body             */
    'c': '#701616',  /* cloak shade            */
    'k': '#420a0a',  /* cloak deep             */
    'M': '#6a3a34',  /* mist hem dissolve      */
    'S': '#eef4f6',  /* sword steel            */
    's': '#8798a2',  /* sword shade            */
    'G': '#8a6432',  /* grip                   */
    'B': '#322a24',  /* boots                  */
    'b': '#221c17',  /* boot shade             */
    'A': '#8e1a1a'   /* sword arm              */
  };
  S.def('veyra_idle', { map: VEYRA_MAP, frames: [
    [
      '.....h@.....',
      '....hHHh....',
      '....hHFh....',
      '.....hf.....',
      '...@CCCC....',
      '..@CCCCCc...',
      '.k@CCACCcS..',
      '.k@CCACCcS..',
      '.k@CCACCcS..',
      'k..CCCCcS...',
      'k..cCCCcs...',
      'kcMccCcM....',
      'kkccCcM.....',
      '..B..B......',
      '..b..b......',
      '..b..b......'
    ], [
      '.....h@.....',
      '....hHHh....',
      '....hFHh....',
      '.....hf.....',
      '...@CCCC....',
      '..@CCCCCc...',
      '.k@CCACCcS..',
      '.k@CCACCcS..',
      '.k@CCACCcS..',
      'k..CCCCcS...',
      'k..cCCCcs...',
      'kMcccCcM....',
      '.kccCcM.....',
      '..B..B......',
      '..b..b......',
      '..b..b......'
    ]
  ]});
  S.def('veyra_walk', { map: VEYRA_MAP, frames: [
    [
      '.....h@.....',
      '....hHHh....',
      '....hHFh....',
      '.....hf.....',
      '...@CCCC....',
      '..@CCCCCCc..',
      'kk@CCACCcS..',
      'kk@CCACCcS..',
      'k..CCACCcS..',
      '...CCCCcs...',
      'MccCCCcM....',
      'kcCcCck.....',
      '.ccCc.......',
      '..B...B.....',
      '.b.....b....',
      'b...........'
    ], [
      '.....h@.....',
      '....hHHh....',
      '....hFHh....',
      '.....hf.....',
      '...@CCCC....',
      '..@CCCCCc...',
      'kk@CCACCcS..',
      'kk@CCACCcS..',
      'kk@CCACCcS..',
      '...CCCCcs...',
      '...cCCCcM...',
      '...cCcck....',
      '....B..B....',
      '....b..b....',
      '............',
      '............'
    ], [
      '.....h@.....',
      '....hHHh....',
      '....hHFh....',
      '.....hf.....',
      '...@CCCC....',
      'c.@CCCCCc...',
      'ck@CCACCcS..',
      'ck@CCACCcS..',
      'c..CCACCcS..',
      '...CCCCcs...',
      'M..cCCCcM...',
      '....cCcck...',
      '....B..B....',
      '...b...b....',
      '............',
      '............'
    ], [
      '.....h@.....',
      '....hHHh....',
      '....hFHh....',
      '.....hf.....',
      '...@CCCC....',
      '..@CCCCCc...',
      'kk@CCACCcS..',
      'kk@CCACCcS..',
      'kk@CCACCcS..',
      '...CCCCcs...',
      '...cCCCcM...',
      '...cCcck....',
      '....B..B....',
      '....b..b....',
      '............',
      '............'
    ]
  ]});
  S.def('veyra_attack', { map: VEYRA_MAP, frames: [
    [
      '.....h@...S.',
      '....hHHh..S.',
      '....hHFh..S.',
      '.....hf...S.',
      '...@CCC.ASS.',
      '..@CCCAAASS.',
      'k.@CCAACCS..',
      'k.@CCACC....',
      'k.@CCCCc....',
      'k..CCCCc....',
      '...cCCCc....',
      '...ccCc.....',
      '..B..B......',
      '..b..b......',
      '............',
      '............'
    ], [
      '.....h@.....',
      '....hHHh....',
      '....hHFh....',
      '.....hfSSS..',
      '...@CCASSS..',
      '..@CCCAAS...',
      'k.@CCAACC...',
      'k.@CCACC....',
      'k.@CCCCc....',
      'k..CCCCc....',
      '...cCCCc....',
      '...ccCc.....',
      '..B..B......',
      '..b..b......',
      '............',
      '............'
    ], [
      '.....h@.....',
      '....hHHh....',
      '....hHFh....',
      '.....hf.....',
      '...@CCC.....',
      '..@CCASS....',
      'k.@CCAASS...',
      'k.@CCAAAS...',
      'k.@CCCCc....',
      'k..CCCCc....',
      '...cCCCc....',
      '...ccCc.....',
      '..B..B......',
      '..b..b......',
      '............',
      '............'
    ]
  ]});
  S.def('veyra_dash', { map: VEYRA_MAP, frames: [
    [
      '............',
      '.....h@.....',
      '....hHHh....',
      '....hHFh....',
      '.....hf.SS..',
      '...@CC.ASS..',
      'kk@CCCAASS..',
      'kk@CCAACS...',
      'k..CCCCcc...',
      'M..cCCCck...',
      'k...ccCc....',
      '.....B.B....',
      '............',
      '............',
      '............',
      '............'
    ]
  ]});
  S.def('veyra_hurt', { map: VEYRA_MAP, frames: [
    [
      '.....h@.....',
      '....hHHh....',
      '....hFfh....',
      '.....hf.....',
      '...@CSCC....',
      '..@CCSCCc...',
      'k.@CCACCc...',
      'k.@CCACCc...',
      'k.@CCCCCc...',
      '...CCCCc....',
      '...cCCCc....',
      '...ccCc.....',
      '..B...B.....',
      '..b....b....',
      '............',
      '............'
    ]
  ]});

  /* ======================================================================
   * ASH - THE HORSE, WITH VEYRA MOUNTED (video A reference: dense white
   * body, tall bright mane column, crimson rider with streaming cape)
   * 21 wide x 14 tall, facing right. 3-tier shading:
   *   @ rim/bright  # body  % mid shade  & dark  = legs
   * ==================================================================== */
  var MOUNT_MAP = {
    '@': '#f4f8f6',  /* horse brightest / mane rim */
    '#': '#dde4e0',  /* horse body                */
    '%': '#b2bcb8',  /* horse shade               */
    '&': '#7f8985',  /* horse dark                */
    '=': '#565f5a',  /* leg shade                 */
    'C': '#b52424',  /* rider cloak               */
    'c': '#701616',  /* rider cloak shade         */
    'k': '#420a0a',  /* rider cloak deep          */
    'H': '#9c1e1e',  /* rider hood                */
    'F': '#e6dfcb',  /* rider face                */
    'A': '#8e1a1a',  /* rider arm                 */
    'S': '#eef4f6',  /* sword                     */
    'M': '#6f7a74'   /* hoof dust                 */
  };

  S.def('mount_gallop', { map: MOUNT_MAP, frames: [
    [
      '.......@............',
      '......@@...kHH......',
      '.....@@@..kHFCk.....',
      '.....@@..k@CCCCk....',
      '....@##@.k@CCCAS....',
      '....@###@k@CCCCC....',
      '...@####@%.@CCCck...',
      'k..@#####@%.CCCck...',
      'kk.@######@%.CCCk...',
      'kk.@#######@%.......',
      'k..@########@%......',
      '...#%....#%.........',
      '...=......=.........',
      '..............M.....'
    ], [
      '.......@............',
      '......@@...kHH......',
      '.....@@@..kHFCk.....',
      '.....@@..k@CCCCk....',
      '....@##@.k@CCCAS....',
      '....@###@k@CCCCC....',
      '...@####@%.@CCCck...',
      'k..@#####@%.CCCck...',
      'kk.@######@%.CCCk...',
      'kk.@#######@%.......',
      '....@######@%.......',
      '.....##..##.........',
      '.....=....=....M....',
      '....................'
    ], [
      '.......@............',
      '......@@...kHH......',
      '.....@@@..kHFCk.....',
      '.....@@..k@CCCCk....',
      '....@##@.k@CCCAS....',
      '....@###@k@CCCCC....',
      '...@####@%.@CCCck...',
      'k..@#####@%.CCCck...',
      'kk.@######@%.CCCk...',
      'kkM@######@%........',
      '....@#####@%........',
      '...#%..%#%..........',
      '...=...=............',
      '....................'
    ], [
      '.......@............',
      '......@@...kHH......',
      '.....@@@..kHFCk.....',
      '.....@@..k@CCCCk....',
      '....@##@.k@CCCAS....',
      '....@###@k@CCCCC....',
      '...@####@%.@CCCck...',
      'k..@#####@%.CCCck...',
      'kk.@######@%.CCCk...',
      'kk.@#######@%.......',
      '....@######@%...M...',
      '.....##..##.........',
      '.....=....=.........',
      '....................'
    ]
  ]});

  S.def('mount_idle', { map: MOUNT_MAP, frames: [
    [
      '.......@............',
      '......@@...kHH......',
      '.....@@@..kHFCk.....',
      '.....@@..k@CCCCk....',
      '....@##@.k@CCCAS....',
      '....@###@k@CCCCC....',
      '...@####@%.@CCCck...',
      'kk.@#####@%.CCCck...',
      'kk.@######@%.CCCk...',
      'kk.@#######@%.......',
      'k..@########@%......',
      '...#%....%#%........',
      '...=......=.........',
      '....................'
    ], [
      '.......@............',
      '......@@...kHH......',
      '.....@@@..kHFCk.....',
      '.....@@..k@CCCCk....',
      '....@##@.k@CCCAS....',
      '....@###@k@CCCCC....',
      '...@####@%.@CCCck...',
      'kk.@#####@%.CCCck...',
      'kk.@######@%.CCCk...',
      'kk.@#######@%.......',
      'k..@########@%......',
      '...#%....%#%........',
      '....=...=...........',
      '....................'
    ]
  ]});

  /* ======================================================================
   * NPC SPRITES
   * ==================================================================== */

  /* Orven - dying mentor rider, kneeling in the rain, grey cloak */
  S.def('npc_orven', { map: {
    '@': '#cfd6d2', 'H': '#7e8a86', 'h': '#4a5450', 'F': '#cfc8b4', 'f': '#8a8268',
    'C': '#5c6862', 'c': '#39443f', 'k': '#242c29', 'M': '#39463f',
    'S': '#dee6ea', 'G': '#8a6432', 'L': '#ffb050', 'B': '#2c2620'
  }, frames: [[
    '...hHH.....',
    '..hHFHh....',
    '...hfh.....',
    '..@CCCCS...',
    '.@CCCCCGS..',
    '.@CCCCC.S..',
    '.@CCCCC.L..',
    '..CCCCC.G..',
    '..cCCCc....',
    '.ccCCcc....',
    '.B.........',
    'B..B.......'
  ]]});

  /* Marek - straw-hat lamplighter (video B's hatted wanderer) */
  S.def('npc_marek', { map: {
    '@': '#e8e2c8', 'W': '#c8be9c', 'w': '#9a8f70', 'F': '#d8c8a8', 'f': '#a08a68',
    'T': '#b08a50', 't': '#8a6438', 'D': '#6a4a28', 'B': '#3a2f22', 'P': '#8798a2',
    'L': '#ffb050'
  }, frames: [
    [
      '...WWWWW..',
      '..W@W@W@W.',
      '....fff...',
      '....fff...',
      '..TTTTTT..',
      '.TTtTTtTP.',
      '.TTTTTTTP.',
      '.TtTTtT...',
      '.TTTTTT...',
      '..T..T....',
      '..t..t....',
      '..B..B....'
    ], [
      '...WWWWW..',
      '..W@W@W@W.',
      '....fff...',
      '....fff...',
      '..TTTTTT..',
      '.TTtTTtTP.',
      '.TTTTTTTP.',
      '.TtTTtT...',
      '.TTTTTT...',
      '..T..T....',
      '..t..t....',
      '..B..B....'
    ]
  ]});

  /* Old Seli - the weaver who is losing her words */
  S.def('npc_seli', { map: {
    '@': '#cdb8d8', 'W': '#9c88b4', 'w': '#6a5880', 'F': '#d8c8b8', 'f': '#a08a78',
    'T': '#7a6880', 't': '#584860', 'B': '#3a3040', 'Y': '#e8d8a0', 'y': '#b8a468'
  }, frames: [[
    '...wwww...',
    '..wWWWWw..',
    '...fFFf...',
    '....ff....',
    '..@WWWW@..',
    '.WWYWWYWW.',
    '.wWWWWWWw.',
    '.TwWWWWwT.',
    '..TWWWWT..',
    '..tTWWtT..',
    '..t.TT.t..',
    '..B....B..'
  ]]});

  /* Pip - a child who has never seen the sun */
  S.def('npc_pip', { map: {
    '@': '#e0d8c0', 'H': '#5c7a8a', 'h': '#3a505c', 'F': '#d8c8ac', 'f': '#a09074',
    'T': '#4a6070', 't': '#32424e', 'B': '#282830', 'L': '#ffd080'
  }, frames: [
    [
      '...hHh...',
      '..hHFHh..',
      '...fFf...',
      '..@TTT@..',
      '.TTtLtTT.',
      '.TTTTTTT.',
      '.tTTTTt..',
      '..TTTT...',
      '..t..t...',
      '..B..B...'
    ], [
      '...hHh...',
      '..hHFHh..',
      '...fFf...',
      '..@TTT@..',
      '.TTtLtTT.',
      '.TTTTTTT.',
      '.tTTTTt..',
      '..TTTT...',
      '..t..t...',
      '..B..B...'
    ]
  ]});

  /* The Gardener (NPC form - hooded with faint halo, leans on staff) */
  S.def('npc_gardener', { map: {
    '@': '#fff0c0', '#': '#e0c890', '%': '#b09868', '&': '#7a6644',
    'H': '#c8a050', 'h': '#8a6c30', 'F': '#e8d8b0', 'f': '#a89868',
    'T': '#a08050', 't': '#6a5432', 'S': '#c8a060', '=': '#4a3c28', 'o': '#ffb050'
  }, frames: [[
    '.....@.@.@......',
    '...@@@@@@@@@....',
    '....@hhhhh@.....',
    '....hHFHh..S....',
    '.....hfh...S....',
    '...@TTTTT@.S....',
    '..@TTTTTTT.S....',
    '..TTToTTT..S....',
    '..TTTTTTTt.S....',
    '..tTTTTTt..S....',
    '...tTTTt...S....',
    '...tT.Tt...S....',
    '...=...=...=....'
  ]]});

  if (typeof module !== 'undefined' && module.exports) module.exports = RR;
})(typeof window !== 'undefined' ? window : globalThis);
