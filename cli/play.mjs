#!/usr/bin/env node
/* ============================================================================
 * RAINREQUIEM - terminal player
 * Runs the real game engine in Node and prints its COLS x ROWS cell buffer
 * with 24-bit ANSI colors. Keyboard input is fed into RR.Input's own
 * bindings, so the controls are identical to the browser build.
 * ========================================================================== */
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const project = path.resolve(here, '..');
const COLS = 116;
const ROWS = 50;
const HOLD_MS = 260;          // bridges the gap until keyboard auto-repeat kicks in
const FPS = 30;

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
globalThis.document = { addEventListener() {}, removeEventListener() {}, createElement() { return { getContext() { return {}; } }; } };
globalThis.addEventListener = function () {};
globalThis.removeEventListener = function () {};
globalThis.innerWidth = 120;
globalThis.innerHeight = 54;
globalThis.location = { search: '' };
globalThis.requestAnimationFrame = function () { return 0; };

/* ---------------- load the engine in its original order ---------------- */
const loadOrder = [
  'config', 'util', 'atlas', 'input', 'audio', 'sprites', 'enemies', 'props',
  'effects', 'world', 'entities', 'dialogue', 'story', 'save', 'ui', 'renderer', 'main'
];
for (const name of loadOrder) {
  const url = pathToFileURL(path.join(project, 'js', name + '.js')).href;
  await import(url);
}
const RR = globalThis.RR;

/* The fade overlay writes to the 2D context directly. We skip the actual
 * blit, but the UI still needs a harmless object it can set properties on. */
const stubCtx = {
  globalAlpha: 1, fillStyle: '', globalCompositeOperation: 'source-over', font: '',
  textAlign: '', textBaseline: '',
  fillRect() {}, fillText() {}, drawImage() {}, clearRect() {},
  createLinearGradient() { return { addColorStop() {} }; },
  createRadialGradient() { return { addColorStop() {} }; },
  createPattern() { return {}; }
};
const canvas = { width: RR.CANVAS_W, height: RR.CANVAS_H, style: {}, getContext() { return stubCtx; } };
const game = RR.boot(canvas);
/* The browser blits glyphs through Canvas2D. The terminal reads the same
 * cell buffer directly, so skip that last canvas-only step. */
game.renderer.present = function () {};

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

const LETTERS = 'wasdjklh epcr';
function keyToCode(ch) {
  const lower = ch.toLowerCase();
  if (lower >= 'a' && lower <= 'z') return 'Key' + lower.toUpperCase();
  if (ch === ' ') return 'Space';
  if (ch === '\r' || ch === '\n') return 'Enter';
  if (ch === '\x7f' || ch === '\b') return 'Backspace';
  return null;
}

let raw = '';
function onData(buf) {
  raw += buf.toString('utf8');
  while (raw.length) {
    if (raw[0] === '\x1b' && raw.length >= 3 && raw[1] === '[') {
      const arrow = { A: 'ArrowUp', B: 'ArrowDown', C: 'ArrowRight', D: 'ArrowLeft' }[raw[2]];
      if (arrow) { pressCode(arrow); raw = raw.slice(3); continue; }
      if (raw.length < 4) break;                 // wait for the rest of the sequence
      raw = raw.slice(3); continue;
    }
    if (raw[0] === '\x1b' && raw.length === 1) break;  // maybe an arrow is coming
    const ch = raw[0];
    raw = raw.slice(1);
    if (ch === '\x03') { shutdown(0); return; }   // Ctrl+C
    if (ch === '\x1b') { pressCode('Escape'); continue; }
    if (ch.toLowerCase() === 'q') { shutdown(0); return; }
    if (ch >= 'A' && ch <= 'Z') pressCode('ShiftLeft');
    const code = keyToCode(ch);
    if (code) pressCode(code);
  }
}

/* ---------------- ANSI frame writer ---------------- */
const FG = /\x1b\[38;2;(\d+);(\d+);(\d+)m/;
function rgbOf(color) {
  if (typeof color !== 'string') return null;
  const m = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.exec(color);
  if (!m) return null;
  let s = m[1];
  if (s.length === 3) s = s[0] + s[0] + s[1] + s[1] + s[2] + s[2];
  return [parseInt(s.slice(0, 2), 16), parseInt(s.slice(2, 4), 16), parseInt(s.slice(4, 6), 16)];
}

let lastColor = null;
const HINT = 'WASD move   J strike   K dash   L surge   H mount   E interact   P pause   Q quit';

function drawFrame() {
  game.render();
  const buf = game.renderer.buf;
  let out = '';
  lastColor = null;
  for (let y = 0; y < ROWS; y++) {
    out += '\x1b[' + (y + 1) + ';1H';
    for (let x = 0; x < COLS; x++) {
      const cell = buf[y * COLS + x];
      if (!cell) {
        out += ' ';
        if (lastColor !== null) { out += '\x1b[39m'; lastColor = null; }
        continue;
      }
      const rgb = rgbOf(cell.color);
      const key = rgb ? rgb.join(',') : 'default';
      if (key !== lastColor) {
        out += rgb ? '\x1b[38;2;' + rgb[0] + ';' + rgb[1] + ';' + rgb[2] + 'm' : '\x1b[39m';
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
  process.stdout.write('\x1b[8;54;120t');          // resize if the terminal supports it
  process.stdout.write('\x1b[?1049h\x1b[?25l\x1b[2J\x1b[H');
  process.stdin.setRawMode(true);
  process.stdin.resume();
  process.stdin.setEncoding('utf8');
  process.stdin.on('data', onData);
  drawFrame();
}
