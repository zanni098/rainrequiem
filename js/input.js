/* ============================================================================
 * RAINREQUIEM - input.js
 * Keyboard state with edge detection + binding map.
 * ========================================================================== */
(function (root) {
  'use strict';
  var RR = root.RR = root.RR || {};

  var down = {};      // currently held
  var pressed = {};   // went down this frame (cleared each tick)

  var BINDINGS = {
    left:  ['ArrowLeft', 'KeyA'],
    right: ['ArrowRight', 'KeyD'],
    up:    ['ArrowUp', 'KeyW'],
    down:  ['ArrowDown', 'KeyS'],
    attack: ['KeyJ', 'Space'],
    dash:   ['KeyK', 'ShiftLeft', 'ShiftRight'],
    surge:  ['KeyL'],
    mount:  ['KeyH'],
    interact: ['KeyE', 'Enter'],
    pause:  ['Escape', 'KeyP'],
    toggleCrt: ['KeyC'],
    toggleRain: ['KeyR']
  };

  var codeOf = {};   // code -> action
  Object.keys(BINDINGS).forEach(function (action) {
    BINDINGS[action].forEach(function (code) { codeOf[code] = action; });
  });

  RR.Input = {
    attach: function (target) {
      var el = target || root.document;
      el.addEventListener('keydown', function (e) {
        var a = codeOf[e.code];
        if (a) {
          if (!down[a]) pressed[a] = true;
          down[a] = true;
          if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].indexOf(e.code) >= 0) {
            e.preventDefault();
          }
        }
      });
      el.addEventListener('keyup', function (e) {
        var a = codeOf[e.code];
        if (a) down[a] = false;
      });
      root.addEventListener('blur', function () { down = {}; });
    },
    held: function (action) { return !!down[action]; },
    pressed: function (action) { return !!pressed[action]; },
    endFrame: function () { pressed = {}; }
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = RR;
})(typeof window !== 'undefined' ? window : globalThis);
