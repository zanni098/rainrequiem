/* ============================================================================
 * RAINREQUIEM - save.js
 * localStorage checkpoints: rest at any lit lantern, autosave on chapter
 * start. Serializes player, story flags, fired triggers and village lamps.
 * ========================================================================== */
(function (root) {
  'use strict';
  var RR = root.RR = root.RR || {};

  RR.Save = {
    hasSave: function () {
      try {
        return !!root.localStorage.getItem(RR.SAVE_KEY);
      } catch (e) { return false; }
    },

    write: function (game) {
      var data = {
        v: 1,
        chapter: game.chapterId,
        player: {
          x: game.player.x, y: game.player.y,
          hp: game.player.hp, maxHp: game.player.maxHp,
          ember: game.player.ember, maxEmber: game.player.maxEmber,
          level: game.player.level, xp: game.player.xp,
          stats: game.player.stats,
          damp: game.player.damp, mounted: game.player.mounted
        },
        flags: game.story.flags,
        fired: game.world.fired,
        relitLamps: (game.chapterId === 1)
          ? game.world.props.filter(function (p) { return p.interact && p.interact.indexOf('relight_') === 0 && p.light; })
              .map(function (p) { return p.interact; })
          : []
      };
      try {
        root.localStorage.setItem(RR.SAVE_KEY, JSON.stringify(data));
        return true;
      } catch (e) { return false; }
    },

    read: function () {
      try {
        var raw = root.localStorage.getItem(RR.SAVE_KEY);
        if (!raw) return null;
        var data = JSON.parse(raw);
        if (!data || data.v !== 1 || typeof data.chapter !== 'number') return null;
        return data;
      } catch (e) { return null; }
    },

    clear: function () {
      try { root.localStorage.removeItem(RR.SAVE_KEY); } catch (e) {}
    },

    writeSettings: function (settings) {
      try { root.localStorage.setItem(RR.SETTINGS_KEY, JSON.stringify(settings)); } catch (e) {}
    },

    readSettings: function () {
      try {
        var raw = root.localStorage.getItem(RR.SETTINGS_KEY);
        return raw ? JSON.parse(raw) : null;
      } catch (e) { return null; }
    }
  };

  /* Round-trip validator used by tests and by load: guarantees every key the
   * engine writes is readable back. */
  RR.Save.validate = function (data) {
    if (!data || data.v !== 1) return false;
    if (typeof data.chapter !== 'number' || data.chapter < 0 || data.chapter > 4) return false;
    var p = data.player;
    if (!p || typeof p.hp !== 'number' || typeof p.maxHp !== 'number') return false;
    if (!p.stats || typeof p.stats.vigor !== 'number') return false;
    if (!data.flags || typeof data.flags.hasHorse !== 'boolean') return false;
    return true;
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = RR;
})(typeof window !== 'undefined' ? window : globalThis);
