/* Headless capture for RAINREQUIEM screenshots/GIF.
 * Usage: node scripts/capture.mjs <scene> <seconds> <outfile.png>
 * Serves the game over http (needed for clean font/asset loading),
 * drives it with ?scene=..., waits, screenshots the canvas.
 */
import { chromium } from 'playwright';
import path from 'path';

const [, , scene, warmArg, outfile] = process.argv;
const warm = parseFloat(warmArg || '2.5');

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1060, height: 760 } });
const errors = [];
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', e => errors.push(String(e)));

const url = 'http://localhost:8634/index.html?scene=' + encodeURIComponent(scene) + '&t=' + warm;
await page.goto(url, { waitUntil: 'load' });

await page.waitForFunction(() => window.__rr && window.__rr.game && window.__rr.game.renderer, null, { timeout: 15000 });
await page.waitForTimeout(1400);

const canvas = await page.$('#game');
await canvas.screenshot({ path: outfile });

const state = await page.evaluate(() => ({
  state: window.__rr.game.state,
  chapter: window.__rr.game.chapterId,
  enemies: window.__rr.game.enemies.length,
  playerHp: window.__rr.game.player ? window.__rr.game.player.hp : null
}));

console.log(JSON.stringify({ scene, outfile, state, errors: errors.slice(0, 5) }, null, 2));
await browser.close();
