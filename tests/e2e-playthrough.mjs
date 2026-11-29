/* RAINREQUIEM end-to-end playthrough - drives the real game in a browser
 * through key events: new game -> dialogue -> combat -> mount -> lantern
 * rest -> boss kills -> ending. Run: node tests/e2e-playthrough.mjs
 * (needs `python3 -m http.server 8634` from the repo root) */
import { chromium } from 'playwright';

const BASE = 'http://localhost:8634/index.html';
let failures = 0;
function check(name, cond) {
  console.log((cond ? '  PASS ' : '  FAIL ') + name);
  if (!cond) failures++;
}

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1060, height: 760 } });
const errors = [];
page.on('pageerror', e => { errors.push(String(e)); console.log('  !! PAGEERROR:', String(e).slice(0, 200)); });
page.on('console', m => { if (m.type() === 'error') { errors.push(m.text()); console.log('  !! CONSOLE:', m.text().slice(0, 200)); } });
await page.goto(BASE, { waitUntil: 'load' });
await page.waitForFunction(() => window.__rr && window.__rr.game, null, { timeout: 15000 });

const G = () => page.evaluate(() => window.__rr.game);
const advance = async (n) => {
  /* typewriter: first E completes the line, second E advances it */
  for (let i = 0; i < n; i++) {
    await page.keyboard.press('KeyE');
    await page.waitForTimeout(70);
  }
};

/* Poll game state until the predicate holds (immune to rAF throttling). */
const until = async (fn, timeout = 8000) => {
  await page.waitForFunction(fn, null, { timeout, polling: 100 });
  await page.waitForTimeout(60);
};

console.log('--- boot ---');
check('title state', (await G()).state === 'title');

console.log('--- new journey ---');
await page.keyboard.press('Enter'); // CONTINUE or NEW JOURNEY depending on save
await page.waitForTimeout(300);
let g = await G();
if (g.state === 'title') { // had a save; pick NEW JOURNEY explicitly
  const idx = g.ui.titleMenu.indexOf('NEW JOURNEY');
  for (let i = 0; i < idx; i++) { await page.keyboard.press('KeyS'); await page.waitForTimeout(60); }
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
}
g = await G();
check('play state after start', g.state === 'play');
check('chapter 0 loaded', g.chapterId === 0);
check('intro dialogue active', g.dialogue.active === true);
await advance(12);
g = await G();
check('intro dialogue finished', g.dialogue.active === false);

console.log('--- movement + trigger ---');
for (let i = 0; i < 30; i++) { await page.keyboard.down('KeyD'); await page.waitForTimeout(50); await page.keyboard.up('KeyD'); }
await page.waitForTimeout(200);
g = await G();
check('orven trigger fired', !!g.world.fired['road_orven']);
check('orven dialogue open', g.dialogue.active === true);
await advance(30);
g = await G();
check('horse granted', g.story.flags.hasHorse === true);
check('dialogue closed after orven', g.dialogue.active === false);

console.log('--- mount + combat ---');
await page.keyboard.press('KeyH');
await until(() => window.__rr.game.player.mounted === true, 3000).catch(() => {});
g = await G();
check('mounted', g.player.mounted === true);

// teleport next to a hollow and strike it (pre-fire the mid-road
// narration trigger so its dialogue cannot steal the attack input)
await page.evaluate(() => {
  const g = window.__rr.game;
  g.world.fired['road_first_rain'] = true;
  g.dialogue.active = false;
  const foe = g.enemies.find(e => e.type === 'hollow') ||
              g.enemies[0];
  if (foe) { g.player.x = foe.x - 3; g.player.y = foe.y; g.player.facing = 0; }
});
for (let i = 0; i < 6; i++) { await page.keyboard.press('KeyJ'); await page.waitForTimeout(200); }
await until(() => {
  const g = window.__rr.game;
  return g.enemies.some(e => e.hp < 26) || g.enemies.length < 10;
}).catch(() => {});
g = await G();
check('combat damaged enemies', g.enemies.some(e => e.hp < 26) || g.enemies.length < 10);

console.log('--- dash + surge ---');
await page.keyboard.press('KeyK');
await until(() => { const p = window.__rr.game.player; return p.dashCd > 0 || p.dashT > 0; }, 3000).catch(() => {});
g = await G();
check('dash cooldown engaged', g.player.dashCd > 0 || g.player.dashT > 0);
g = await page.evaluate(() => {
  const gg = window.__rr.game;
  gg.player.ember = 100;
  return true;
});
await page.keyboard.press('KeyL');
await until(() => window.__rr.game.player.ember < 100, 3000).catch(() => {});
g = await G();
check('surge spent ember', g.player.ember < 100);

console.log('--- lantern rest + save ---');
await page.evaluate(() => {
  const g = window.__rr.game;
  g.player.x = 10; g.player.y = 20; g.player.hp = 30; g.player.damp = 0.5;
  return true;
});
await page.waitForTimeout(200);
await page.keyboard.press('KeyE'); // interact prompt: rest
await until(() => { const p = window.__rr.game.player; return p.hp === p.maxHp && p.damp === 0; }, 4000).catch(() => {});
g = await G();
check('rest healed', g.player.hp === g.player.maxHp);
check('rest cleared damp', g.player.damp === 0);
const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('rainrequiem.save.v1') || 'null'));
check('game saved', !!saved && saved.v === 1);

console.log('--- level up ---');
await page.evaluate(() => {
  const g = window.__rr.game;
  g.dialogue.active = false;
  g.player.gainXp(RR.xpForLevel(1) + 1);
  return true;
});
await page.waitForTimeout(200);
g = await G();
check('level up screen', g.state === 'levelup');
await page.keyboard.press('Enter'); // VIGOR
await page.waitForTimeout(200);
g = await G();
check('level applied', g.player.stats.vigor === 1 && g.player.maxHp === 114);

console.log('--- boss: gardener ---');
await page.evaluate(() => {
  const g = window.__rr.game;
  g.nextChapter(2);
  return true;
});
await page.waitForTimeout(1200);
g = await G();
check('chapter 3 loaded', g.chapterId === 2);
await page.evaluate(() => {
  const g = window.__rr.game;
  g.player.x = 305; g.player.y = 26;
  g.world.fired['orchard_intro'] = true;
  g.story.onTrigger('orchard_boss');
  return true;
});
await page.waitForTimeout(300);
await advance(22);
g = await G();
check('gardener spawned', g.enemies.some(e => e.type === 'gardener' && e.boss));
check('arena locked', g.world.bossArena.locked === true);
await page.evaluate(() => {
  const g = window.__rr.game;
  const boss = g.enemies.find(e => e.type === 'gardener');
  RR.Entities.hurtEnemy(g, boss, 9999, false, 0, 0, false);
  return true;
});
await page.waitForTimeout(300);
await advance(16);
g = await G();
check('gardener dead flag', g.story.flags.gardenerDead === true);
check('key granted', g.story.flags.hasKey === true);

console.log('--- final boss + ending choice ---');
await page.evaluate(() => {
  const g = window.__rr.game;
  g.loadChapter(4);
  g.player.x = 216; g.player.y = 30;
  g.world.fired['gate_intro'] = true;
  g.story.onTrigger('gate_boss');
  return true;
});
await page.waitForTimeout(300);
await advance(20);
g = await G();
check('sun spawned', g.enemies.some(e => e.type === 'sun' && e.boss));
await page.evaluate(() => {
  const g = window.__rr.game;
  const sun = g.enemies.find(e => e.type === 'sun');
  RR.Entities.hurtEnemy(g, sun, 99999, false, 0, 0, false);
  return true;
});
await page.waitForTimeout(400);
await advance(6); // two narrations + one sun line
await page.waitForTimeout(150);
g = await G();
check('final choice dialogue', g.dialogue.active === true && !!g.dialogue.choices);
await page.keyboard.press('Enter'); // pick DAWN
await page.waitForTimeout(1200);
g = await G();
check('ending screen', g.state === 'ending');
check('dawn chosen', g.story.choiceMade === 'dawn');
check('save cleared after ending', await page.evaluate(() => !localStorage.getItem('rainrequiem.save.v1')));

console.log('--- death + continue ---');
await page.evaluate(() => {
  const g = window.__rr.game;
  g.startNewGame();
  return true;
});
await page.waitForTimeout(1200);
await advance(14);
await page.evaluate(() => {
  const g = window.__rr.game;
  g.dialogue.active = false;
  g.player.iFrames = 0;
  g.player.hurt(9999, 0, 0);
  return true;
});
await page.waitForTimeout(1500);
g = await G();
check('death screen', g.state === 'dead');
await until(() => window.__rr.game.ui.deathT > 1.5, 6000).catch(() => {});
await page.keyboard.press('KeyE');
await until(() => window.__rr.game.state === 'play', 8000).catch(() => {});
g = await G();
check('continued from save', g.state === 'play');

console.log('--- engine health ---');
check('no page errors', errors.length === 0);
if (errors.length) console.log(errors.slice(0, 5));

console.log(failures === 0 ? '\nE2E: ALL PASS' : '\nE2E: ' + failures + ' FAILURES');
await browser.close();
process.exit(failures === 0 ? 0 : 1);
