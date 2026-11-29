#!/usr/bin/env node
/* ============================================================================
 * RAINREQUIEM v2 - terminal player
 * Runs the real engine (including the full-field vector -> ASCII pipeline)
 * in Node and prints the final glyph grid with 24-bit ANSI colors.
 * Keyboard input uses RR.Input's own bindings, so controls match the browser.
 * ========================================================================== */
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createCanvas } from '@napi-rs/canvas';

const here = path.dirname(fileURLToPath(import.meta.url));
const project = path.resolve(here, '..');
const HOLD_MS = 260;          // bridges the gap until keyboard auto-repeat kicks in
const FPS = 24;

/* ---------------- file-backed localStorage ---------------- */
const dataDir = process.env.APPDATA
  ? path.join(process.env.APPDATA, 'rainrequiem-cli')
  : path.join(os.homedir(), '.rainrequiem-cli');
fs.mkdirSync(dataDir, { recursive: true });
const storeFile = path.join(dataDir, 'storage.json');
let store = {};
try { store = JSON.parse(fs.readFileSync(storeFile, 'utf8')) || {}; } catch { /* fresh */ }
function flushStore() {
  try { fs.writeFileSync(storeFile, JSON.stringify(store)); } catch { /* read-only home */ }
}
globalThis.localStorage = {
  getItem(k) { return Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null; },
  setItem(k, v) { store[k] = String(v); flushStore(); },
  removeItem(k) { delete store[k]; flushStore(); },
  clear() { store = {}; flushStore(); }
};

/* ---------------- minimal browser shims ---------------- */
globalThis.window = globalThis;
globalThis.document = {
  addEventListener() {}, removeEventListener() {},
  createElement(tag) { return tag === 'canvas' ? createCanvas(1, 1) : {}; }
};
globalThis.addEventListener = function () {};
globalThis.removeEventListener = function () {};
globalThis.innerWidth = 110;
globalThis.innerHeight = 52;
globalThis.location = { search: '' };
globalThis.requestAnimationFrame = function () { return 0; };

/* ---------------- load the engine in its original order ---------------- */
const loadOrder = [
  'config', 'util', 'atlas', 'field', 'art', 'input', 'audio',
  'effects', 'scenes', 'world', 'entities', 'dialogue', 'story',
  'save', 'ui', 'renderer', 'main'
];
for (const name of loadOrder) {
  const url = pathToFileURL(path.join(project, 'js', name + '.js')).href;
  await import(url);
}
const RR = globalThis.RR;
const COLS = RR.COLS;
const ROWS = RR.ROWS;

const canvas = createCanvas(RR.CANVAS_W, RR.CANVAS_H);
canvas.style = { width: '', height: '' };
const game = RR.boot(canvas);

if (process.argv.includes('--new')) game.startNewGame();

/* ---------------- keyboard ---------------- */
const BINDINGS = {
  left: ['ArrowLeft', 'KeyA'], right: ['ArrowRight', 'KeyD'],
  up: ['ArrowUp', 'KeyW'], down: ['ArrowDown', 'KeyS'],
  attack: ['KeyJ', 'Space'], dash: ['KeyK', 'ShiftLeft', 'ShiftRight'],
  surge: ['KeyL'], mount: ['KeyH'], interact: ['KeyE', 'Enter'],
  pause: ['Escape', 'KeyP'], toggleCrt: ['KeyC'], toggleRain: ['KeyR']
};
const lastKeyAt = new Map();
const freshKeys = new Set();
const now = () => Date.now();

RR.Input.held = function (action) {
  const codes = BINDINGS[action] || [];
  return codes.some((code) => {
    const at = lastKeyAt.get(code);
    return at !== undefined && now() - at < HOLD_MS;
  });
};
RR.Input.pressed = function (action) {
  const codes = BINDINGS[action] || [];
  return codes.some((code) => freshKeys.has(code));
};
RR.Input.endFrame = function () { freshKeys.clear(); };

function pressCode(code) {
  lastKeyAt.set(code, now());
  freshKeys.add(code);
}
function keyToCode(ch) {
  const lower = ch.toLowerCase();
  if (lower >= 'a' && lower <= 'z') return 'Key' + lower.toUpperCase();
  if (ch === ' ') return 'Space';
  if (ch === '\r' || ch === '\n') return 'Enter';
  return null;
}

let raw = '';
function onData(buf) {
  raw += buf.toString('utf8');
  while (raw.length) {
    if (raw[0] === '\x1b' && raw.length >= 3 && raw[1] === '[') {
      const arrow = { A: 'ArrowUp', B: 'ArrowDown', C: 'ArrowRight', D: 'ArrowLeft' }[raw[2]];
      if (arrow) { pressCode(arrow); raw = raw.slice(3); continue; }
      if (raw.length < 4) break;
      raw = raw.slice(3); continue;
    }
    if (raw[0] === '\x1b' && raw.length === 1) break;
    const ch = raw[0];
    raw = raw.slice(1);
    if (ch === '\x03') { shutdown(0); return; }         // Ctrl+C
    if (ch === '\x1b') { pressCode('Escape'); continue; }
    if (ch.toLowerCase() === 'q') { shutdown(0); return; }
    if (ch >= 'A' && ch <= 'Z') pressCode('ShiftLeft');
    const code = keyToCode(ch);
    if (code) pressCode(code);
  }
}

/* ---------------- final glyph grid ---------------- */
/* After present(), RR.Field holds the exact scene luminance and colour data
 * the browser blits. Overlay cells (HUD, dialogue, particles, rain) live in
 * renderer.buf, exactly as in the field compositor. */
const RAMP = RR.Field.RAMP_CHARS;
const RAMP_N = RAMP.length;

function finalCells() {
  const dbg = RR.Field.__debug();
  const lum = dbg.cellLum;
  const data = dbg.colorData;
  const overlay = game.renderer.buf;
  const out = new Array(COLS * ROWS);
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const i = y * COLS + x;
      const ov = overlay[i];
      if (ov && ov.a !== 0) {
        out[i] = ov.a < 0.12 ? null : { ch: ov.ch, rgb: ov.rgb };
        continue;
      }
      const l = lum[i];
      if (l < 0.0035) { out[i] = null; continue; }
      const dith = (RR.hash2(x, y, 1234) - 0.5) * 1.6;
      let gi = (l * (RAMP_N - 2) + dith) | 0;
      if (gi < 1) gi = 1;
      if (gi > RAMP_N - 1) gi = RAMP_N - 1;
      const o = i * 4;
      out[i] = { ch: RAMP[gi], rgb: [data[o], data[o + 1], data[o + 2]] };
    }
  }
  return out;
}

/* ---------------- ANSI frame writer ---------------- */
let lastColor = null;
const HINT = 'WASD move   J strike   K dash   L surge   H mount   E interact   P pause   Q quit';

function drawFrame() {
  game.render();
  const cells = finalCells();
  let out = '';
  lastColor = null;
  for (let y = 0; y < ROWS; y++) {
    out += '\x1b[' + (y + 1) + ';1H';
    for (let x = 0; x < COLS; x++) {
      const cell = cells[y * COLS + x];
      if (!cell) {
        out += ' ';
        if (lastColor !== null) { out += '\x1b[39m'; lastColor = null; }
        continue;
      }
      const r = Math.max(0, Math.min(255, cell.rgb[0] | 0));
      const g = Math.max(0, Math.min(255, cell.rgb[1] | 0));
      const b = Math.max(0, Math.min(255, cell.rgb[2] | 0));
      const key = r + ',' + g + ',' + b;
      if (key !== lastColor) {
        out += '\x1b[38;2;' + r + ';' + g + ';' + b + 'm';
        lastColor = key;
      }
      out += cell.ch && cell.ch.length ? cell.ch : ' ';
    }
  }
  out += '\x1b[39m\x1b[' + (ROWS + 2) + ';1H' + HINT + '\x1b[0K';
  process.stdout.write(out);
}

/* ---------------- main loop ---------------- */
let prev = now();
let acc = 0;
let frameNo = 0;
const timer = setInterval(function () {
  const t = now();
  let dt = (t - prev) / 1000;
  prev = t;
  if (dt > RR.MAX_FRAME) dt = RR.MAX_FRAME;
  acc += dt;
  let steps = 0;
  while (acc >= RR.TICK && steps < 6) {
    game.update(RR.TICK);
    RR.Input.endFrame();
    acc -= RR.TICK;
    steps++;
  }
  if (steps && ++frameNo % Math.round(60 / FPS) === 0) drawFrame();
}, 1000 / 60);

let closing = false;
function shutdown(code) {
  if (closing) return;
  closing = true;
  clearInterval(timer);
  try { if (process.stdin.isTTY) process.stdin.setRawMode(false); process.stdin.pause(); } catch { /* noop */ }
  process.stdout.write('\x1b[0m\x1b[?25h\x1b[?1049l\x1b[2J\x1b[H');
  process.exit(code || 0);
}
process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));

if (!process.stdin.isTTY) {
  console.error('RAINREQUIEM needs an interactive terminal. Run: node cli/play.mjs');
  shutdown(1);
} else {
  process.stdout.write('\x1b[8;' + (ROWS + 4) + ';' + (COLS + 2) + 't');
  process.stdout.write('\x1b[?1049h\x1b[?25l\x1b[2J\x1b[H');
  process.stdin.setRawMode(true);
  process.stdin.resume();
  process.stdin.setEncoding('utf8');
  process.stdin.on('data', onData);
  drawFrame();
}
