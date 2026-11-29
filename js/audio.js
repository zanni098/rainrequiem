/* ============================================================================
 * RAINREQUIEM - audio.js
 * 100% procedural audio: layered rain, thunder, per-chapter ambient score
 * with a leitmotif, and combat/menu SFX. No audio files - pure WebAudio.
 * ========================================================================== */
(function (root) {
  'use strict';
  var RR = root.RR = root.RR || {};

  /* --------------------------------------------------------------- *
   * Note helpers
   * --------------------------------------------------------------- */
  function midi(n) { return 440 * Math.pow(2, (n - 69) / 12); }

  /* Rider's leitmotif (A minor, sparse & mourny): A4 C5 E5 B4 ... */
  var LEITMOTIF = [
    { note: 69, len: 1.0 }, { note: 72, len: 0.75 }, { note: 76, len: 1.25 },
    { note: 71, len: 0.75 }, { note: 74, len: 1.0 }, { note: 69, len: 1.5 },
    { note: -1, len: 1.0 },  /* rest */
    { note: 67, len: 0.75 }, { note: 71, len: 0.75 }, { note: 76, len: 1.5 },
    { note: 74, len: 1.0 }, { note: -1, len: 2.0 }
  ];

  /* Chord beds per chapter (MIDI notes, low register) */
  var CHAPTER_MUSIC = {
    road:    { root: 45, chords: [[45, 52, 57], [43, 50, 55], [45, 52, 57], [41, 48, 53]], wave: 'sine',    tempo: 7.0, bell: 0.28, detune: 4 },
    village: { root: 48, chords: [[48, 55, 60], [45, 52, 57], [50, 57, 62], [48, 55, 60]], wave: 'triangle', tempo: 5.0, bell: 0.4, detune: 3 },
    orchard: { root: 43, chords: [[43, 50, 55], [46, 53, 58], [45, 52, 57], [43, 50, 55]], wave: 'sine',    tempo: 6.0, bell: 0.5, detune: 6 },
    field:   { root: 40, chords: [[40, 47, 52], [38, 45, 50], [40, 47, 52], [36, 43, 48]], wave: 'sawtooth', tempo: 8.0, bell: 0.2, detune: 8 },
    gate:    { root: 38, chords: [[38, 45, 50], [39, 46, 51], [38, 45, 50], [33, 40, 45]], wave: 'sine',    tempo: 9.0, bell: 0.55, detune: 5 },
    boss:    { root: 36, chords: [[36, 42, 48], [37, 43, 49], [36, 42, 48], [35, 41, 47]], wave: 'sawtooth', tempo: 3.2, bell: 0.65, detune: 12 },
    title:   { root: 45, chords: [[45, 52, 57], [44, 51, 56], [45, 52, 57], [40, 47, 52]], wave: 'sine',    tempo: 8.0, bell: 0.35, detune: 4 }
  };

  function AudioEngine() {
    this.ctx = null;
    this.master = null;
    this.musicGain = null;
    this.sfxGain = null;
    this.rainGain = null;
    this.rainNodes = [];
    this.enabled = true;
    this.started = false;
    this.currentMood = null;
    this._musicTimer = 0;
    this._chordIdx = 0;
    this._motifIdx = 0;
    this._motifTimer = 2.0;
    this._thunderTimer = 6.0;
  }

  AudioEngine.prototype.init = function () {
    if (this.ctx) return;
    var AC = root.AudioContext || root.webkitAudioContext;
    if (!AC) { this.enabled = false; return; }
    var ctx = this.ctx = new AC();

    this.master = ctx.createGain();
    this.master.gain.value = 0.85;
    this.master.connect(ctx.destination);

    this.musicGain = ctx.createGain(); this.musicGain.gain.value = 0.42; this.musicGain.connect(this.master);
    this.sfxGain = ctx.createGain(); this.sfxGain.gain.value = 0.75; this.sfxGain.connect(this.master);
    this.rainGain = ctx.createGain(); this.rainGain.gain.value = 0.0; this.rainGain.connect(this.master);

    this._buildRain();
    this.started = true;
  };

  AudioEngine.prototype.resume = function () {
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  };

  /* --------------------------------------------------------------- *
   * Rain bed: two filtered noise layers + a shimmer layer
   * --------------------------------------------------------------- */
  AudioEngine.prototype._noiseBuffer = function (seconds) {
    var ctx = this.ctx;
    var len = Math.floor(ctx.sampleRate * seconds);
    var buf = ctx.createBuffer(1, len, ctx.sampleRate);
    var d = buf.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  };

  AudioEngine.prototype._buildRain = function () {
    var ctx = this.ctx, self = this;
    var buf = this._noiseBuffer(3);

    function layer(type, freq, q, gainV) {
      var src = ctx.createBufferSource();
      src.buffer = buf; src.loop = true;
      var f = ctx.createBiquadFilter();
      f.type = type; f.frequency.value = freq; f.Q.value = q;
      var g = ctx.createGain(); g.gain.value = gainV;
      src.connect(f); f.connect(g); g.connect(self.rainGain);
      src.start(0, Math.random() * 2);
      self.rainNodes.push({ src: src, gain: g });
      return g;
    }
    layer('lowpass', 900, 0.4, 0.5);    // body of the downpour
    layer('bandpass', 2600, 0.7, 0.32); // hiss / close drops
    layer('highpass', 5500, 0.5, 0.12); // fine sizzle
  };

  AudioEngine.prototype.setRain = function (intensity01) {
    if (!this.ctx) return;
    var t = this.ctx.currentTime;
    this.rainGain.gain.cancelScheduledValues(t);
    this.rainGain.gain.setTargetAtTime(0.16 + intensity01 * 0.3, t, 0.8);
  };

  /* --------------------------------------------------------------- *
   * Thunder
   * --------------------------------------------------------------- */
  AudioEngine.prototype.thunder = function (strength) {
    if (!this.ctx) return;
    var ctx = this.ctx, t = ctx.currentTime;
    var dur = 2.2 + Math.random() * 1.5;
    var src = ctx.createBufferSource();
    src.buffer = this._noiseBuffer(dur);
    var lp = ctx.createBiquadFilter(); lp.type = 'lowpass';
    lp.frequency.setValueAtTime(320 + 260 * strength, t);
    lp.frequency.exponentialRampToValueAtTime(45, t + dur);
    var g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.5 * strength, t + 0.06 + 0.2 * Math.random());
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(lp); lp.connect(g); g.connect(this.master);
    src.start(t);
    /* sub rumble */
    var osc = ctx.createOscillator(); osc.type = 'sine';
    osc.frequency.setValueAtTime(52, t);
    osc.frequency.exponentialRampToValueAtTime(28, t + dur * 0.8);
    var og = ctx.createGain();
    og.gain.setValueAtTime(0.0001, t);
    og.gain.exponentialRampToValueAtTime(0.22 * strength, t + 0.1);
    og.gain.exponentialRampToValueAtTime(0.0001, t + dur * 0.9);
    osc.connect(og); og.connect(this.master);
    osc.start(t); osc.stop(t + dur);
  };

  /* --------------------------------------------------------------- *
   * Music mood machine
   * --------------------------------------------------------------- */
  AudioEngine.prototype.setMood = function (mood) {
    if (this.currentMood === mood) return;
    this.currentMood = mood;
    this._chordIdx = 0; this._musicTimer = 0.2;
    this._motifIdx = 0; this._motifTimer = 1.5;
  };

  AudioEngine.prototype._voice = function (freq, t, dur, wave, vol, pan) {
    var ctx = this.ctx;
    var o = ctx.createOscillator(); o.type = wave; o.frequency.value = freq;
    var g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.4, dur * 0.3));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    var p = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    if (p) { p.pan.value = pan || 0; o.connect(g); g.connect(p); p.connect(this.musicGain); }
    else { o.connect(g); g.connect(this.musicGain); }
    o.start(t); o.stop(t + dur + 0.05);
    return o;
  };

  AudioEngine.prototype._bell = function (freq, t, dur, vol) {
    var ctx = this.ctx;
    var o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = freq;
    var o2 = ctx.createOscillator(); o2.type = 'sine'; o2.frequency.value = freq * 2.01;
    var g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    var g2 = ctx.createGain(); g2.gain.value = 0.18;
    o.connect(g); o2.connect(g2); g2.connect(g);
    g.connect(this.musicGain);
    o.start(t); o.stop(t + dur); o2.start(t); o2.stop(t + dur);
  };

  AudioEngine.prototype.updateMusic = function (dt) {
    if (!this.ctx || !this.currentMood || !CHAPTER_MUSIC[this.currentMood]) return;
    var m = CHAPTER_MUSIC[this.currentMood];
    var t = this.ctx.currentTime + 0.05;

    this._musicTimer -= dt;
    if (this._musicTimer <= 0) {
      var chord = m.chords[this._chordIdx % m.chords.length];
      for (var i = 0; i < chord.length; i++) {
        this._voice(midi(chord[i]) * Math.pow(2, -1), t, m.tempo * 1.05, m.wave, 0.05, (i - 1) * 0.5);
        if (m.detune) {
          this._voice(midi(chord[i]) * Math.pow(2, -1) * (1 + m.detune / 10000), t, m.tempo * 1.05, m.wave, 0.028, (1 - i) * 0.4);
        }
      }
      this._chordIdx++;
      this._musicTimer = m.tempo;
    }

    this._motifTimer -= dt;
    if (this._motifTimer <= 0) {
      var step = LEITMOTIF[this._motifIdx % LEITMOTIF.length];
      if (step.note >= 0) this._bell(midi(step.note), t, 1.8, 0.075 * (m.bell + 0.5));
      this._motifIdx++;
      this._motifTimer = step.len * (this.currentMood === 'boss' ? 0.55 : 0.9);
    }

    if (this._thunderTimer !== null) this._thunderTimer -= dt;
  };

  AudioEngine.prototype.scheduleThunder = function (minSec, maxSec) {
    var self = this;
    var wait = minSec + Math.random() * (maxSec - minSec);
    this._thunderTimer = wait;
    this._thunderPending = { min: minSec, max: maxSec };
  };

  AudioEngine.prototype.tickThunder = function (dt, flashCallback) {
    if (this._thunderPending && this._thunderTimer <= 0) {
      var s = 0.5 + Math.random() * 0.5;
      this.thunder(s);
      if (flashCallback) flashCallback(s);
      var p = this._thunderPending;
      this._thunderTimer = p.min + Math.random() * (p.max - p.min);
    }
  };

  /* --------------------------------------------------------------- *
   * SFX
   * --------------------------------------------------------------- */
  AudioEngine.prototype._sweep = function (f0, f1, dur, wave, vol) {
    if (!this.ctx) return;
    var ctx = this.ctx, t = ctx.currentTime;
    var o = ctx.createOscillator(); o.type = wave || 'sine';
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    var g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.sfxGain);
    o.start(t); o.stop(t + dur + 0.02);
  };

  AudioEngine.prototype._noiseHit = function (freq, dur, vol) {
    if (!this.ctx) return;
    var ctx = this.ctx, t = ctx.currentTime;
    var src = ctx.createBufferSource(); src.buffer = this._noiseBuffer(dur + 0.05);
    var f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 1.1;
    var g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(this.sfxGain);
    src.start(t);
  };

  AudioEngine.prototype.sfx = function (name) {
    if (!this.ctx || !this.enabled) return;
    switch (name) {
      case 'swing':   this._noiseHit(1800, 0.12, 0.22); this._sweep(700, 200, 0.1, 'sine', 0.1); break;
      case 'hit':     this._noiseHit(500, 0.1, 0.4); this._sweep(190, 60, 0.09, 'square', 0.16); break;
      case 'crit':    this._noiseHit(900, 0.16, 0.5); this._sweep(400, 90, 0.16, 'square', 0.2); this._bell(1318, this.ctx.currentTime, 0.3, 0.12); break;
      case 'hurt':    this._sweep(300, 70, 0.25, 'sawtooth', 0.3); this._noiseHit(300, 0.2, 0.3); break;
      case 'dash':    this._sweep(1400, 300, 0.14, 'sine', 0.18); this._noiseHit(4000, 0.08, 0.1); break;
      case 'surge':   this._sweep(120, 700, 0.5, 'sine', 0.4); this._noiseHit(1200, 0.5, 0.3); this._bell(880, this.ctx.currentTime, 1.0, 0.2); break;
      case 'kill':    this._noiseHit(250, 0.3, 0.35); this._sweep(220, 40, 0.3, 'triangle', 0.25); break;
      case 'levelup':
        var t = this.ctx.currentTime;
        this._bell(midi(69), t, 0.5, 0.2); this._bell(midi(76), t + 0.12, 0.6, 0.2);
        this._bell(midi(81), t + 0.24, 0.9, 0.22); break;
      case 'ember':   this._bell(midi(88), this.ctx.currentTime, 0.25, 0.1); break;
      case 'lamp':    this._bell(midi(64), this.ctx.currentTime, 0.8, 0.16); this._bell(midi(71), this.ctx.currentTime + 0.05, 0.9, 0.1); break;
      case 'talk':    this._bell(980 + Math.random() * 120, this.ctx.currentTime, 0.06, 0.08); break;
      case 'confirm': this._bell(midi(76), this.ctx.currentTime, 0.18, 0.16); break;
      case 'move':    this._bell(midi(69), this.ctx.currentTime, 0.1, 0.1); break;
      case 'deny':    this._sweep(220, 150, 0.15, 'square', 0.12); break;
      case 'gallop':  this._noiseHit(180, 0.09, 0.3); this._sweep(140, 50, 0.09, 'sine', 0.2); break;
      case 'roar':    this._sweep(180, 40, 1.1, 'sawtooth', 0.45); this._noiseHit(150, 0.9, 0.4); break;
      case 'bossdie': this._sweep(400, 30, 2.2, 'sawtooth', 0.5); this._noiseHit(200, 1.6, 0.5);
                      var tb = this.ctx.currentTime; this._bell(midi(57), tb + 0.2, 2.5, 0.3); this._bell(midi(64), tb + 0.7, 2.8, 0.25); break;
      case 'thunderClose': this.thunder(1.0); break;
      case 'chapter': this._bell(midi(57), this.ctx.currentTime, 2.2, 0.24); this._bell(midi(69), this.ctx.currentTime + 0.2, 2.6, 0.2); break;
      case 'dawn':
        var td = this.ctx.currentTime;
        [57, 61, 64, 69, 73, 76, 81].forEach(function (n, i) { this._bell(midi(n), td + i * 0.22, 2.5, 0.2); }, this); break;
      case 'hollow':  this._sweep(400, 35, 1.8, 'sine', 0.35); this._noiseHit(220, 1.4, 0.25); break;
    }
  };

  AudioEngine.prototype.setMuted = function (m) {
    if (!this.ctx) return;
    this.master.gain.setTargetAtTime(m ? 0 : 0.85, this.ctx.currentTime, 0.05);
  };

  RR.Audio = new AudioEngine();
  RR.midi = midi;

  if (typeof module !== 'undefined' && module.exports) module.exports = RR;
})(typeof window !== 'undefined' ? window : globalThis);
