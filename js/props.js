/* ============================================================================
 * RAINREQUIEM - props.js
 * World props, dialogue portraits and the title logo pixel-font.
 * ========================================================================== */
(function (root) {
  'use strict';
  var RR = root.RR = root.RR || {};
  var S = RR.Sprites;

  /* ------------------------- PROPS ---------------------------------- */

  /* Lit lantern post - the save points of the world. */
  S.def('prop_lantern_lit', { map: {
    '@': '#ffdf9a', '#': '#ffb050', 'o': '#c88432', '+': '#8a94a8', '=': '#4c5464', 'w': '#ffeec0'
  }, frames: [
    [
      '..@#..',
      '.@#@#.',
      '.#w#@.',
      '..#@..',
      '..+...',
      '..+...',
      '..+...',
      '..+...',
      '..+...',
      '.===..'
    ], [
      '..@#..',
      '.@#w@.',
      '.#w#@.',
      '..#@..',
      '..+...',
      '..+...',
      '..+...',
      '..+...',
      '..+...',
      '.===..'
    ]
  ]});

  S.def('prop_lantern_dead', { map: {
    '+': '#5c6474', '=': '#39404e', 'x': '#2c323c'
  }, frames: [[
    '..xx..',
    '.x..x.',
    '.x..x.',
    '..xx..',
    '..+...',
    '..+...',
    '..+...',
    '..+...',
    '..+...',
    '.===..'
  ]]});

  /* Fence line segment (video B: periwinkle chain-link with posts) */
  S.def('prop_fence', { map: {
    'x': '#9aa4d8', '+': '#c8d0ec', '|': '#707aa8', 'o': '#ffb050', '-': '#707aa8'
  }, frames: [[
    '+-+-+-+',
    'x|x|x|x',
    '+-+o+-+',
    'x|x|x|x',
    '+-+-+-+'
  ]]});

  /* Dead tree (chapter 1/4) */
  S.def('prop_tree', { map: {
    '@': '#7e8e86', '#': '#5c6a62', '%': '#3e4a44', '&': '#2a342f',
    '|': '#4c5448', '=': '#333a30'
  }, frames: [
    [
      '...@#@..#....',
      '..@#%#%@%#...',
      '.@#%%%#%%%@..',
      '..#%&&&%#....',
      '...%&&&%.....',
      '....||.......',
      '....||.......',
      '...=||=......',
      '....||.......'
    ], [
      '...@#@..#....',
      '..@#%#%@%#...',
      '.@#%%%#%%%@..',
      '..#%&&&%#....',
      '...%&&&%.....',
      '....||.......',
      '....||.......',
      '...=||=......',
      '....||.......'
    ]
  ]});

  /* Orchard stump-sprout */
  S.def('prop_sprout', { map: {
    'v': '#8058c0', 'V': '#5c3a94', 'o': '#e88030', '|': '#5c4432'
  }, frames: [
    ['.v.o.v.', '...|...', '...|...'],
    ['o.v.o.v', '...|...', '...|...']
  ]});

  /* Standing stone / milestone */
  S.def('prop_stone', { map: {
    '@': '#9aa8b0', '#': '#6a7880', '%': '#4a565c', '=': '#333d42'
  }, frames: [[
    '.@#@.',
    '@###@',
    '#%#%#',
    '==%=='
  ]]});

  /* Ruin arch */
  S.def('prop_ruin', { map: {
    '@': '#8a98a0', '#': '#5f6c74', '%': '#414c52', '=': '#2c343a', 'o': '#9fe8dc'
  }, frames: [[
    '@#####@',
    '#%###%#',
    '#%o.o%#',
    '#%###%#',
    '#%###%#',
    '=%#%#%='
  ]]});

  /* Ember Door - portal from the reference videos: glowing orange interior,
   * violet cross-frame. 9 wide x 11 tall. */
  S.def('prop_door', { map: {
    '@': '#ffd070', '#': '#f09840', 'O': '#d87028', 'o': '#a84c1c',
    'V': '#8058c0', 'v': '#5c3a94', '+': '#b090e0', '=': '#3c2564'
  }, frames: [
    [
      'V=======V',
      'vOoOOOoOv',
      'vOO@#@OOv',
      'vOo###oOv',
      'v+OOOoO+v',
      'vO###oOOv',
      'vOO#@#OOv',
      'voOOOoOov',
      'V==o=o==V'
    ], [
      'V=======V',
      'vOoOOOoOv',
      'vOO#@#OOv',
      'vOo###oOv',
      'v+OOOoO+v',
      'vO#o#OOOv',
      'vOO#@#OOv',
      'voOOOoOov',
      'V==o=o==V'
    ]
  ]});

  /* Village house with lit windows */
  S.def('prop_house', { map: {
    '@': '#ffdf9a', '#': '#c88432', '=': '#8a6432', '|': '#6a7880',
    '%': '#4a565c', '-': '#333d42', '~': '#5c7a7a', 'o': '#ffb050'
  }, frames: [
    [
      '..~~~~~~~...',
      '.~~~~~~~~~..',
      '~~~~~~~~~~~.',
      '|=========|.',
      '|%%|@@@|%%|.',
      '|%%|@#@|%%|.',
      '|%%|@@@|%%|.',
      '|%|----|%|..',
      '|%|@..@|%|..',
      '-------==...'
    ], [
      '..~~~~~~~...',
      '.~~~~~~~~~..',
      '~~~~~~~~~~~.',
      '|=========|.',
      '|%%|@@@|%%|.',
      '|%%|@#@|%%|.',
      '|%%|@@@|%%|.',
      '|%|----|%|..',
      '|%|@..@|%|..',
      '-------==...'
    ]
  ]});

  /* Weaver's loom-stand for Seli */
  S.def('prop_loom', { map: {
    'Y': '#e8d8a0', 'y': '#b8a468', '|': '#8a6432', '-': '#5c4432', '+': '#8a6432'
  }, frames: [[
    'Y-Y-Y-Y',
    'y|y|y|y',
    '-+-+-+-',
    '|.....|',
    '|.....|'
  ]]});

  /* Tattered banner pole (fallen riders' shrine) */
  S.def('prop_banner', { map: {
    '@': '#d84848', 'C': '#a82424', 'c': '#701616', '|': '#6a7880', '=': '#4a565c'
  }, frames: [
    [
      '|@CCCc.',
      '|CCCCc.',
      '|CCcc..',
      '|Cc....',
      '|......',
      '|......',
      '|......',
      '=......'
    ], [
      '.@CCCc|',
      '.CCCCc|',
      '.CCcc.|',
      '.Cc...|',
      '......|',
      '......|',
      '......|',
      '......='
    ]
  ]});

  /* The Weeping Gate itself - vast dark monolith with a pale seam. */
  S.def('prop_gate', { map: {
    '@': '#9fe8dc', '#': '#6ab8ac', '%': '#42585e', '&': '#2a3a40',
    '=': '#1a262b', 'o': '#5cb8ac', ':': '#5c8a84'
  }, frames: [
    [
      '==%%%===###===%%%==',
      '=%&&&%=#@@#=%&&&%=',
      '=%&&&%=#@@#=%&&&%=',
      '=%&&&%=#oo#=%&&&%=',
      '=%&&&%=#::#=%&&&%=',
      '=%&&&&%=#oo#=&&&%=',
      '=%&&&&%=#@@#=&&&%=',
      '=%&&&&%=#@@#=&&&%=',
      '=%&&&&&%#oo#&&&&%=',
      '=%&&&&&%#@@#&&&&%=',
      '=%&&&&&%#@@#&&&&%=',
      '=%&&&&&&%#o#&&&&%=',
      '=%&&&&&&%#@#&&&&%=',
      '=%&&&&&&%#@#&&&&%=',
      '=%&&&&&&&%#%&&&&&=',
      '=================='
    ]
  ]});

  /* ------------------------- DIALOGUE PORTRAITS --------------------------
   * 26 wide x 11 tall, dense shading. Shown left of the dialogue box.
   * -------------------------------------------------------------------- */

  S.def('port_veyra', { map: {
    '@': '#d84848', 'H': '#9c1e1e', 'h': '#5c1010', 'F': '#d8d2c2', 'f': '#948a76',
    'C': '#a82424', 'c': '#701616', 'k': '#420a0a', 'M': '#3f2e2a', 'r': '#8a7460', 'x': '#2c2220'
  }, frames: [[
    '......hhhhhhhhhhhh......',
    '....hhHHHHHHHHHHhh......',
    '...hHHHHHHHHHHHHHh......',
    '..hHHHHFFFFFFFHHHh......',
    '..hHHFFF@FFFFFFFHHh.....',
    '..hHHFFFFFFFFFFFHHh.....',
    '..hHHFFfFFFFfFFFHh......',
    '...hHFFFFFFFfffFHh......',
    '...hHHFFkkkFFFHHh.......',
    '....hHHFFF..FFHHh.......',
    '.....hhHHHHHHHHhh...x...'
  ]]});

  S.def('port_orven', { map: {
    '@': '#cfd6d2', 'H': '#7e8a86', 'h': '#4a5450', 'F': '#cfc8b4', 'f': '#8a8268',
    'C': '#5c6862', 'c': '#39443f', 'k': '#242c29', 'x': '#1a201e'
  }, frames: [[
    '......hhhhhhhhhhh.......',
    '....hhHHHHHHHHHHhh......',
    '...hHHHHHHHHHHHHHh......',
    '..hHHHFFFFFFFFHHHh......',
    '..hHHFFFFFFFFFFFHHh.....',
    '..hHHFfFFFFFFfFFHHh.....',
    '..hHHFFFFFFFFFFFHHh.....',
    '...hHFFFfffFFFfFHh......',
    '...hHHFFkkkkFFHHh.......',
    '....hHHFF..FFHHh........',
    '.....hhHHHHHHHHhh...x...'
  ]]});

  S.def('port_marek', { map: {
    '@': '#e8e2c8', 'W': '#c8be9c', 'w': '#9a8f70', 'F': '#d8c8a8', 'f': '#a08a68',
    'T': '#b08a50', 't': '#8a6438', 'x': '#3a2f22'
  }, frames: [[
    '....WWWWWWWWWWWWWW......',
    '...WW@W@W@W@W@W@WW.....',
    '......FFFFFFFFFF........',
    '.....FFFFFFFFFFFF.......',
    '.....FfFFFFFFfFFF.......',
    '.....FFFFFFFFFFFF.......',
    '.....FFFffffFFFFF.......',
    '.....FFFFF..FFFFF.......',
    '......FFFFttFFFF........',
    '.......TTTTTTTT.........',
    '.......TTTttTTTT....x...'
  ]]});

  S.def('port_seli', { map: {
    '@': '#cdb8d8', 'W': '#9c88b4', 'w': '#6a5880', 'F': '#d8c8b8', 'f': '#a08a78',
    'Y': '#e8d8a0', 'x': '#3a3040'
  }, frames: [[
    '......wwwwwwwwww........',
    '....wwWWWWWWWWWWww......',
    '...wWWWWWWWWWWWWWw......',
    '..wWWWFFFFFFFFWWWw......',
    '..wWWFFFFYFFFFFWWw......',
    '..wWWFFFFFFFFFWWWw......',
    '..wWWFfFFFFFfFFWWw......',
    '...wWFFFfffFFFFWw.......',
    '...wWWFFF..FFWWWw.......',
    '....wWWFFFFFFWWww.......',
    '.....wwWWWWWWww.....x...'
  ]]});

  S.def('port_pip', { map: {
    '@': '#e0d8c0', 'H': '#5c7a8a', 'h': '#3a505c', 'F': '#d8c8ac', 'f': '#a09074',
    'T': '#4a6070', 'x': '#282830'
  }, frames: [[
    '......hhhhhhhhh.........',
    '....hhHHHHHHHHHhh.......',
    '...hHHHHHHHHHHHHh.......',
    '..hHHHFFFFFFFFHHh.......',
    '..hHHFFFF@FFFFFHHh......',
    '..hHHFFFFFFFFFHHh.......',
    '..hHHFfFFFFfFFHHh.......',
    '...hHFFFFFFffFHh........',
    '...hHHFFF..FFHHh........',
    '....hHHFFFFFHHh.........',
    '.....hhHHHHHHhh.....x...'
  ]]});

  S.def('port_gardener', { map: {
    '@': '#fff2c8', '#': '#e8d8a0', 'H': '#d8b868', 'h': '#988040', 'F': '#f0e0b8',
    'f': '#b8a478', 'o': '#ffb050', 'x': '#6a5a3a'
  }, frames: [[
    '...@..@..@@@..@..@......',
    '.@@@@@@@@@@@@@@@@@@.....',
    '....hhhhhhhhhhhhh.......',
    '...hHHHHHHHHHHHHh.......',
    '..hHHHFFFFFFFFHHh.......',
    '..hHHFFoFFFFoFFHHh......',
    '..hHHFFFFFFFFFFHHh......',
    '...hHFFFffffFFFHh.......',
    '...hHHFFF..FFHHh........',
    '....hHHFFFFFHHh.........',
    '.....hhHHHHHHhh.....x...'
  ]]});

  S.def('port_cavalier', { map: {
    '@': '#d8dce0', 'H': '#7a5a5a', 'h': '#4a3a3a', 'F': '#cfc4b4', 'f': '#9a8e7e',
    'C': '#8e6a6a', 'c': '#5f4444', 'k': '#3a2c2c', 'x': '#2e3438'
  }, frames: [[
    '......hhhhhhhhhhh.......',
    '....hhHHHHHHHHHHhh......',
    '...hHHHHHHHHHHHHHh......',
    '..hHHHFFFFFFFFHHHh......',
    '..hHHFFFFkFFFFFHHh......',
    '..hHHFFFFFFFFFFHHh......',
    '..hHHFfFFFFFfFFHHh......',
    '...hHFFFfffFFFfHh.......',
    '...hHHFFkkkkFFHHh.......',
    '....hHHFF..FFHHh........',
    '.....hhHHHHHHHHhh...x...'
  ]]});

  S.def('port_sun', { map: {
    '@': '#ffe8b0', '#': '#f8c878', '%': '#e8a850', '&': '#c07c30', 'k': '#5c3c18',
    'T': '#9fe8dc', 'O': '#fff4d0'
  }, frames: [[
    '.....@....@@@....@......',
    '...@###@#######@###@....',
    '..#%%%&&&&&&&&&&&%%%#...',
    '.#%%%&&&&&&&&&&&&&&%%%#.',
    '#%%&&kk&&&&&&&&&&kk&&%%#',
    '#%&&&kTk&&&O&&O&&kTk&&%#',
    '#%&&&kTk&&&&&&&&&kTk&&%#',
    '#%%&&kk&&&&&&&&&&kk&&%%#',
    '.#%%%&&&&kkkkkkk&&&%%%#.',
    '..#%%%&&&&k&&&k&&&&%%#..',
    '...@###@#######@###@....'
  ]]});

  /* ------------------------- TITLE LOGO ----------------------------------
   * 5-row pixel font, programmatically shaded at draw time. */
  var LOGO_FONT = {
    'A': ['.##.','#..#','####','#..#','#..#'],
    'B': ['###.','#..#','###.','#..#','###.'],
    'C': ['.###','#...','#...','#...','.###'],
    'D': ['###.','#..#','#..#','#..#','###.'],
    'E': ['####','#...','###.','#...','####'],
    'I': ['###','.#.','.#.','.#.','###'],
    'M': ['#...#','##.##','#.#.#','#...#','#...#'],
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
      return cx - x - 2;   /* trailing gap does not count */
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

  if (typeof module !== 'undefined' && module.exports) module.exports = RR;
})(typeof window !== 'undefined' ? window : globalThis);
