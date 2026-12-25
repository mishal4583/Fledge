// All audio is synthesized with WebAudio — zero asset bytes, gentle forest mood.
export default class AudioManager {
  constructor() { this.ctx = null; this.enabled = true; this.paused = false; this._chirpTimer = null; }
  // Each world has its own landing sound and background hush.
  setWorld(sound) {
    this.sound = sound;
    if (!this.ctx || !this.hushF) return;
    this.hushF.frequency.setTargetAtTime(sound.cutoff, this.t, 0.6);
    this.hushG.gain.setTargetAtTime(sound.gain, this.t, 0.6);
  }
  // Sound may only be produced while the context exists, YouTube audio is on, and the game is not paused.
  get live() { return !!this.ctx && this.enabled && !this.paused; }
  // YouTube mute / device audio setting: when disabled, output is hard-silenced.
  setEnabled(on) {
    this.enabled = on;
    if (!on) this.stopChirps();
    if (!this.ctx) return;
    if (on) {
      this.master.gain.value = 0.55;
      if (!this.paused) { this.ctx.resume(); this.scheduleChirp(); }
    } else { this.master.gain.value = 0; this.ctx.suspend(); }
  }
  pauseAudio() {
    // The chirp loop runs on setTimeout, independent of AudioContext state — suspending
    // the context alone silences it but doesn't stop it from still executing/scheduling
    // in the background. Pause must stop that too.
    this.paused = true;
    this.stopChirps();
    if (this.ctx) this.ctx.suspend();
  }
  resumeAudio() {
    this.paused = false;
    if (this.ctx && this.enabled) { this.ctx.resume(); this.scheduleChirp(); }
  }
  init() {
    if (!this.enabled || this.paused) return;
    // ('suspended', or on an iPhone 'interrupted', after a call)
    if (this.ctx) { if (this.ctx.state !== 'running') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.55;
    this.master.connect(this.ctx.destination);
    this.startAmbience();
  }
  get t() { return this.ctx.currentTime; }
  env(g, t0, a, d, peak) {
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(peak, t0 + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + a + d);
  }
  tone({ freq = 440, end = null, dur = 0.15, type = 'sine', vol = 0.12, delay = 0 }) {
    if (!this.live) return;
    const t0 = this.t + delay;
    const o = this.ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, t0);
    if (end) o.frequency.exponentialRampToValueAtTime(end, t0 + dur);
    const g = this.ctx.createGain();
    this.env(g, t0, 0.012, dur, vol);
    o.connect(g).connect(this.master);
    o.start(t0); o.stop(t0 + dur + 0.1);
  }
  noise({ dur = 0.2, vol = 0.1, from = 800, to = 2400, delay = 0 }) {
    if (!this.live) return;
    const t0 = this.t + delay;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass'; f.Q.value = 1.2;
    f.frequency.setValueAtTime(from, t0);
    f.frequency.exponentialRampToValueAtTime(Math.max(40, to), t0 + dur);
    const g = this.ctx.createGain();
    this.env(g, t0, 0.02, dur, vol);
    src.connect(f).connect(g).connect(this.master);
    src.start(t0); src.stop(t0 + dur + 0.1);
  }
  pop() { this.tone({ freq: 520, end: 880, dur: 0.08, type: 'triangle', vol: 0.12 }); }
  danger() { this.tone({ freq: 130, end: 80, dur: 0.12, type: 'triangle', vol: 0.16 }); }
  missed() { [392, 311.13, 233.08].forEach((f, i) => this.tone({ freq: f, end: f * 0.94, dur: 0.2, type: 'triangle', vol: 0.15, delay: 0.12 + i * 0.16 })); } // three notes down: oh no
  boing() { this.tone({ freq: 180, end: 620, dur: 0.22, type: 'sine', vol: 0.14 }); }
  bubble() { [420, 560, 760].forEach((f, i) => this.tone({ freq: f, end: f * 1.5, dur: 0.09, vol: 0.09, delay: i * 0.07 })); }
  splash() { this.noise({ dur: 0.4, vol: 0.16, from: 1800, to: 300 }); this.tone({ freq: 240, end: 90, dur: 0.22, vol: 0.12 }); }
  flap() { this.noise({ dur: 0.12, vol: 0.08, from: 1400, to: 700 }); }
  crack() { this.noise({ dur: 0.07, vol: 0.14, from: 2600, to: 900 }); this.tone({ freq: 900, end: 420, dur: 0.05, type: 'triangle', vol: 0.08 }); }
  // a shell opens: a pop, then a rising little tune with a chirp on top
  hatch() {
    this.noise({ dur: 0.16, vol: 0.14, from: 900, to: 3200 });
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this.tone({ freq: f, dur: 0.24, vol: 0.1, delay: 0.08 + i * 0.1 }));
    [0.62, 0.78].forEach((delay) => this.tone({ freq: 1900, end: 2700, dur: 0.08, vol: 0.06, delay }));
  }
  thunder() { this.noise({ dur: 0.09, vol: 0.2, from: 4200, to: 900 }); this.noise({ dur: 0.7, vol: 0.2, from: 420, to: 60 }); this.tone({ freq: 90, end: 42, dur: 0.5, type: 'triangle', vol: 0.16 }); }
  portal() { [392, 587.33, 880].forEach((f, i) => this.tone({ freq: f, end: f * 1.25, dur: 0.2, vol: 0.08, delay: i * 0.06 })); this.noise({ dur: 0.3, vol: 0.05, from: 900, to: 3000 }); }
  whoosh() { this.noise({ dur: 0.28, vol: 0.07, from: 500, to: 2200 }); }
  // Every landing sings a random solfege note — chains become little melodies.
  land() {
    const w = this.sound || { from: 300, to: 150, wave: 'triangle', pitch: 1 };
    this.noise({ dur: 0.12, vol: 0.08, from: w.from, to: w.to });
    const notes = [523.25, 587.33, 659.25, 698.46, 783.99, 880];
    const f = notes[(Math.random() * notes.length) | 0] * (0.99 + Math.random() * 0.02);
    this.tone({ freq: f * w.pitch, dur: 0.16, type: w.wave, vol: 0.12 });
  }
  milestone(streak) {
    const root = 523.25 * Math.pow(1.0595, Math.min(streak, 5));
    const n = 2 + Math.min(streak, 4);
    for (let i = 0; i < n; i++) this.tone({ freq: root * Math.pow(1.19, i), dur: 0.13, vol: 0.09, delay: 0.05 + i * 0.06 });
  }
  lucky() {
    this.tone({ freq: 660, end: 520, dur: 0.09, type: 'triangle', vol: 0.11 });
    this.tone({ freq: 880, end: 1040, dur: 0.14, vol: 0.1, delay: 0.1 });
  }
  golden() { [880, 1175, 1568].forEach((f, i) => this.tone({ freq: f, dur: 0.18, vol: 0.08, delay: i * 0.06 })); }
  fail() {
    this.tone({ freq: 330, end: 110, dur: 0.5, vol: 0.14 });
    this.noise({ dur: 0.3, vol: 0.05, from: 900, to: 200, delay: 0.05 });
  }
  chirp() {
    if (this.sound && !this.sound.chirps) return; // no birdsong on the volcano
    const b = 1400 + Math.random() * 800;
    this.tone({ freq: b, end: b * 1.6, dur: 0.07, vol: 0.045 });
    this.tone({ freq: b * 1.2, end: b * 0.9, dur: 0.09, vol: 0.035, delay: 0.11 });
  }
  startAmbience() {
    const mk = (f, vol) => {
      const o = this.ctx.createOscillator();
      o.type = 'sine'; o.frequency.value = f;
      const g = this.ctx.createGain(); g.gain.value = vol;
      o.connect(g).connect(this.master); o.start();
    };
    mk(130.8, 0.014); mk(164.8, 0.01); mk(196, 0.011); // soft Cm-ish pad
    const len = this.ctx.sampleRate * 2;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buf; src.loop = true;
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass'; f.frequency.value = this.sound ? this.sound.cutoff : 420;
    const g = this.ctx.createGain(); g.gain.value = this.sound ? this.sound.gain : 0.018;
    this.hushF = f; this.hushG = g;
    src.connect(f).connect(g).connect(this.master); src.start();
    this.scheduleChirp();
  }
  scheduleChirp() {
    if (this._chirpTimer || !this.live) return;
    this._chirpTimer = setTimeout(() => { this._chirpTimer = null; this.chirp(); this.scheduleChirp(); }, 2500 + Math.random() * 5000);
  }
  stopChirps() {
    if (this._chirpTimer) { clearTimeout(this._chirpTimer); this._chirpTimer = null; }
  }
}
