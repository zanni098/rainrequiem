/* ============================================================================
 * RAINREQUIEM - story.js
 * The full campaign script: triggers, boss beats, NPC conversations, the
 * Seli choice (Kindled flag), the Ash arc, and the three endings.
 * ========================================================================== */
(function (root) {
  'use strict';
  var RR = root.RR = root.RR || {};

  function Story(game) {
    this.game = game;
    this.flags = {
      hasHorse: false, ashWounded: false, kindled: false, seliSpoke: false,
      hasKey: false, lanternsLit: 0, dennetDead: false,
      gardenerDead: false, cavaliersDead: 0, sunDead: false,
      villageQuest: false, questNudged: false
    };
    this.choiceMade = null;
  }

  Story.prototype.say = function (lines, cb) {
    this.game.dialogue.say(lines, cb);
  };

  /* --------------------------------------------------------------- *
   * World triggers
   * --------------------------------------------------------------- */
  Story.prototype.onTrigger = function (id) {
    var g = this.game, f = this.flags;

    switch (id) {
      /* ---------------- CHAPTER 1 ---------------- */
      case 'road_orven':
        this.say([
          { narrate: 'A rider lies broken in the road. Grey cloak, Order sigil, rain pooling in his open hand.' },
          { who: 'orven', text: 'Veyra... too slow. An old man\'s luck runs out faster than his legs.' },
          { who: 'veyra', text: 'Master. The Hollow Field, is it held?' },
          { who: 'orven', text: 'Held by our sisters\' ghosts. I cut through three of them. The fourth cut back.' },
          { who: 'orven', text: 'Listen. The Lantern. Take it. Carry it to the Weeping Gate. Give the sun back its grief... or burn it. The choice belongs to whoever holds the light.' },
          { who: 'veyra', text: 'I am not leaving you here.' },
          { who: 'orven', text: 'You already are. That is what riders do. Ash is tethered by the shrine. She is yours now.' },
          { who: 'orven', text: 'Ride for Lanternreach. The lamplighter owes me a warm floor. And Veyra...' },
          { who: 'orven', text: '...do not stand still in the rain. Not for anyone. Not even me.' },
          { narrate: 'The rain closes over Orven like a ledger closing. Somewhere behind the shrine, a horse is screaming.' }
        ], function () {
          f.hasHorse = true;
          g.audio.sfx('lamp');
          g.fx.burst(g.player.x, g.player.y, 24, {
            chars: ['@', '*', 'o', '\u00b7'], colors: ['#ffdf9a', '#ffb050', '#fff4d0'],
            spMax: 10, gravity: -2, lifeMax: 1.2
          });
          g.showHint('H  \u2014  summon Ash, your horse.   L  \u2014  Lantern Surge (when the ember meter glows).');
        });
        break;

      case 'road_first_rain':
        this.say([
          { narrate: 'The rain thickens. Shapes stand in the road where the light of the Lantern dies.' },
          { narrate: 'They were villagers once. The rain has taken their names. It has not taken their hunger.' },
          { narrate: '(WASD to ride. J or SPACE to strike. K to dash through their reach.)' }
        ]);
        break;

      case 'road_miniboss':
        if (!f.dennetDead) {
          this.say([
            { narrate: 'A hollow blocks the road. Taller than the others. On its shoulder, the rain-eaten stitch of a rider\'s sigil.' },
            { who: 'veyra', text: '...Dennet?' },
            { who: 'hollowdennet', text: 'rr... rider... ride... the road... the road...' },
            { who: 'veyra', text: 'Seven save me. Dennet, it is me. It is Veyra.' },
            { who: 'hollowdennet', text: 'the road... is mine to watch... watch... watch...' }
          ], function () {
            var e = RR.Entities.spawnEnemy(g, 'firsthollow', 306, 26, { boss: false });
            e.dmg = 12; e.hp = 120; e.maxHp = 120;
            g.audio.sfx('roar');
          });
        }
        break;

      case 'road_end':
        g.nextChapter(1);
        break;

      /* ---------------- CHAPTER 2 ---------------- */
      case 'village_arrive':
        this.say([
          { narrate: 'Lanternreach. Forty lamps on stilts above the water, and warm light in every window that matters.' },
          { who: 'marek', text: 'Oi! Stranger! Lantern up, let me see a face... A rider. Seven have mercy. Haven\'t seen a red cloak in three winters.' },
          { who: 'marek', text: 'Marek. I light the lamps. What\'s left of them. You\'ll be wanting dry floor, and then you\'ll be wanting the Orchard of Doors.' },
          { who: 'veyra', text: 'Both. And directions.' },
          { who: 'marek', text: 'Floor, yes. Directions cost you: the fence-lamps along the east road have gone dark, and spawn are boiling out of the wet grass.' },
          { who: 'marek', text: 'Relight the three lamps on the fence-line and the spawn keep off the road. Do that, and the Orchard path is yours.' },
          { who: 'marek', text: 'And rider \u2014 rest at any lit lantern. The flame drinks the Damp out of you. Old riders\' trick.' }
        ], function () {
          g.showHint('Press E at a LIT lantern to rest: heals, clears Damp, saves the game.');
        });
        break;

      case 'village_fence':
        this.say([
          { narrate: 'The fence-lamps stand dark along the drowned fence-line. Something small and quick clicks in the grass.' },
          { narrate: '(Walk to each dead lamp and press E to relight it.)' }
        ]);
        break;

      case 'village_end':
        if (f.lanternsLit < 3) {
          this.say([
            { who: 'marek', text: 'The east road is still dark, rider. Three lamps. My math is old but it is not wrong.' }
          ]);
          g.player.x = 276;
        } else {
          this.say([
            { who: 'marek', text: 'Would you look at that. A lit road out of Lanternreach. First one in two winters.' },
            { who: 'marek', text: 'The Orchard lies east past the last fence. Mind the Doors \u2014 they bloom for the Gardener, and the Gardener does not share.' },
            { who: 'veyra', text: 'Thank you, lamplighter. Keep the lamps burning.' },
            { who: 'marek', text: 'It is the only thing I know how to keep.' }
          ], function () {
            g.nextChapter(2);
          });
        }
        break;

      /* ---------------- CHAPTER 3 ---------------- */
      case 'orchard_intro':
        this.say([
          { narrate: 'The Orchard of Doors. Dead trees in rows, and between them \u2014 doors. Standing open on warm light that leads nowhere.' },
          { narrate: 'The Gardener plants doors where the old sunlight still leaks through the world\'s skin. Wraiths grow in the leakage like mold on honey.' },
          { narrate: 'Find the Gardener at the orchard\'s end. He holds the Ashen Key to the Hollow Field.' }
        ]);
        break;

      case 'orchard_boss':
        (function () {
          var arena = g.world.bossArena;
          arena.locked = true;
          g.audio.setMood('boss');
          g.renderer.follow(g.player.x, g.player.y, g.world.w, g.world.h, 0, true);
          this.say([
            { narrate: 'An old figure leans on a staff between two doors. A halo of light turns slowly above his hood.' },
            { who: 'gardener', text: 'Another lantern-carrier. I have buried six of your sisters in this orchard. They would not let the light leak. They wanted it carried, saved, spent on villages the rain will take anyway.' },
            { who: 'veyra', text: 'You were a rider.' },
            { who: 'gardener', text: 'I was. Then I stood in one place too long. I planted. Roots are honest things, child. The Doors stay. The Orchard stays.' },
            { who: 'gardener', text: 'Put down the Lantern and I will show you a grave with no rain in it.' },
            { who: 'veyra', text: 'The Lantern goes to the Gate.' },
            { who: 'gardener', text: 'Then it goes through you.' }
          ], function () {
            var boss = RR.Entities.spawnEnemy(g, 'gardener', 348, 26, { boss: true });
            boss.dir = -1;
            g.activeBoss = boss;
            g.audio.sfx('roar');
            g.renderer.shake(2, 0.4);
          });
        }).bind(this)();
        break;

      case 'orchard_end':
        g.nextChapter(3);
        break;

      /* ---------------- CHAPTER 4 ---------------- */
      case 'field_intro':
        this.say([
          { narrate: 'The Hollow Field. The Order\'s last mustering ground.' },
          { narrate: 'Tall wet grass to the horizon, lightning walking the clouds, and grey riders who have forgotten which side of the war they rode on.' },
          { narrate: 'Somewhere across the field, the Pale Cavaliers keep their endless watch. Beyond them: the Gate.' }
        ], function () {
          g.showHint('Hollow Riders charge in straight lines. Dash THROUGH them, strike the flank.');
        });
        break;

      case 'field_boss':
        (function () {
          var arena = g.world.bossArena;
          arena.locked = true;
          g.audio.setMood('boss');
          this.say([
            { narrate: 'Two riders bar the road to the Gate. Their cloaks are crimson gone to ash. They wear the Order\'s sigil, rain-eaten.' },
            { who: 'cavalier', text: 'SISTER. THE GATE IS OURS. WE WATCHED. WE FORGOT WHY. ONLY THE WATCHING REMAINS.' },
            { who: 'veyra', text: 'Then rest. Both of you. I will carry it from here.' },
            { who: 'cavalier', text: 'THE WATCH DOES NOT END. IT ONLY CHANGES RIDERS.' }
          ], function () {
            var b1 = RR.Entities.spawnEnemy(g, 'cavalier', 470, 20, { boss: true });
            var b2 = RR.Entities.spawnEnemy(g, 'cavalier', 490, 32, { boss: true });
            b2.dir = -1;
            g.activeBoss = b1;
            g.audio.sfx('roar');
            g.renderer.shake(2.4, 0.5);
          });
        }).bind(this)();
        break;

      case 'field_end':
        g.nextChapter(4);
        break;

      /* ---------------- CHAPTER 5 ---------------- */
      case 'gate_intro':
        this.say([
          { narrate: 'The Weeping Gate.' },
          { narrate: 'The sky is a wall of water here. Every drop that lands on your cloak whispers names. Not yours. Not yet.' },
          { narrate: 'Wisps of taken memory drift in the ruin-field. Stone sentinels guard the old road up.' },
          { narrate: 'Above, behind the Gate, something enormous is crying.' }
        ], function () {
          g.showHint('The Damp rises fast here. Keep to the lanterns. Keep moving.');
        });
        break;

      case 'gate_boss':
        (function () {
          var arena = g.world.bossArena;
          arena.locked = true;
          g.audio.setMood('boss');
          g.renderer.flash = 0.4;
          g.renderer.flashColor = '#ffe8b0';
          this.say([
            { who: 'sun', text: 'WHO CARRIES MY LAST EMBER INTO MY PRESENCE?' },
            { who: 'veyra', text: 'Veyra. Last of the Watchriders. I have walked the drowned road to give it back.' },
            { who: 'sun', text: 'GIVE IT BACK? IT IS ALL THAT REMAINS OF ME. THE WORLD WEPT ME INTO THE SEA, AND I HAVE BEEN RETURNING THE FAVOR FOR FORTY YEARS.' },
            { who: 'veyra', text: 'The world is drowning in your grief.' },
            { who: 'sun', text: 'I KNOW. I CANNOT STOP. CHILD \u2014 THE EMBER HURTS. TAKE IT FROM ME, OR LET ME KEEP WEEPING. I AM SO TIRED OF BOTH.' },
            { narrate: 'The sun opens its eyes. The sky opens with them.' }
          ], function () {
            var boss = RR.Entities.spawnEnemy(g, 'sun', 258, 22, { boss: true });
            g.activeBoss = boss;
            g.audio.sfx('roar');
            g.renderer.shake(3, 0.7);
          });
        }).bind(this)();
        break;
    }
  };

  /* --------------------------------------------------------------- *
   * Enemy death hooks (bosses drive the story)
   * --------------------------------------------------------------- */
  Story.prototype.onEnemyDead = function (e) {
    var g = this.game, f = this.flags;

    if (e.type === 'firsthollow' && !f.dennetDead) {
      f.dennetDead = true;
      this.say([
        { narrate: 'The tall hollow folds into the grass. His cloak was crimson once. The rain has taken even that.' },
        { who: 'veyra', text: 'Ride well, Dennet. I will remember the road for both of us.' }
      ]);
    }

    if (e.type === 'gardener' && !f.gardenerDead) {
      f.gardenerDead = true;
      f.hasKey = true;
      g.activeBoss = null;
      g.world.bossArena.locked = false;
      this.say([
        { who: 'gardener', text: 'Ahh... the halo dims... listen, rider. Behind the Gate, the sun is not dead. It is MOURNING.' },
        { who: 'gardener', text: 'It drowned the world in grief and cannot stop weeping. Your sisters never understood: you cannot kill grief. You can only carry it. Or set it down.' },
        { who: 'gardener', text: 'Take the Ashen Key from my belt. The Hollow Field is beyond the last door. Go, before the orchard forgets me.' },
        { who: 'veyra', text: 'Rest now, Gardener. Your orchard will keep.' },
        { narrate: 'The doors gutter out, one by one, like candles at the end of a vigil. The last one opens onto a black field.' }
      ], function () {
        g.nextChapter(3);
      });
    }

    if (e.type === 'cavalier') {
      f.cavaliersDead++;
      if (f.cavaliersDead >= 2) {
        g.activeBoss = null;
        g.world.bossArena.locked = false;
        f.ashWounded = true;
        if (g.player.mounted) g.player.mounted = false;
        this.say([
          { narrate: 'The second Cavalier slumps in his saddle and does not rise. The watch is ended.' },
          { narrate: 'A scream cuts the rain \u2014 not human. Ash founders in the deep grass, a rider\'s edge laid open along her flank.' },
          { who: 'veyra', text: 'Ash \u2014 hold still. Hold still, girl. I can\'t... I can\'t carry you and the Lantern both.' },
          { narrate: 'She cannot. She chooses.' },
          { narrate: 'The last Watchrider walks the last mile of the drowned road on her own two feet. Ash limps behind her, refusing otherwise.' }
        ], function () {
          g.nextChapter(4);
        });
      } else {
        this.say([
          { who: 'cavalier', text: 'SISTER... WATCH... WITH ME...' },
          { narrate: 'One rider down. The other\'s gallop turns ragged with grief \u2014 and faster for it.' }
        ]);
      }
    }

    if (e.type === 'sun' && !f.sunDead) {
      f.sunDead = true;
      g.activeBoss = null;
      g.world.bossArena.locked = false;
      g.renderer.slowmo = 2.5;
      g.audio.setMood('title');
      this.finalChoice();
    }
  };

  /* --------------------------------------------------------------- *
   * THE FINAL CHOICE
   * --------------------------------------------------------------- */
  Story.prototype.finalChoice = function () {
    var g = this.game, f = this.flags;
    var choices = [
      { label: 'BURN THE GRIEF  \u2014  give the sun its ending', cb: function () { g.showEnding('dawn'); } },
      { label: 'CARRY THE LANTERN HOME  \u2014  share the weeping', cb: function () { g.showEnding('vigil'); } }
    ];
    if (g.player.damp >= 1) {
      choices.push({ label: '...let the rain take the name Veyra', cb: function () { g.showEnding('hollow'); } });
    }
    this.say([
      { narrate: 'The weeping sun lies open before you. The Lantern in your hands is suddenly very heavy, and very warm.' },
      { narrate: 'Forty years of rain balance on what you do in the next ten seconds.' },
      { who: 'sun', text: 'CHILD. MAKE IT STOP OR MAKE IT MEAN SOMETHING. PLEASE.' },
      { choices: choices }
    ]);
  };

  /* --------------------------------------------------------------- *
   * Endings
   * --------------------------------------------------------------- */
  Story.ENDING_TEXT = {
    dawn: [
      'Veyra opens the Lantern.',
      'The ember remembers being the sun.',
      '',
      'For one breath, the world is gold.',
      'The rain stops.',
      '',
      'It will not return. The seas will steam and the fields will crack; a hard, bright world will grow here, and it will not be kind.',
      'But children yet unborn will argue about the color of the sky, and lose, and laugh.',
      '',
      'In Lanternreach, an old weaver wakes at dawn with her sister\'s name in her mouth. NESSA, she calls, and a lamp lights itself.',
      'The Watchriders are finished. There is nothing left to watch.',
      '',
      'Veyra rides Ash into a morning no one alive has ever seen.',
      'The cloak is crimson again.',
      'It was always going to be this color. It only needed the light.'
    ],
    vigil: [
      'Veyra closes the Lantern.',
      '"Grieve," she tells the sun. "But share it. I will carry what I can."',
      '',
      'The rain falls softer. Not gone \u2014 spent evenly, town by town, rider by rider, the way old grief is meant to be spent.',
      'The world stays. Dim, wet, alive.',
      '',
      'There will always need to be a Watchrider now.',
      'Pip takes the cloak when Veyra\'s hands grow too old for rain. Marek\'s lamps burn for both of them.',
      '',
      'Forty years from tonight, a lantern will still be moving along the drowned road.',
      'That is enough.',
      'It has to be.'
    ],
    hollow: [
      'The rain whispers: Veyra. Watchrider. Lantern-bearer.',
      'The words run like ink in water.',
      '',
      '"V... something. Rider of... something."',
      '',
      'The Lantern tips from her hand and does not go out.',
      'Someone will find it. Someone always does.',
      '',
      'In the Hollow Field a new grey rider joins the watch, and forgets to watch.',
      'The sun weeps on, patient as rain.',
      '',
      'It is very patient, the rain.'
    ]
  };

  /* --------------------------------------------------------------- *
   * NPC interactions
   * --------------------------------------------------------------- */
  Story.prototype.onNpc = function (npc) {
    var g = this.game, f = this.flags, self = this;

    if (npc.id === 'marek') {
      if (f.lanternsLit < 3) {
        this.say([
          { who: 'marek', text: 'Three lamps on the east fence, rider. The spawn hate the light worse than a debt collector.' }
        ]);
      } else {
        this.say([
          { who: 'marek', text: 'A lit road out of Lanternreach. I could weep, if the rain would let me tell it from weather.' }
        ]);
      }
    }

    if (npc.id === 'pip') {
      this.say([
        { who: 'pip', text: 'Are you a knight? Seli says the sun drowned before I was borned. Was it big? Bigger than a lamp?' },
        { who: 'veyra', text: 'Bigger than the whole sky, little one.' },
        { who: 'pip', text: 'Prove it.' },
        { who: 'veyra', text: 'When the rain ends \u2014 if it ends \u2014 look up at noon. That will be the proof.' },
        { who: 'pip', text: 'If it doesn\'t end?' },
        { who: 'veyra', text: 'Then you tell your children a rider tried. That is also a kind of proof.' }
      ]);
    }

    if (npc.id === 'seli' && !f.seliSpoke) {
      f.seliSpoke = true;
      this.say([
        { who: 'seli', text: 'Thread the needle, rain in the river... What was I saying? Who are you?' },
        { who: 'veyra', text: 'A rider. Passing east.' },
        { who: 'seli', text: 'Seli. I wove the riders\' banners. I wove YOUR banner, little Veyra. All that red \u2014 every thread a dead rider\'s name.' },
        { who: 'seli', text: 'There was a word I kept in a lamp of its own. My sister\'s name. Bright as anything, once. The rain has washed it near out.' },
        {
          who: 'veyra',
          prompt: 'The Lantern grows warm against your ribs.',
          choices: [
            { label: 'Share a drop of lantern-light', cb: function () {
                f.kindled = true;
                g.player.ember = g.player.maxEmber;
                g.audio.sfx('lamp');
                g.fx.burst(g.player.x, g.player.y, 26, {
                  chars: ['@', '*', 'o', '\u00b7'], colors: ['#ffdf9a', '#fff4d0', '#ffb050'],
                  spMax: 11, gravity: -2, lifeMax: 1.4
                });
                self.say([
                  { narrate: 'A single ember of remembered sunlight settles on the old weaver\'s brow like a snowflake that refuses to melt.' },
                  { who: 'seli', text: '...NESSA. Nessa! Oh, little sister, I found you \u2014 I FOUND her, rider!' },
                  { who: 'seli', text: 'Your lantern gives back what the rain takes. Guard it well. Guard it angry.' },
                  { who: 'veyra', text: 'The ember is a little dimmer now. It seems a fair price.' }
                ]);
              } },
            { label: 'Keep the ember \u2014 it is not yours to spend', cb: function () {
                g.player.maxEmber += 20;
                g.player.ember = g.player.maxEmber;
                g.audio.sfx('deny');
                self.say([
                  { who: 'veyra', text: 'The ember is not mine to spend. I am only the one who carries it.' },
                  { who: 'seli', text: '...Then it will outlive us both, girl, and warm no one. Get along east. Mind the doors.' },
                  { narrate: 'The Lantern seems heavier on your hip. Or perhaps that is only the rain.' }
                ]);
              } }
          ]
        }
      ]);
    } else if (npc.id === 'seli') {
      this.say([
        { who: 'seli', text: f.kindled ? 'Nessa. Nessa, Nessa. The rain can have the rest of my days, but not that one.' : 'A word in a lamp... a word in a lamp... Go on east, rider. Mind the doors.' }
      ]);
    }
  };

  /* --------------------------------------------------------------- *
   * Prop interaction (lanterns, relight quest)
   * --------------------------------------------------------------- */
  Story.prototype.onInteract = function (propObj) {
    var g = this.game, f = this.flags, self = this;

    /* lit lantern = rest & save */
    if (propObj.interact && propObj.interact.indexOf('lantern_') === 0 && propObj.light) {
      g.restAtLantern();
      return;
    }

    /* village relight quest */
    if (propObj.interact && propObj.interact.indexOf('relight_') === 0) {
      var num = parseInt(propObj.interact.slice(7), 10);
      if (propObj.light) return; /* already lit */
      propObj.light = true;
      propObj.name = 'prop_lantern_lit';
      propObj.glow = { r: 5.5, color: '#ffb050' };
      f.lanternsLit++;
      g.audio.sfx('lamp');
      g.fx.burst(propObj.x + 2, propObj.y + 2, 16, {
        chars: ['@', '*', 'o'], colors: ['#ffdf9a', '#ffb050'], spMax: 8, gravity: -2
      });
      var spawnN = 4 + f.lanternsLit;
      this.say([
        { narrate: 'The wick catches. The spawn in the grass do not care for it \u2014 not one bit.' }
      ], function () {
        for (var i = 0; i < spawnN; i++) {
          var e = RR.Entities.spawnEnemy(g, 'gribbet',
            propObj.x + RR.lerp(-8, 8, Math.random()),
            propObj.y + RR.lerp(-5, 5, Math.random()));
          e.home = { x: e.x, y: e.y };
        }
        if (f.lanternsLit >= 3) {
          f.villageQuest = true;
          g.saveGame();
          self.say([
            { narrate: 'The third lamp takes the flame. Down the whole fence-line, light answers light like a held breath let go.' },
            { who: 'marek', text: '(from far off, a whoop) THAT\'S A ROAD! THAT\'S A ROAD OUT OF LANTERNREACH!' }
          ]);
        }
      });
      return;
    }
  };

  /* Chapter opening narrations (shown on the chapter title card settle) */
  Story.prototype.chapterIntro = function (chapterId) {
    var g = this.game;
    if (chapterId === 0) {
      this.say([
        { narrate: 'Forty years of rain.' },
        { narrate: 'The sun drowned on the night of the Long Dark, and the sky never stopped grieving. They call it the Weeping.' },
        { narrate: 'The rain falls on skin, and then on memory. Stand in it long enough, and you forget your name, your hearth, your dead. You go Hollow.' },
        { narrate: 'I am Veyra, last of the Watchriders. I carry the final ember of the drowned sun.' },
        { narrate: 'Tonight I carry it to the Weeping Gate.' }
      ]);
    }
    /* other chapters get title cards via ui; no forced dialogue */
  };

  RR.Story = Story;
  RR.Story.ENDING_TEXT = Story.ENDING_TEXT;

  if (typeof module !== 'undefined' && module.exports) module.exports = RR;
})(typeof window !== 'undefined' ? window : globalThis);
