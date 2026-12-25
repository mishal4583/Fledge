import { GAME_W, GAME_H, FONT, BIRDS } from '../utils/Constants.js';
import { YT } from '../utils/YTSdk.js';
import { Save } from '../utils/SaveStore.js';
import AudioManager from '../managers/AudioManager.js';
import { startRun } from '../utils/Run.js';
import { centreCamera, showsSides } from '../utils/Layout.js';

// Painted art is optional: assets/manifest.json lists what exists (written by tools/make-art.py). Each
// picture is loaded under the same key as its drawn stand-in, which then simply isn't drawn. (The later
// villains' come afterwards and are painted over theirs: see LazyScene.)

// Generates every texture procedurally — warm storybook palette, zero downloaded art.
export default class BootScene extends Phaser.Scene {
  constructor() { super('Boot'); }
  preload() {
    // Loading screen first (it is what firstFrameReady() announces), then the pictures behind it.
    this.cameras.main.setBackgroundColor('#b7c98e');
    centreCamera(this);
    this.add.text(GAME_W / 2, GAME_H / 2, 'Loading…', { fontFamily: FONT, fontSize: '36px', fontStyle: '700', color: '#3f5a2c' }).setOrigin(0.5);
    this.game.events.once(Phaser.Core.Events.POST_RENDER, () => YT.firstFrameReady());
    this.load.once('filecomplete-json-art', (key, type, data) => {
      const files = data && data.files ? data.files : [];
      const now = (f) => !f.lazy && (!f.wide || showsSides()); // a phone never fetches the wide pictures
      files.filter(now).forEach((f) => this.load.image(f.key, 'assets/' + f.file));
      this.registry.set('lazyArt', files.filter((f) => !now(f)));
    });
    this.load.json('art', 'assets/manifest.json');
    this.load.json('fx', 'assets/fx.json'); // what moves in each painting (tools/fxart.py)
  }

  create() {
    const audio = new AudioManager();
    audio.setEnabled(YT.isAudioEnabled());
    this.registry.set('audio', audio);
    this.makeSky(); this.makeSun(); this.makeFoliage();
    this.makeNest(); this.makeEggs(); this.makeBits(); this.makeFaces(); this.makeBirds(); this.makeOwl(); this.makePillar();
    this.makeJourney(); this.makeChase(); this.makeWaterfall(); this.makeThieves(); this.makeStory();

    // A late cloud load (slow SDK) must still reach the HUD.
    // (In a daily run the HUD shows today's best instead, which a late load never changes.)
    Save.onChange((best) => { if (!this.registry.get('daily')) this.registry.set('best', best); });
    const f = (document.fonts && document.fonts.load) ? document.fonts.load('800 48px "Baloo 2"').catch(() => {}) : Promise.resolve();
    // Save.init resolves when the save has loaded or after a short soft cap, so the menu is never held
    // up; a load that lands later is merged into Save.best and nothing is written before it completes.
    // A brand-new player skips the menu and lands straight in the first throw (understand-in-seconds);
    // returning players get the menu, which is where the daily run and egg colours live.
    Promise.all([f, Save.init()]).then(() => {
      this.scene.launch('Lazy');
      if (Save.isNew) startRun(this, false, 0); // straight into level 1
      else this.scene.start('Menu');
    });
  }
  tex(key, w, h, draw) {
    if (this.textures.exists(key)) return; // painted art was loaded under this name
    const t = this.textures.createCanvas(key, w, h);
    const c = t.getContext();
    c.save(); draw(c, w, h); c.restore(); // LazyScene may paint here again
    t.refresh();
  }
  rgba(hex, a) {
    const n = parseInt(hex.slice(1), 16);
    return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
  }
  blob(c, x, y, r, hex, a) {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, this.rgba(hex, a));
    g.addColorStop(1, this.rgba(hex, 0));
    c.fillStyle = g;
    c.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // Stand-ins for the Journey pictures.
  makeJourney() {
    const quill = (c, fill, edge, spine) => {
      c.translate(48, 48); c.rotate(0.7);
      c.fillStyle = fill; c.strokeStyle = edge; c.lineWidth = 5;
      c.beginPath(); c.moveTo(0, -42); c.quadraticCurveTo(26, -18, 16, 14); c.quadraticCurveTo(10, 28, 0, 30);
      c.quadraticCurveTo(-10, 28, -16, 14); c.quadraticCurveTo(-26, -18, 0, -42); c.closePath(); c.fill(); c.stroke();
      c.strokeStyle = spine; c.lineWidth = 4; c.lineCap = 'round';
      c.beginPath(); c.moveTo(0, -30); c.lineTo(0, 42); c.stroke();
      c.lineWidth = 2.5;
      [-14, -2, 10].forEach((y) => { c.beginPath(); c.moveTo(0, y + 8); c.lineTo(11, y); c.moveTo(0, y + 8); c.lineTo(-11, y); c.stroke(); });
    };
    this.tex('feather_gold', 96, 96, (c) => quill(c, '#ffd23f', '#8a4f12', '#fff3c4'));
    this.tex('feather_full', 96, 96, (c) => quill(c, '#ffd23f', '#8a4f12', '#fff3c4'));
    this.tex('feather_empty', 96, 96, (c) => quill(c, '#6d6f5e', '#3c3f30', '#9a9c8a'));
    this.tex('home_flag', 80, 140, (c) => {
      c.strokeStyle = '#7a4f22'; c.lineWidth = 9; c.lineCap = 'round';
      c.beginPath(); c.moveTo(16, 134); c.lineTo(16, 10); c.stroke();
      c.fillStyle = '#e8492f'; c.strokeStyle = '#8a2415'; c.lineWidth = 3;
      c.beginPath(); c.moveTo(20, 14); c.lineTo(74, 34); c.lineTo(20, 58); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = '#ffd23f'; c.beginPath(); c.arc(16, 10, 8, 0, Math.PI * 2); c.fill();
    });
  }
  // What the story needs beside its painted birds: the mark on the egg, cracks, hearts and a thought.
  makeStory() {
    for (let lit = 0; lit <= 8; lit++) {
      this.tex('mark' + lit, 64, 64, (c) => {
        for (let i = 0; i < 8; i++) {
          c.save(); c.translate(32, 32); c.rotate((i * Math.PI) / 4);
          c.beginPath(); c.moveTo(0, -5); c.quadraticCurveTo(9, -16, 0, -29); c.quadraticCurveTo(-9, -16, 0, -5); c.closePath();
          c.fillStyle = i < lit ? '#ffc72e' : 'rgba(120,80,50,0.28)'; c.fill();
          c.strokeStyle = i < lit ? '#a8630a' : 'rgba(90,58,34,0.6)'; c.lineWidth = 2.5; c.stroke();
          c.restore();
        }
        this.disc(c, 32, 32, 5, 5, lit ? '#fff3c4' : '#8a5f3c');
      });
    }
    const CRACKS = [
      [[20, 52, 34, 60, 42, 50, 56, 58]],
      [[12, 50, 30, 60, 42, 48, 58, 60, 74, 50], [42, 48, 48, 32]],
      [[4, 52, 18, 62, 32, 48, 46, 62, 60, 48, 76, 62, 92, 50], [32, 48, 26, 30, 36, 18], [60, 48, 66, 34], [46, 62, 42, 78]],
    ];
    CRACKS.forEach((lines, k) => this.tex('crack' + (k + 1), 96, 120, (c) => {
      c.lineJoin = 'round'; c.lineCap = 'round';
      [['rgba(255,255,255,0.75)', 7], ['#5a3a20', 3.5]].forEach(([style, w]) => {
        c.strokeStyle = style; c.lineWidth = w;
        lines.forEach((p) => { c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.stroke(); });
      });
    }));
    this.tex('tear', 64, 96, (c) => {
      const g = c.createLinearGradient(0, 10, 0, 90);
      g.addColorStop(0, '#d8f4ff'); g.addColorStop(1, '#3fa4ec');
      c.beginPath(); c.moveTo(32, 6); c.bezierCurveTo(40, 34, 58, 44, 58, 64); c.arc(32, 64, 26, 0, Math.PI); c.bezierCurveTo(6, 44, 24, 34, 32, 6); c.closePath();
      c.fillStyle = g; c.fill(); c.strokeStyle = '#ffffff'; c.lineWidth = 5; c.stroke();
      c.beginPath(); c.ellipse(22, 62, 6, 11, 0.4, 0, Math.PI * 2); c.fillStyle = 'rgba(255,255,255,0.85)'; c.fill();
    });
    this.tex('st_ask', 64, 96, (c) => { // somebody wonders
      c.font = '800 88px "Baloo 2", "Trebuchet MS", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.lineWidth = 10; c.strokeStyle = '#4a2a0c'; c.strokeText('?', 32, 52); c.fillStyle = '#ffe08a'; c.fillText('?', 32, 52);
    });
    this.tex('heart', 64, 60, (c) => {
      c.beginPath(); c.moveTo(32, 54); c.bezierCurveTo(-8, 28, 8, 2, 32, 17); c.bezierCurveTo(56, 2, 72, 28, 32, 54); c.closePath();
      c.fillStyle = '#f2526b'; c.fill(); c.strokeStyle = '#9c2340'; c.lineWidth = 4; c.stroke();
      this.disc(c, 21, 22, 6, 4, 'rgba(255,255,255,0.8)', -0.6);
    });
    this.tex('thought', 230, 200, (c) => { // a cloud, with two puffs leading down to whoever is thinking
      const puffs = [[62, 74, 46], [112, 54, 50], [168, 72, 46], [150, 104, 42], [84, 106, 44], [38, 158, 13], [20, 184, 8]];
      [['#6b5136', 4], ['#fffdf4', 0]].forEach(([style, more]) => puffs.forEach(([x, y, r]) => this.disc(c, x, y, r + more, r * 0.92 + more, style)));
    });
    this.tex('lost_meadow', 96, 120, (c) => { // until the painted one arrives
      this.disc(c, 48, 64, 42, 52, '#b4d989');
      [[24, 44, 8], [66, 30, 7], [74, 80, 9], [34, 96, 8]].forEach(([x, y, r]) => this.disc(c, x, y, r, r, '#83ab58'));
      [34, 62].forEach((x) => this.disc(c, x, 62, 5, 6, '#2b2420'));
    });
  }
  // Stand-ins for Pinch, his tricks and what he stole (art-src/chase/ replaces them).
  makeChase() {
    const face = (c, mood) => { // a raccoon's head around (0, 0), about 80 wide
      this.disc(c, -28, -26, 13, 14, '#6f6a72', -0.4); this.disc(c, 28, -26, 13, 14, '#6f6a72', 0.4);
      this.disc(c, -28, -25, 7, 8, '#e8b7a8', -0.4); this.disc(c, 28, -25, 7, 8, '#e8b7a8', 0.4);
      this.disc(c, 0, 0, 40, 34, '#8d8890');
      this.disc(c, -20, 2, 17, 12, '#3d3942', 0.35); this.disc(c, 20, 2, 17, 12, '#3d3942', -0.35);
      this.disc(c, 0, 14, 18, 14, '#f1ebe4');
      [-17, 17].forEach((x) => {
        if (mood === 'hit') {
          c.strokeStyle = '#ffffff'; c.lineWidth = 4; c.lineCap = 'round';
          c.beginPath(); c.moveTo(x - 6, -5); c.lineTo(x + 6, 7); c.moveTo(x + 6, -5); c.lineTo(x - 6, 7); c.stroke();
          return;
        }
        const r = mood === 'lunge' ? 10 : 8;
        this.disc(c, x, 1, r, r, '#ffffff'); this.disc(c, x, mood === 'win' ? 2 : -2, 4.5, 4.5, '#1d1a20');
      });
      this.disc(c, 0, 8, 6, 4.5, '#2b2730');
      c.strokeStyle = '#2b2730'; c.lineWidth = 3; c.lineCap = 'round';
      c.beginPath();
      if (mood === 'hit') c.arc(0, 24, 5, Math.PI, 0); else c.arc(0, 14, 9, 0.2, Math.PI - 0.2);
      c.stroke();
      c.strokeStyle = '#7a4a22'; c.lineWidth = 7; c.beginPath(); c.moveTo(-34, -18); c.quadraticCurveTo(0, -32, 34, -18); c.stroke();
      [-13, 13].forEach((x) => { this.disc(c, x, -26, 11, 9, '#7a4a22'); this.disc(c, x, -26, 7, 5.5, '#bfe6f2'); });
    };
    const net = (c, x, y, angle) => {
      c.save(); c.translate(x, y); c.rotate(angle);
      c.strokeStyle = '#9a6a38'; c.lineWidth = 7; c.lineCap = 'round';
      c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -62); c.stroke();
      c.fillStyle = 'rgba(255,255,255,0.55)'; c.beginPath(); c.ellipse(0, -86, 25, 27, 0, 0, Math.PI * 2); c.fill();
      c.lineWidth = 6; c.stroke();
      c.strokeStyle = 'rgba(120,110,90,0.7)'; c.lineWidth = 1.5;
      [-12, 0, 12].forEach((d) => { c.beginPath(); c.moveTo(d, -110); c.lineTo(d, -62); c.moveTo(-23, -86 + d); c.lineTo(23, -86 + d); c.stroke(); });
      c.restore();
    };
    [['pinch_fly', 'fly', 0.5], ['pinch_lunge', 'lunge', 0.12], ['pinch_hit', 'hit', 1.9], ['pinch_win', 'win', 0.25]].forEach(([key, mood, angle]) => {
      this.tex(key, 240, 320, (c) => {
        // balloon
        this.disc(c, 120, 92, 82, 86, '#c9503f');
        this.disc(c, 120, 92, 46, 86, '#f3e2bd'); this.disc(c, 120, 92, 17, 86, '#c9503f');
        c.strokeStyle = '#7c2d22'; c.lineWidth = 5; c.beginPath(); c.ellipse(120, 92, 82, 86, 0, 0, Math.PI * 2); c.stroke();
        c.fillStyle = '#e0a93a'; c.strokeStyle = '#7a4a22'; c.lineWidth = 2.5;
        c.save(); c.translate(72, 74); c.rotate(-0.2); c.fillRect(-13, -13, 26, 26); c.strokeRect(-13, -13, 26, 26); c.restore();
        c.strokeStyle = '#7a4a22'; c.lineWidth = 3;
        [[66, 154, 80, 246], [174, 154, 160, 246]].forEach(([a, b, d, e]) => { c.beginPath(); c.moveTo(a, b); c.lineTo(d, e); c.stroke(); });
        net(c, 168, 236, angle);
        c.save(); c.translate(120, 212); c.scale(0.95, 0.95); face(c, mood); c.restore();
        c.strokeStyle = '#e0a93a'; c.lineWidth = 11; c.beginPath(); c.moveTo(92, 244); c.quadraticCurveTo(120, 256, 148, 244); c.stroke();
        c.fillStyle = '#a8743c'; c.strokeStyle = '#5f3b18'; c.lineWidth = 4;
        c.beginPath(); c.moveTo(72, 250); c.lineTo(168, 250); c.lineTo(156, 314); c.lineTo(84, 314); c.closePath(); c.fill(); c.stroke();
        c.strokeStyle = '#d9a763'; c.lineWidth = 2.5;
        [268, 286, 302].forEach((y) => { c.beginPath(); c.moveTo(80, y); c.lineTo(160, y); c.stroke(); });
      });
    });
    this.tex('pinch_head', 96, 96, (c) => { c.translate(48, 54); face(c, 'fly'); });
    this.tex('hive_swing', 192, 384, (c) => {
      c.strokeStyle = '#8a5f32'; c.lineWidth = 8; c.beginPath(); c.moveTo(96, 0); c.lineTo(96, 232); c.stroke();
      [[250, 40], [276, 58], [304, 64], [332, 54], [356, 34]].forEach(([y, r], i) => {
        this.disc(c, 96, y, r, 19, i % 2 ? '#e9a92c' : '#f4c04a');
        c.strokeStyle = '#8a5412'; c.lineWidth = 3; c.beginPath(); c.ellipse(96, y, r, 19, 0, 0.1, Math.PI - 0.1); c.stroke();
      });
      this.disc(c, 96, 312, 15, 17, '#4a2a0c');
      [[38, 262], [156, 338]].forEach(([x, y]) => {
        this.disc(c, x - 4, y - 9, 8, 6, 'rgba(255,255,255,0.85)'); this.disc(c, x, y, 12, 9, '#ffd23f');
        c.fillStyle = '#3a2408'; c.fillRect(x - 4, y - 8, 4, 16); c.fillRect(x + 4, y - 7, 4, 14);
      });
    });
    const mushroom = (c, top, half) => { // same foot, higher or flatter cap
      c.fillStyle = '#f3e6c8'; c.fillRect(70, 80, 36, 44); this.disc(c, 88, 124, 22, 7, '#d9c79f');
      c.fillStyle = '#e8562f'; c.strokeStyle = '#8a2415'; c.lineWidth = 4;
      c.beginPath(); c.moveTo(88 - half, 92); c.quadraticCurveTo(88 - half, top, 88, top); c.quadraticCurveTo(88 + half, top, 88 + half, 92);
      c.quadraticCurveTo(88, 106, 88 - half, 92); c.fill(); c.stroke();
      [[0, 20, 13], [-42, 34, 10], [42, 34, 10]].forEach(([x, y, r]) => this.disc(c, 88 + x, top + y * ((92 - top) / 60), r, r * 0.72, '#fff3d8'));
      [58, 120].forEach((x) => this.triangle(c, [x - 9, 130, x, 108, x + 9, 130], '#6fa52c'));
    };
    ['', '_front'].forEach((part) => {
      this.tex('mushroom_rest' + part, 176, 136, (c) => mushroom(c, 34, 74));
      this.tex('mushroom_squash' + part, 176, 136, (c) => mushroom(c, 62, 84));
    });
    this.tex('vine', 48, 384, (c) => { c.fillStyle = '#6b7a35'; c.fillRect(20, 0, 8, 384); });
    this.tex('honey_drip', 176, 136, (c) => {
      c.fillStyle = '#f5ad1c'; c.strokeStyle = '#a8630a'; c.lineWidth = 3;
      c.beginPath(); c.moveTo(14, 46); c.quadraticCurveTo(88, 66, 162, 46);
      [[150, 84], [126, 70], [108, 106], [86, 76], [62, 98], [40, 72], [22, 82]].forEach(([x, y]) => { c.quadraticCurveTo(x + 12, y + 8, x, y); c.quadraticCurveTo(x - 8, y - 4, x - 10, 72); });
      c.closePath(); c.fill(); c.stroke();
      c.strokeStyle = 'rgba(255,245,200,0.85)'; c.lineWidth = 4; c.lineCap = 'round';
      c.beginPath(); c.moveTo(34, 58); c.quadraticCurveTo(88, 72, 126, 62); c.stroke();
    });
    this.tex('acorn_gold', 96, 96, (c) => {
      c.translate(48, 50); c.rotate(0.25);
      c.fillStyle = '#ffcf3a'; c.strokeStyle = '#8a4f12'; c.lineWidth = 4;
      c.beginPath(); c.moveTo(-25, -10); c.quadraticCurveTo(-24, 24, 0, 40); c.quadraticCurveTo(24, 24, 25, -10); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = '#b5762a'; c.beginPath(); c.ellipse(0, -14, 31, 17, 0, 0, Math.PI * 2); c.fill(); c.stroke();
      c.lineWidth = 6; c.lineCap = 'round'; c.beginPath(); c.moveTo(0, -30); c.lineTo(3, -40); c.stroke();
      this.disc(c, -10, 8, 5, 11, 'rgba(255,255,255,0.75)', 0.2);
    });
    this.tex('net_throw', 128, 128, (c) => {
      this.disc(c, 64, 64, 50, 50, 'rgba(255,250,235,0.5)');
      c.strokeStyle = 'rgba(110,90,60,0.8)'; c.lineWidth = 3;
      for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 4; c.beginPath(); c.moveTo(64 - Math.cos(a) * 50, 64 - Math.sin(a) * 50); c.lineTo(64 + Math.cos(a) * 50, 64 + Math.sin(a) * 50); c.stroke(); }
      [18, 34].forEach((r) => { c.beginPath(); c.arc(64, 64, r, 0, Math.PI * 2); c.stroke(); });
      c.strokeStyle = '#9a6a38'; c.lineWidth = 8; c.beginPath(); c.arc(64, 64, 50, 0, Math.PI * 2); c.stroke();
      [0, 1, 2, 3].forEach((i) => this.disc(c, 64 + Math.cos(i * 1.571 + 0.78) * 50, 64 + Math.sin(i * 1.571 + 0.78) * 50, 9, 9, '#d9822b'));
    });
    this.tex('cage', 160, 200, (c) => {
      c.strokeStyle = '#8a5a2b'; c.lineWidth = 8; c.lineCap = 'round';
      c.beginPath(); c.arc(80, 18, 11, 0, Math.PI * 2); c.stroke();
      [-60, -30, 0, 30, 60].forEach((d) => { c.beginPath(); c.moveTo(80, 32); c.quadraticCurveTo(80 + d * 1.1, 46, 80 + d, 96); c.lineTo(80 + d, 180); c.stroke(); });
      c.lineWidth = 10; [98, 182].forEach((y) => { c.beginPath(); c.ellipse(80, y, 62, 9, 0, 0, Math.PI * 2); c.stroke(); });
    });
    this.tex('chick_meadow', 128, 128, (c) => {
      this.disc(c, 46, 120, 11, 5, '#e08a2a'); this.disc(c, 82, 120, 11, 5, '#e08a2a');
      this.disc(c, 18, 66, 10, 19, '#7fb83a', -0.7); this.disc(c, 110, 66, 10, 19, '#7fb83a', 0.7);
      this.disc(c, 64, 70, 48, 48, '#a4d65e'); this.disc(c, 64, 86, 29, 27, '#e9f5c8');
      [46, 82].forEach((x) => { this.disc(c, x, 60, 8, 9, '#2b2420'); this.disc(c, x + 2.5, 56.5, 3, 3, '#ffffff'); });
      this.triangle(c, [55, 68, 73, 68, 64, 80], '#f0a43c');
      for (let i = 0; i < 6; i++) this.disc(c, 64 + Math.cos(i * 1.047) * 10, 18 + Math.sin(i * 1.047) * 10, 7, 7, '#ffffff');
      this.disc(c, 64, 18, 6, 6, '#ffc93a');
    });
  }
  // Stand-ins for Gulp the frog, his tongue, the bubbles and the rising water. LazyScene paints the pictures of
  // art-src/villains/ over them, so they have the same sizes.
  makeWaterfall() {
    const ink = '#1f4a2c';
    const ring = (c, x, y, rx, ry, fill, w = 5, edge = ink) => { this.disc(c, x, y, rx, ry, fill); c.strokeStyle = edge; c.lineWidth = w; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); c.stroke(); };
    const face = (c, mood) => { // his head around (0, 0), about 170 wide
      ring(c, -44, -44, 27, 27, '#6fbf4a'); ring(c, 44, -44, 27, 27, '#6fbf4a');
      ring(c, 0, 0, 84, 52, '#6fbf4a');
      this.disc(c, 0, 22, 62, 24, '#dff0a8');
      [-44, 44].forEach((x) => {
        this.disc(c, x, -44, 18, 18, '#fffbe6');
        if (mood === 'hit') {
          c.strokeStyle = ink; c.lineWidth = 5; c.lineCap = 'round';
          c.beginPath(); c.moveTo(x - 9, -53); c.lineTo(x + 9, -35); c.moveTo(x + 9, -53); c.lineTo(x - 9, -35); c.stroke();
        } else this.disc(c, x, mood === 'win' ? -40 : -50, 9, mood === 'lunge' ? 12 : 9, '#1b2a1c');
      });
      if (mood === 'fly') { // grumpy lids
        c.strokeStyle = ink; c.lineWidth = 7; c.lineCap = 'round';
        c.beginPath(); c.moveTo(-64, -66); c.lineTo(-26, -56); c.moveTo(64, -66); c.lineTo(26, -56); c.stroke();
      }
      if (mood === 'lunge') { ring(c, 0, 14, 46, 32, '#8c2f43', 5); this.disc(c, 0, 28, 28, 14, '#f58aa4'); return; }
      c.strokeStyle = ink; c.lineWidth = 6; c.lineCap = 'round'; c.beginPath();
      if (mood === 'win') c.arc(0, -8, 44, 0.35, Math.PI - 0.35); else if (mood === 'hit') { c.moveTo(-34, 16); c.quadraticCurveTo(-17, 2, 0, 16); c.quadraticCurveTo(17, 30, 34, 16); } else { c.moveTo(-50, 14); c.quadraticCurveTo(0, 2, 50, 14); }
      c.stroke();
      [-60, 60].forEach((x) => this.disc(c, x, 4, 10, 7, '#f2a0a0'));
    };
    const leaf = (c) => { this.disc(c, 0, -62, 25, 11, '#3f9a3a', -0.15); c.strokeStyle = '#2b6b2a'; c.lineWidth = 4; c.beginPath(); c.moveTo(0, -62); c.lineTo(9, -78); c.stroke(); };
    ['fly', 'lunge', 'hit', 'win'].forEach((mood) => this.tex('gulp_' + mood, 360, 301, (c) => {
      c.translate(48, 0); c.scale(0.94, 0.94);
      ring(c, 140, 288, 128, 26, '#3f9a3a', 6, '#21602a'); // the lily pad
      c.strokeStyle = '#7fcf5a'; c.lineWidth = 3;
      [-90, -45, 0, 45, 90].forEach((d) => { c.beginPath(); c.moveTo(140, 282); c.lineTo(140 + d * 1.2, 272 + (90 - Math.abs(d)) * 0.36); c.stroke(); });
      ring(c, 140, 222, 98, 66, '#5fae40');
      this.disc(c, 140, 234, 68, 48, '#dff0a8');
      [[62, 196, 11], [216, 200, 12], [74, 226, 8], [208, 232, 8]].forEach(([x, y, r]) => this.disc(c, x, y, r, r, '#3fc0b4'));
      [[58, 276], [222, 276]].forEach(([x, y]) => ring(c, x, y, 34, 14, '#6fbf4a'));
      const up = mood === 'win' ? 226 : mood === 'lunge' ? 176 : 244;
      ring(c, mood === 'win' ? 104 : 44, up, 16, 20, '#6fbf4a'); ring(c, mood === 'win' ? 176 : 236, up, 16, 20, '#6fbf4a');
      c.save(); c.translate(140, 150); if (mood === 'hit') c.rotate(0.14); face(c, mood); leaf(c); c.restore();
    }));
    this.tex('gulp_head', 128, 128, (c) => { c.translate(64, 80); c.scale(0.69, 0.69); face(c, 'win'); leaf(c); });
    this.tex('gulp_throw', 512, 128, (c) => {
      c.lineCap = 'round';
      [['#9c2c4c', 48], ['#f2708f', 36]].forEach(([style, w]) => { c.strokeStyle = style; c.lineWidth = w; c.beginPath(); c.moveTo(0, 64); c.lineTo(440, 64); c.stroke(); });
      ring(c, 452, 64, 50, 48, '#f2708f', 7, '#9c2c4c');
      this.disc(c, 438, 46, 16, 10, 'rgba(255,255,255,0.7)', -0.4);
      c.strokeStyle = 'rgba(255,255,255,0.45)'; c.lineWidth = 6; c.beginPath(); c.moveTo(0, 54); c.lineTo(390, 54); c.stroke();
    });
    this.tex('bubble', 256, 256, (c) => {
      const g = c.createRadialGradient(128, 128, 70, 128, 128, 120);
      g.addColorStop(0, 'rgba(190,240,255,0.06)'); g.addColorStop(0.8, 'rgba(170,230,255,0.3)'); g.addColorStop(1, 'rgba(255,255,255,0.75)');
      c.fillStyle = g; c.beginPath(); c.arc(128, 128, 120, 0, Math.PI * 2); c.fill();
      [['rgba(255,255,255,0.95)', 6, 0, 6.3], ['rgba(255,150,220,0.7)', 5, 0.3, 1.5], ['rgba(120,255,220,0.8)', 5, 2, 3.2], ['rgba(255,235,140,0.8)', 5, 5, 5.9]].forEach(([style, w, a, b]) => {
        c.strokeStyle = style; c.lineWidth = w; c.beginPath(); c.arc(128, 128, w === 6 ? 120 : 112, a, b); c.stroke();
      });
      this.disc(c, 82, 70, 30, 17, 'rgba(255,255,255,0.9)', -0.7); this.disc(c, 182, 186, 12, 8, 'rgba(255,255,255,0.8)', -0.7);
    });
    const crest = (x, w) => 46 + Math.sin((x / w) * Math.PI * 8) * 15 + Math.sin((x / w) * Math.PI * 4 + 1) * 9;
    [['flood', '#ffffff', '#bff4f8', '#6fe3ee', '#34b9cf', '#1f9fb8'], ['lava', '#fff0a0', '#ffd27a', '#ff8a1f', '#e04a0c', '#941c05']].forEach(([key, foam, edge, ...deep]) => this.tex(key, 1024, 320, (c, w, h) => {
      const body = (down) => { c.beginPath(); c.moveTo(0, h); for (let x = 0; x <= w; x += 8) c.lineTo(x, crest(x, w) + down); c.lineTo(w, h); c.closePath(); };
      const g = c.createLinearGradient(0, 30, 0, h);
      g.addColorStop(0, deep[0]); g.addColorStop(0.45, deep[1]); g.addColorStop(1, deep[2]);
      body(0); c.fillStyle = foam; c.fill();
      body(15); c.fillStyle = edge; c.fill();
      body(26); c.fillStyle = g; c.fill();
      for (let i = 0; i < 16; i++) this.disc(c, 32 + i * 64, crest(32 + i * 64, w) + 8, 15 + (i % 3) * 4, 11, foam);
      c.strokeStyle = 'rgba(255,255,255,0.4)'; c.lineWidth = 7; c.lineCap = 'round';
      [[90, 130, 120], [420, 170, 150], [760, 125, 110], [230, 225, 90], [600, 245, 120]].forEach(([x, y, l]) => { c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + l / 2, y - 14, x + l, y); c.stroke(); });
    }));
    // a jet that repeats downwards: of water, sand, ice or lava
    [['spout', '#8fe9f2', '#3fbfd4'], ['sand', '#f2cf86', '#c9862e'], ['icefall', '#dff2ff', '#8fc4ec'], ['lavajet', '#ffb028', '#d93a08']].forEach(([key, light, dark]) => this.tex(key, 128, 256, (c, w, h) => {
      const g = c.createLinearGradient(0, 0, w, 0);
      g.addColorStop(0, 'rgba(255,255,255,0.75)'); g.addColorStop(0.25, light); g.addColorStop(0.7, dark); g.addColorStop(1, 'rgba(255,255,255,0.75)');
      c.fillStyle = g; c.fillRect(8, 0, w - 16, h);
      c.strokeStyle = 'rgba(255,255,255,0.75)'; c.lineWidth = 6; c.lineCap = 'round';
      [[34, 20, 96], [62, 120, 90], [90, 40, 70], [48, 176, 56], [80, 150, 70]].forEach(([x, y, l]) => { c.beginPath(); c.moveTo(x, y); c.lineTo(x, y + l); c.stroke(); });
    }));
  }
  // Plain stand-ins for the thieves of the later worlds and what they throw (painted over like Gulp's), and the
  // obstacles that have no painted picture yet.
  makeThieves() {
    [['dusty', 449, '#e8a860', '#fff0d0'], ['grumble', 448, '#a9cdf0', '#eef7ff'], ['sizzle', 381, '#4a3a3c', '#e8b088'], ['snatch', 350, '#2c3350', '#f4f2ea'], ['rumble', 432, '#5a5258', '#ecd0b8'], ['murk', 384, '#4a3a94', '#b8a0f0']].forEach(([id, h, body, belly]) => {
      const eyes = (c, x, y, r, mood) => [-1, 1].forEach((s) => {
        this.disc(c, x + s * r * 1.25, y, r, r, '#ffffff');
        this.disc(c, x + s * r * 1.25, y - (mood === 'win' ? -r * 0.2 : r * 0.3), r * 0.5, mood === 'hit' ? r * 0.15 : r * 0.5, '#1b1b22');
      });
      ['fly', 'lunge', 'hit', 'win'].forEach((mood) => this.tex(`${id}_${mood}`, 360, h, (c) => {
        this.disc(c, 180, h - 34, 150, 30, 'rgba(90,60,40,0.8)');
        this.disc(c, 180, h * 0.66, 112, h * 0.27, body); this.disc(c, 180, h * 0.7, 70, h * 0.2, belly);
        this.disc(c, 180, h * 0.32, 96, h * 0.22, body);
        const up = mood === 'lunge' ? h * 0.2 : h * 0.62;
        this.disc(c, 62, up, 24, 28, body); this.disc(c, 298, up, 24, 28, body);
        eyes(c, 180, h * 0.29, 26, mood);
        this.disc(c, 180, h * 0.42, mood === 'lunge' ? 30 : 22, mood === 'lunge' ? 18 : 6, '#7a2f3a');
      }));
      this.tex(id + '_head', 128, 128, (c) => { this.disc(c, 64, 64, 58, 54, body); eyes(c, 64, 54, 17, 'fly'); this.disc(c, 64, 92, 20, 6, '#7a2f3a'); });
    });
    [['dusty', '#4f9a3c'], ['grumble', '#f2f8ff'], ['sizzle', '#ff7a1a'], ['snatch', '#8a9a3a'], ['rumble', '#ffd23f'], ['murk', '#6a4fc0']].forEach(([id, fill]) => this.tex(id + '_throw', 176, 176, (c) => {
      this.disc(c, 88, 88, 80, 80, 'rgba(60,40,30,0.55)'); this.disc(c, 88, 88, 73, 73, fill); this.disc(c, 64, 60, 22, 14, 'rgba(255,255,255,0.6)', -0.6);
    }));
    // a whirl of sand: bands that get narrower towards the foot
    this.tex('sand_whirl', 192, 288, (c) => {
      for (let i = 0; i < 9; i++) {
        const u = i / 8, y = 34 + u * 226, r = 88 - u * 66, x = 96 + Math.sin(i * 1.9) * 9;
        this.disc(c, x, y, r, 19 - u * 7, i % 2 ? 'rgba(214,150,66,0.8)' : 'rgba(244,200,112,0.85)');
        c.strokeStyle = 'rgba(255,242,196,0.9)'; c.lineWidth = 4; c.lineCap = 'round';
        c.beginPath(); c.ellipse(x, y, r * 0.9, 14 - u * 5, 0, 0.3, 2.5); c.stroke();
      }
    });
    this.tex('snow_cliff', 192, 128, (c) => { this.disc(c, 96, 78, 78, 44, '#6f98cc'); this.disc(c, 96, 44, 92, 28, '#ffffff'); });
    this.tex('cloud_mark', 160, 128, (c) => { [[48, 76, 42], [112, 76, 42], [80, 54, 46], [80, 84, 50]].forEach(([x, y, r]) => this.disc(c, x, y, r, r * 0.8, '#5d5f70')); this.disc(c, 80, 84, 24, 14, '#d8b070'); });
    this.tex('portal', 256, 256, (c) => {
      for (const [w, col] of [[26, '#1f6f6a'], [14, '#59c8a8']]) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.arc(128, 128, 108, 0, Math.PI * 2); c.stroke(); }
      for (let i = 0; i < 12; i++) this.disc(c, 128 + Math.cos(i * 0.5236) * 108, 128 + Math.sin(i * 0.5236) * 108, 11, 11, i % 3 ? '#b08af0' : '#ffe9a8');
    });
    [['lantern_flower', '#8a3f86', null], ['lantern_open', '#d8708a', '#ffe27a']].forEach(([key, bell, light]) => this.tex(key, 128, 160, (c) => {
      c.strokeStyle = '#3f7a4a'; c.lineWidth = 9; c.lineCap = 'round';
      c.beginPath(); c.moveTo(24, 156); c.bezierCurveTo(0, 70, 20, 8, 78, 26); c.stroke();
      this.disc(c, 78, 64, light ? 44 : 34, 40, bell);
      if (light) this.disc(c, 78, 84, 28, 22, light);
    }));
    ['', '_front'].forEach((part) => this.tex('steam_vent' + part, 176, 136, (c) => {
      if (part) { c.beginPath(); c.rect(0, 56, 176, 80); c.clip(); }
      this.disc(c, 88, 88, 84, 46, '#5a4d50'); if (!part) this.disc(c, 88, 52, 32, 10, '#ff9a2a');
    }));
    this.tex('murk_small', 160, 160, (c) => {
      [-1, 1].forEach((k) => { this.disc(c, 80 + k * 42, 70, 36, 30, '#7a62c8', k * 0.4); this.disc(c, 80 + k * 32, 108, 24, 18, '#5a46a0'); this.disc(c, 80 + k * 14, 66, 10, 12, '#ffffff'); this.disc(c, 80 + k * 13, 67, 5, 6, '#1b1b22'); });
      this.disc(c, 80, 96, 26, 34, '#4a3a94');
    });
    // darkness with a hole in the middle (drawn very large)
    this.tex('dark_hole', 512, 512, (c) => {
      const g = c.createRadialGradient(256, 256, 13, 256, 256, 46);
      g.addColorStop(0, 'rgba(12,8,38,0)'); g.addColorStop(0.45, 'rgba(12,8,38,0.45)'); g.addColorStop(1, 'rgba(12,8,38,1)');
      c.fillStyle = g; c.fillRect(0, 0, 512, 512);
    });
    // ice over the front of a nest, whole and cracked (the nest's own size and place)
    [['ice_block', []], ['ice_block_cracked', [[[60, 50], [74, 76], [62, 96], [78, 122]], [[118, 48], [104, 70], [120, 88], [110, 118]], [[74, 76], [104, 70]]]]].forEach(([key, cracks]) => this.tex(key, 176, 136, (c) => {
      const g = c.createLinearGradient(0, 36, 0, 132);
      g.addColorStop(0, 'rgba(236,250,255,0.94)'); g.addColorStop(0.5, 'rgba(160,214,246,0.8)'); g.addColorStop(1, 'rgba(96,170,226,0.86)');
      c.beginPath(); [[10, 52], [34, 40], [62, 47], [90, 38], [120, 46], [146, 40], [166, 54], [158, 94], [128, 126], [88, 132], [48, 126], [18, 94]].forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath();
      c.fillStyle = g; c.fill(); c.strokeStyle = '#5fa6da'; c.lineWidth = 4; c.lineJoin = 'round'; c.stroke();
      c.strokeStyle = 'rgba(255,255,255,0.9)'; c.lineWidth = 5; c.lineCap = 'round';
      [[[30, 62], [46, 54]], [[34, 80], [64, 60]], [[128, 108], [144, 86]]].forEach(([a, b]) => { c.beginPath(); c.moveTo(...a); c.lineTo(...b); c.stroke(); });
      for (const [style, w] of [['#3f83bd', 7], ['#ffffff', 4]]) {
        c.strokeStyle = style; c.lineWidth = w;
        cracks.forEach((l) => { c.beginPath(); l.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke(); });
      }
    }));
    // what gives a false nest away: the magpie's buttons and one of his feathers
    this.tex('fake_mark', 176, 136, (c) => {
      c.save(); c.translate(134, 40); c.rotate(0.5);
      this.disc(c, 0, -8, 11, 38, '#1c2136'); this.disc(c, 1, -14, 7, 29, '#3f6fd0'); this.disc(c, -2, -28, 4, 12, '#ffffff');
      c.restore();
      [[52, 88, 19, '#d8372c', '#8c1c16'], [98, 100, 17, '#f2b632', '#9a6510']].forEach(([x, y, r, fill, edge]) => {
        this.disc(c, x, y, r + 3, r + 3, edge); this.disc(c, x, y, r, r, fill); this.disc(c, x - 5, y - 8, 7, 4, 'rgba(255,255,255,0.75)', -0.5);
        [[-4, -4], [4, -4], [-4, 4], [4, 4]].forEach(([a, b]) => this.disc(c, x + a, y + b, 2.6, 2.6, edge));
      });
    });
  }
  makeSky() {
    this.tex('sky', GAME_W, GAME_H, (c, w, h) => {
      const g = c.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#f8e8c4'); g.addColorStop(0.35, '#e6e0ab');
      g.addColorStop(0.7, '#b7c98e'); g.addColorStop(1, '#93b076');
      c.fillStyle = g; c.fillRect(0, 0, w, h);
    });
  }
  makeSun() {
    this.tex('sun', 360, 360, (c) => this.blob(c, 180, 180, 175, '#fff4e6', 0.9));
  }
  makeFoliage() {
    // Blobs drawn at y-h, y, y+h so the tileSprite wraps seamlessly.
    const layer = (key, colors, alpha, rMin, rMax, count, branches) => {
      this.tex(key, GAME_W, GAME_H, (c, w, h) => {
        for (let i = 0; i < count; i++) {
          const x = Math.random() * w, y = Math.random() * h;
          const r = rMin + Math.random() * (rMax - rMin);
          const col = colors[(Math.random() * colors.length) | 0];
          for (const dy of [-h, 0, h]) this.blob(c, x, y + dy, r, col, alpha * (0.7 + Math.random() * 0.5));
        }
        if (branches) {
          c.lineCap = 'round';
          c.shadowColor = 'rgba(90,66,42,0.4)'; c.shadowBlur = 6;
          for (let i = 0; i < 4; i++) {
            const y0 = 260 + Math.random() * 760;
            c.strokeStyle = 'rgba(126,90,58,0.42)';
            c.lineWidth = 10 + Math.random() * 10;
            c.beginPath();
            c.moveTo(-60, y0);
            c.quadraticCurveTo(w * (0.3 + Math.random() * 0.4), y0 + (Math.random() * 280 - 140), w + 60, y0 + (Math.random() * 160 - 80));
            c.stroke();
          }
          c.shadowBlur = 0;
        }
      });
    };
    layer('foliage2', ['#dde3ad', '#d0da9d', '#c2d291'], 0.5, 90, 190, 26, false);
    layer('foliage1', ['#9dbd7a', '#8cae6b', '#7ca05f'], 0.55, 60, 150, 30, true);
  }
  // Stand-in for the painted pillars at the sides of a wide screen: a pale trunk that each world tints.
  // Every wave repeats a whole number of times over the height, so it stacks without a seam.
  makePillar() {
    this.tex('pillar', 200, 640, (c, w, h) => {
      const wave = (y, n, a, p) => Math.sin((y / h) * Math.PI * 2 * n + p) * a;
      const strip = (x, amp, n, p, style, width) => {
        c.strokeStyle = style; c.lineWidth = width; c.lineCap = 'round';
        c.beginPath();
        for (let y = -16; y <= h + 16; y += 8) c.lineTo(x + wave(y, n, amp, p), y);
        c.stroke();
      };
      const g = c.createLinearGradient(20, 0, 190, 0);
      g.addColorStop(0, '#b9b2a8'); g.addColorStop(0.55, '#f4efe6'); g.addColorStop(1, '#cfc8bc');
      c.fillStyle = g;
      c.beginPath();
      for (let y = 0; y <= h; y += 8) c.lineTo(188 + wave(y, 3, 6, 0), y);
      for (let y = h; y >= 0; y -= 8) c.lineTo(18 + wave(y, 2, 9, 1), y);
      c.fill();
      [[46, 5, 2, 0], [74, 7, 3, 2], [104, 6, 2, 4], [132, 8, 3, 1], [160, 5, 2, 5]].forEach(([x, a, n, p]) => {
        strip(x, a, n, p, 'rgba(70,60,50,0.34)', 7);
        strip(x + 7, a, n, p, 'rgba(255,255,255,0.45)', 3);
      });
      [[92, 170], [130, 430]].forEach(([x, y]) => {
        c.strokeStyle = 'rgba(70,60,50,0.5)'; c.lineWidth = 5;
        c.beginPath(); c.ellipse(x, y, 17, 30, 0, 0, Math.PI * 2); c.stroke();
        c.fillStyle = 'rgba(70,60,50,0.45)';
        c.beginPath(); c.ellipse(x, y, 8, 17, 0, 0, Math.PI * 2); c.fill();
      });
      strip(188, 6, 3, 0, 'rgba(45,38,30,0.75)', 8);
      strip(19, 9, 2, 1, 'rgba(45,38,30,0.5)', 6);
    });
  }
  makeNest() {
    this.tex('nestBack', 176, 136, (c) => {
      c.fillStyle = '#7e5a3a';
      c.beginPath(); c.ellipse(88, 46, 76, 26, 0, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#4a3420';
      c.beginPath(); c.ellipse(88, 50, 62, 19, 0, 0, Math.PI * 2); c.fill();
      c.strokeStyle = 'rgba(211,166,90,0.55)'; c.lineWidth = 3;
      for (let i = 0; i < 5; i++) {
        c.beginPath(); c.ellipse(88, 44 - i, 74 - i * 3, 25 - i * 1.5, 0, Math.PI * 1.05, Math.PI * 1.95); c.stroke();
      }
    });
    this.tex('nestFront', 176, 136, (c) => {
      const g = c.createLinearGradient(0, 48, 0, 128);
      g.addColorStop(0, '#a97e4e'); g.addColorStop(1, '#6b4a2c');
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(12, 48);
      c.quadraticCurveTo(88, 72, 164, 48);
      c.quadraticCurveTo(150, 120, 88, 126);
      c.quadraticCurveTo(26, 120, 12, 48);
      c.fill();
      c.lineCap = 'round';
      for (let i = 0; i < 10; i++) {
        const y0 = 58 + i * 6.5, bend = 100 + i * 3;
        c.strokeStyle = i % 2 ? 'rgba(74,52,28,0.45)' : 'rgba(211,166,90,0.5)';
        c.lineWidth = 2.5;
        c.beginPath();
        c.moveTo(20 + i * 4, y0);
        c.quadraticCurveTo(88, Math.min(124, bend + Math.random() * 8), 156 - i * 4, y0);
        c.stroke();
      }
      c.strokeStyle = '#d3a65a'; c.lineWidth = 10;
      c.beginPath(); c.moveTo(12, 48); c.quadraticCurveTo(88, 74, 164, 48); c.stroke();
      c.strokeStyle = 'rgba(255,244,230,0.4)'; c.lineWidth = 3;
      c.beginPath(); c.moveTo(30, 54); c.quadraticCurveTo(88, 72, 146, 54); c.stroke();
    });
  }
  makeEggs() {
    const egg = (key, hi, mid, edge, speckle) => {
      this.tex(key, 64, 80, (c) => {
        const g = c.createRadialGradient(24, 28, 4, 32, 42, 44);
        g.addColorStop(0, hi); g.addColorStop(0.6, mid); g.addColorStop(1, edge);
        c.fillStyle = g;
        c.beginPath(); c.ellipse(32, 42, 24, 32, 0, 0, Math.PI * 2); c.fill();
        c.fillStyle = speckle;
        [[18, 60], [44, 58], [48, 40], [16, 42]].forEach(([x, y]) => {
          c.beginPath(); c.arc(x, y, 1.8, 0, Math.PI * 2); c.fill();
        });
        c.fillStyle = 'rgba(255,255,255,0.55)';
        c.beginPath(); c.ellipse(23, 22, 7, 11, -0.5, 0, Math.PI * 2); c.fill();
      });
    };
    egg('egg', '#fff9ee', '#f2e5c4', '#d9c49a', 'rgba(180,150,110,0.5)');
    egg('eggGold', '#fff3c4', '#f4ca62', '#d9a63c', 'rgba(160,110,40,0.5)');
  }
  disc(c, x, y, rx, ry, fill, rot = 0) {
    c.fillStyle = fill; c.beginPath(); c.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2); c.fill();
  }
  triangle(c, pts, fill) {
    c.fillStyle = fill; c.beginPath(); c.moveTo(pts[0], pts[1]); c.lineTo(pts[2], pts[3]); c.lineTo(pts[4], pts[5]); c.closePath(); c.fill();
  }
  makeBirds() {
    BIRDS.forEach((b, i) => {
      this.tex('bird' + i, 72, 72, (c) => {
        if (b.crest === 3) [-0.7, 0, 0.7].forEach((a) => this.disc(c, 14 + Math.abs(a) * 4, 40 + a * 14, 12, 5, b.belly, a * 0.8));
        else this.triangle(c, [18, 40, 4, 32, 8, 52], b.body);
        if (b.crest === 1) this.triangle(c, [30, 18, 34, 4, 42, 17], b.body);
        if (b.crest >= 2) this.triangle(c, [26, 20, 24, 3, 46, 15], b.body);
        this.disc(c, 37, 39, 24, 24, b.body);
        this.disc(c, 41, 47, 15, 14, b.belly);
        this.disc(c, 28, 43, 11, 7, 'rgba(0,0,0,0.18)', 0.5);
        this.disc(c, 46, 31, 7, 7, '#ffffff');
        this.disc(c, 48, 31, 3.6, 3.6, '#2b2420');
        this.disc(c, 49, 29.5, 1.2, 1.2, '#ffffff');
        this.triangle(c, [58, 33, 70, 39, 57, 43], '#f0a43c');
        this.disc(c, 30, 65, 4, 2.5, '#c9812e'); this.disc(c, 43, 65, 4, 2.5, '#c9812e');
      });
    });
  }
  makeOwl() {
    this.tex('owl', 96, 88, (c) => {
      this.disc(c, 16, 50, 14, 22, '#6b5140', 0.5); this.disc(c, 80, 50, 14, 22, '#6b5140', -0.5);
      this.triangle(c, [26, 26, 24, 4, 44, 18], '#7d604a'); this.triangle(c, [70, 26, 72, 4, 52, 18], '#7d604a');
      this.disc(c, 48, 48, 30, 34, '#8b6b52');
      this.disc(c, 48, 60, 18, 18, '#d9c2a0');
      [34, 62].forEach((x) => { this.disc(c, x, 36, 13, 13, '#f4e9d2'); this.disc(c, x, 36, 7, 7, '#f0b02c'); this.disc(c, x, 36, 3.6, 3.6, '#201a16'); });
      this.triangle(c, [42, 44, 54, 44, 48, 55], '#e08a2a');
    });
  }
  makeBits() {
    ['leaf', 'leaf_pale'].forEach((key) => this.tex(key, 40, 26, (c) => {
      c.translate(20, 13); c.rotate(0.5);
      const g = c.createLinearGradient(-16, 0, 16, 0);
      g.addColorStop(0, '#a4c87e'); g.addColorStop(1, '#6f9c54');
      c.fillStyle = g;
      c.beginPath(); c.ellipse(0, 0, 15, 7, 0, 0, Math.PI * 2); c.fill();
      c.strokeStyle = 'rgba(79,138,85,0.7)'; c.lineWidth = 1.5;
      c.beginPath(); c.moveTo(-13, 0); c.lineTo(13, 0); c.stroke();
    }));
    this.tex('feather', 24, 32, (c) => {
      c.translate(12, 16); c.rotate(0.3);
      c.fillStyle = 'rgba(255,244,230,0.95)';
      c.beginPath(); c.ellipse(0, 0, 6.5, 13, 0, 0, Math.PI * 2); c.fill();
      c.strokeStyle = 'rgba(205,195,180,0.8)'; c.lineWidth = 1.5;
      c.beginPath(); c.moveTo(0, -11); c.lineTo(0, 12); c.stroke();
    });
    // a broad leaf held over a nest (level 41): two halves off a middle rib, with a lit edge and a stalk
    this.tex('leaf_cover', 300, 112, (c) => {
      c.translate(150, 78);
      const half = (side, top, low) => {
        const g = c.createLinearGradient(0, -66, 0, 26);
        g.addColorStop(0, top); g.addColorStop(1, low);
        c.fillStyle = g; c.beginPath(); c.moveTo(0, -56);
        c.bezierCurveTo(side * 70, -74, side * 128, -34, side * 143, 22);
        [118, 92, 64, 34].forEach((x, i) => c.quadraticCurveTo(side * (x + 14), 8 - i * 3, side * x, 16 - i * 4)); // the scalloped rim
        c.quadraticCurveTo(side * 16, -6, 0, 0); c.closePath(); c.fill();
        c.strokeStyle = '#24521f'; c.lineWidth = 4; c.lineJoin = 'round'; c.stroke();
        c.strokeStyle = 'rgba(214,240,150,0.55)'; c.lineWidth = 3;
        [[34, -44, 40, 2], [66, -42, 78, 2], [96, -32, 110, 6]].forEach(([x, y, x2, y2]) => { c.beginPath(); c.moveTo(side * x * 0.5, y - 8); c.quadraticCurveTo(side * x, y + 6, side * x2, y2); c.stroke(); });
      };
      half(-1, '#8ccf4e', '#3f8a34'); half(1, '#79bf45', '#347a2f');
      c.strokeStyle = 'rgba(240,255,200,0.7)'; c.lineWidth = 5; c.lineCap = 'round';
      c.beginPath(); c.moveTo(-104, -40); c.quadraticCurveTo(-56, -64, -14, -52); c.stroke();
      c.strokeStyle = '#2f6a28'; c.lineWidth = 6; c.beginPath(); c.moveTo(0, -56); c.lineTo(0, 0); c.stroke();
    });
    // the nest trail's pieces, five cells of 72 x 52 (objects/NestTrail.js)
    this.tex('trail', 360, 52, (c) => {
      [['#cfcfb4', '#77715c'], ['#e8b880', '#6f4a22'], ['#edbf4e', '#8a6412']].forEach(([fill, edge], i) => {
        c.fillStyle = fill; c.strokeStyle = edge; c.lineWidth = 4;
        c.beginPath(); c.ellipse(36 + i * 72, 22, 30, 14, 0, 0, Math.PI, false); c.quadraticCurveTo(36 + i * 72, 36, 66 + i * 72, 22);
        c.moveTo(6 + i * 72, 22); c.bezierCurveTo(10 + i * 72, 54, 62 + i * 72, 54, 66 + i * 72, 22); c.fill(); c.stroke();
      });
      c.fillStyle = '#edbf4e'; c.strokeStyle = '#8a6412'; c.beginPath();
      [[-24, -10], [-12, 2], [0, -16], [12, 2], [24, -10], [18, 18], [-18, 18]].forEach(([x, y]) => c.lineTo(252 + x, 26 + y));
      c.closePath(); c.fill(); c.stroke();
      c.fillStyle = '#ffffff'; c.strokeStyle = '#8a8a8a'; c.lineWidth = 3;
      c.beginPath(); c.moveTo(306, 8); c.quadraticCurveTo(338, 12, 342, 44); c.quadraticCurveTo(308, 40, 306, 8); c.fill(); c.stroke();
    });
    this.tex('dot', 28, 28, (c) => this.blob(c, 14, 14, 13, '#ffffff', 1));
    this.tex('petal', 18, 18, (c) => {
      c.fillStyle = '#f2b8c6';
      c.beginPath(); c.ellipse(9, 9, 7, 4.5, 0.6, 0, Math.PI * 2); c.fill();
      c.fillStyle = 'rgba(255,255,255,0.5)';
      c.beginPath(); c.ellipse(7, 7, 2.5, 1.5, 0.6, 0, Math.PI * 2); c.fill();
    });
    this.tex('bee', 18, 14, (c) => {
      c.fillStyle = '#e8c34e';
      c.beginPath(); c.ellipse(9, 7, 6.5, 4.5, 0, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#4a3a20';
      c.fillRect(6, 3, 2.5, 8); c.fillRect(10.5, 3, 2.5, 8);
      c.fillStyle = 'rgba(255,255,255,0.7)';
      c.beginPath(); c.ellipse(9, 2.5, 3.5, 2, 0, 0, Math.PI * 2); c.fill();
    });
    this.tex('shard', 22, 28, (c) => this.triangle(c, [11, 1, 20, 18, 4, 27], '#ffffff'));
    this.tex('star', 26, 26, (c) => {
      c.fillStyle = '#ffffff';
      c.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 5 : 12;
        c.lineTo(13 + Math.cos(a) * r, 13 + Math.sin(a) * r);
      }
      c.closePath(); c.fill();
    });
    this.tex('drop', 4, 18, (c) => {
      const g = c.createLinearGradient(0, 0, 0, 18);
      g.addColorStop(0, 'rgba(225,238,255,0)'); g.addColorStop(1, 'rgba(225,238,255,0.75)');
      c.fillStyle = g; c.fillRect(1, 0, 2, 18);
    });
  }
  makeFaces() {
    const ink = '#3a3028';
    const eyesOpen = (c, r = 3.2) => {
      [[14, 11], [30, 11]].forEach(([x, y]) => {
        c.fillStyle = ink;
        c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#ffffff';
        c.beginPath(); c.arc(x - 1, y - 1, 1.1, 0, Math.PI * 2); c.fill();
      });
    };
    const smile = (c) => {
      c.strokeStyle = ink; c.lineWidth = 2; c.lineCap = 'round';
      c.beginPath(); c.moveTo(18, 19); c.quadraticCurveTo(22, 23, 26, 19); c.stroke();
    };
    this.tex('faceIdle', 44, 30, (c) => { eyesOpen(c); smile(c); });
    this.tex('faceBlink', 44, 30, (c) => {
      c.strokeStyle = ink; c.lineWidth = 2.4; c.lineCap = 'round';
      [[14, 11], [30, 11]].forEach(([x, y]) => {
        c.beginPath(); c.moveTo(x - 3.5, y); c.quadraticCurveTo(x, y + 2.5, x + 3.5, y); c.stroke();
      });
      smile(c);
    });
    this.tex('faceWow', 44, 30, (c) => {
      eyesOpen(c, 4);
      c.fillStyle = ink;
      c.beginPath(); c.ellipse(22, 21.5, 3.2, 4, 0, 0, Math.PI * 2); c.fill();
    });
    this.tex('faceHappy', 44, 30, (c) => {
      c.strokeStyle = ink; c.lineWidth = 2.6; c.lineCap = 'round';
      [[14, 11], [30, 11]].forEach(([x, y]) => {
        c.beginPath(); c.moveTo(x - 4, y + 1); c.quadraticCurveTo(x, y - 3.5, x + 4, y + 1); c.stroke();
      });
      c.lineWidth = 2.2;
      c.beginPath(); c.moveTo(16, 18); c.quadraticCurveTo(22, 25, 28, 18); c.stroke();
    });
    this.tex('faceScared', 44, 30, (c) => {
      eyesOpen(c, 2.4);
      c.fillStyle = ink;
      c.beginPath(); c.ellipse(22, 22, 4.5, 3, 0, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#e89a9a';
      c.beginPath(); c.ellipse(22, 22.8, 2.4, 1.4, 0, 0, Math.PI * 2); c.fill();
    });
  }
}
