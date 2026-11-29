/* Build docs/screenshots + docs/gameplay.gif for the README.
 * Drives the live game: scripted riding + combat in chapter 1, frame-by-frame
 * canvas captures, then ffmpeg assembles the GIF (palette-based).
 * Run: node scripts/make-media.mjs   (needs http.server on :8634) */
import { chromium } from 'playwright';
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'path';

const SHOTS = [
  ['title', 2.5, 'title.png'],
  ['ch1', 3, 'chapter1_road.png'],
  ['ch1_intro', 3, 'dialogue_orven.png'],
  ['ch2', 3, 'chapter2_village.png'],
  ['ch2_fence', 3, 'fence_combat.png'],
  ['ch3', 3, 'chapter3_orchard.png'],
  ['boss1', 4, 'boss_gardener.png'],
  ['ch4', 3, 'chapter4_field.png'],
  ['boss2', 3, 'boss_cavalier.png'],
  ['ch5', 3, 'chapter5_gate.png'],
  ['boss3', 3.5, 'boss_sun.png'],
  ['ending', 3, 'ending_dawn.png']
];

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1044, height: 750 } });
const errors = [];
page.on('pageerror', e => errors.push(String(e)));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });

fs.mkdirSync('docs/screenshots', { recursive: true });
fs.rmSync('/tmp/gif_frames', { recursive: true, force: true });
fs.mkdirSync('/tmp/gif_frames', { recursive: true });

/* ---- stills ---- */
for (const [scene, t, file] of SHOTS) {
  const url = 'http://localhost:8634/index.html?scene=' + scene + '&t=' + t;
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__rr && window.__rr.game, null, { timeout: 15000 });
  await page.waitForTimeout(900);
  await page.$eval('#game', el => el.style.width = el.width + 'px');
  const canvas = await page.$('#game');
  await canvas.screenshot({ path: path.join('docs/screenshots', file) });
  console.log('shot:', file);
}

/* ---- gameplay GIF: ride and fight through chapter 1 ---- */
await page.goto('http://localhost:8634/index.html?scene=ch1&t=2', { waitUntil: 'load' });
await page.waitForFunction(() => window.__rr && window.__rr.game, null, { timeout: 15000 });
await page.waitForTimeout(600);
/* pre-fire the mid-road narration so it doesn't pause the action */
await page.evaluate(() => {
  const g = window.__rr.game;
  g.world.fired['road_first_rain'] = true;
  g.player.x = 58; g.player.y = 28;
});
await page.waitForTimeout(300);

const N = 84;               // frames
const fps = 105;            // ms between frames (~9.5 fps)
let lastX = 58, stall = 0, steer = 0;
for (let i = 0; i < N; i++) {
  /* scripted action: ride right, slash, occasional dash.
   * Autopilot steers around props when stalled, tops up HP so the
   * demo never dies mid-capture. */
  await page.keyboard.down('KeyD');
  if (steer > 0) {
    await page.keyboard.down((i % 2) ? 'KeyW' : 'KeyS');
    await page.waitForTimeout(60);
    await page.keyboard.up('KeyW'); await page.keyboard.up('KeyS');
    steer--;
  }
  if (i % 5 === 0) await page.keyboard.press('KeyJ');
  if (i % 29 === 0) await page.keyboard.press('KeyK');
  await page.waitForTimeout(fps - 60);
  const st = await page.evaluate(() => ({ x: window.__rr.game.player.x, hp: window.__rr.game.player.hp }));
  if (st.hp < 70) await page.evaluate(() => { window.__rr.game.player.hp = 100; });
  if (Math.abs(st.x - lastX) < 0.8) {
    stall++;
    if (stall > 4) { steer = 4; stall = 0; await page.evaluate(() => { window.__rr.game.player.x += 5; }); }
  } else stall = 0;
  lastX = st.x;
  const canvas = await page.$('#game');
  await canvas.screenshot({ path: '/tmp/gif_frames/f' + String(i).padStart(3, '0') + '.png' });
}
await page.keyboard.up('KeyD');
console.log('captured', N, 'gif frames');

await browser.close();

/* assemble GIF */
execSync('ffmpeg -y -v error -framerate 9.5 -i /tmp/gif_frames/f%03d.png -vf "scale=696:-1:flags=lanczos,split[s0][s1];[s0]palettegen=max_colors=128:stats_mode=diff[p];[s1][p]paletteuse=dither=bayer:bayer_scale=5:diff_mode=rectangle" docs/gameplay.gif');
const size = fs.statSync('docs/gameplay.gif').size;
console.log('gif bytes:', size);
if (errors.length) { console.log('ERRORS:', errors.slice(0, 5)); process.exit(1); }
console.log('MEDIA OK');
