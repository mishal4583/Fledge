// Plays story scenes (utils/Cutscenes.js) like a puppet theatre: a painted backdrop the camera glides across,
// cut-outs moved on top, effects drawn here, one title. The picture fills every shape of screen (see place). A tap goes to the next shot, SKIP (or Esc)
// ends it all. It runs over the game, which waits paused underneath, or from the storybook.
//   data: { ids: scene ids in order, back: 'Game' (resume it) or a screen to go back to, done: called after, world }
import { FONT } from '../utils/Constants.js';
import { Save } from '../utils/SaveStore.js';
import { view, hudInset, onLayout } from '../utils/Layout.js';
import { shots, sceneById, keysOf, ROLL, fetchStory, freeStory } from '../utils/Cutscenes.js';

const FADE = 170;        // ms through black between shots
const TAP_GUARD = 280;   // a shot cannot be tapped away sooner (a double tap would skip two)
const WAIT = 1400;       // how long the first pictures are waited for; after that the missing ones are left out
const WAIT_NEW = 3200;   //  ... for the opening (after it the other scenes make sense)
// The scenes are framed for these shapes. A taller or a wider screen shows the same cast, not a closer cut of it:
// what it has room for beyond the painting is the painting again, mirrored, so that it runs on without a seam.
const TALLEST = (16 / 9) * 1.06, WIDEST = (16 / 9) * 1.1;
const EDGE = 40;         // everything reaches this far past the screen's edges, which a shaking picture would show
const ABOVE = 0.4;       // how much of the extra height is above the picture (below it are the words)
// where the stolen egg sits in a carrying picture's cage (and a friend beside it), on its 384 x 512 canvas
const CAGE_EGG = [272, 174, 36], CAGE_FRIEND = [300, 170, 44];
// weather and effects drawn with dots: colour, how many a second, size, speed [x, y], life, alpha, blend
const DOTS = {
  fireflies: { tint: [0xe8ff8a, 0xfff3a0], freq: 140, scale: [0.25, 0.5], vx: [-30, 30], vy: [-40, 10], life: 2600, alpha: 0.9, add: true },
  motes: { tint: [0xffe08a, 0xe8c8ff], freq: 90, scale: [0.2, 0.55], vx: [-20, 20], vy: [-80, -30], life: 3000, alpha: 0.85, add: true },
  mist: { tint: [0xffffff, 0xd8f6ff], freq: 160, scale: [1.6, 3.2], vx: [-20, 20], vy: [-30, -10], life: 3200, alpha: 0.16 },
  dust: { tint: [0xf4d6a0, 0xffe8c0], freq: 50, scale: [0.15, 0.4], vx: [160, 320], vy: [-20, 30], life: 2600, alpha: 0.7, from: 'left' },
  snow: { tint: [0xffffff], freq: 40, scale: [0.2, 0.5], vx: [-40, 40], vy: [90, 200], life: 6000, alpha: 0.95, from: 'top' },
  embers: { tint: [0xff8a2a, 0xffc040], freq: 60, scale: [0.15, 0.4], vx: [-30, 30], vy: [-200, -90], life: 4000, alpha: 0.9, add: true, from: 'bottom' },
  rain: { tint: [0xbfd8ff], freq: 12, scale: [0.08, 0.12], stretch: 7, vx: [-180, -140], vy: [1300, 1600], life: 1100, alpha: 0.55, from: 'top' },
  wind: { tint: [0xffffff], freq: 40, scale: [0.08, 0.12], wide: 9, vx: [-1500, -1100], vy: [-60, 60], life: 1100, alpha: 0.35, from: 'right' },
  speed: { tint: [0xffffff], freq: 25, scale: [0.08, 0.14], stretch: 9, vx: [0, 0], vy: [-2400, -1800], life: 700, alpha: 0.45, from: 'bottom' },
};

export default class StoryScene extends Phaser.Scene {
  constructor() { super('Story'); }

  create(data) {
    this.opts = data || {};
    this.ids = [...(this.opts.ids || [])];
    this.audio = this.registry.get('audio');
    this.over = this.opts.back === 'Game';
    if (this.over) ['Game', 'UI'].forEach((k) => { if (this.scene.isActive(k)) this.scene.pause(k); });
    this.registry.set('state', 'story');
    this.cameras.main.setBackgroundColor('#06070f');
    this.icons();
    this.stage = this.add.container(0, 0);
    this.fx = this.add.container(0, 0).setDepth(10);
    this.shade = this.add.image(0, 0, 'st_shade').setOrigin(0, 1).setDepth(20).setAlpha(0); // behind the words
    this.skipBtn = this.add.container(0, 0).setDepth(30);
    const pill = this.add.graphics().fillStyle(0x000000, 0.45).fillRoundedRect(-82, -32, 164, 64, 32).lineStyle(3, 0xffffff, 0.5).strokeRoundedRect(-82, -32, 164, 64, 32);
    this.skipBtn.add([pill, this.add.text(0, 0, 'SKIP  \u203a', { fontFamily: FONT, fontSize: '32px', fontStyle: '800', color: '#ffffff' }).setOrigin(0.5)]);
    this.skipBtn.setSize(180, 90).setInteractive({ useHandCursor: true });
    this.cover = this.add.rectangle(0, 0, 10, 10, 0x000000).setOrigin(0).setDepth(40);
    this.wait = this.add.container(0, 0).setDepth(41);
    [0, 1, 2].forEach((i) => {
      const d = this.add.image((i - 1) * 40, 0, 'dot').setScale(0.9).setTint(0xffe08a);
      this.wait.add(d);
      this.tweens.add({ targets: d, alpha: 0.2, duration: 380, delay: i * 130, yoyo: true, repeat: -1 });
    });
    this.done = false; this.fading = false; this.shot = null; this.cam = null; this.lit = [];
    onLayout(this, () => this.layout());

    this.input.on('pointerdown', (p, over) => {
      this.audio?.init();
      if (over.includes(this.skipBtn)) this.finish(true); else this.next();
    });
    const key = (name, fn) => this.input.keyboard.on('keydown-' + name, (e) => { if (!(e && e.repeat)) fn(); });
    key('SPACE', () => this.next()); key('ENTER', () => this.next()); key('ESC', () => this.finish(true));
    this.events.once('shutdown', () => this.input.keyboard.removeAllListeners());

    // The pictures: anything not on its way already is fetched here, and the first scene's are waited for a moment.
    fetchStory(this, this.ids.flatMap(keysOf));
    this.firstKeys = this.ids.length ? keysOf(this.ids[0]) : [];
    this.waitMs = this.ids[0] === 'open' ? WAIT_NEW : WAIT;
    this.waitUntil = null; // counted from the first frame: the clock is not running yet in create
    this.waiting = true;
  }

  update() {
    if (this.done) return;
    if (this.waiting) {
      this.waitUntil ??= this.time.now + this.waitMs;
      if (this.time.now < this.waitUntil && !this.firstKeys.every((k) => this.textures.exists(k))) return;
      this.waiting = false;
      this.wait.destroy();
      this.playScene();
    }
    if (this.cam) this.place();
  }

  // ---- screen ----

  layout() {
    const { w, h } = view, big = this.big();
    this.shade.setPosition(-EDGE, h + EDGE).setDisplaySize(w + 2 * EDGE, h * 0.34 + EDGE);
    this.cover.setSize(w, h);
    this.wait.setPosition(w / 2, h / 2);
    this.skipBtn.setScale(big).setPosition(w - 112 * big, hudInset() + (big > 1 ? 80 : 150));
    this.words();
    if (this.fxSize) this.fx.setScale(w / this.fxSize[0], h / this.fxSize[1]); // turned round in the middle of a shot
    if (this.rolled) this.rolled.setScale(1 / this.fx.scaleX, 1 / this.fx.scaleY); // (but never stretch words)
    if (this.cam) this.place();
  }

  // a wide screen is often a phone on its side: everything on it is smaller, so words and button are bigger
  big() { return view.w > view.h ? 1.35 : 1; }

  // the words: the narration at the very bottom, the title over it
  words() {
    const { w, h } = view, big = this.big(), foot = h - 56 - hudInset() / 2;
    this.caption?.setFontSize(40 * big).setPosition(w / 2, foot);
    if (this.caption) this.wrap(this.caption, Math.min(w - 80, 900 * big));
    this.title?.setPosition(w / 2, foot - (this.caption ? this.caption.height + 8 : 0) - this.title.displayHeight / 2);
  }

  // lines of about the same length, not one word left over for the last
  wrap(t, width) {
    const lines = () => t.getWrappedText().length, n = t.setWordWrapWidth(width) && lines();
    if (n < 2) return;
    let best = width;
    for (let k = width - 24; k > width / 2 && t.setWordWrapWidth(k) && lines() === n; k -= 24) best = k;
    t.setWordWrapWidth(best);
  }

  // The camera. `frame` is the part of the screen the shot is framed for; the painting covers it, and beyond it
  // the screen shows more of the painting where there is any, else its mirror image.
  place() {
    const { w, h } = view, W = this.bg.width, H = this.bg.height, c = this.cam;
    const fw = Math.min(w, h * WIDEST), fh = Math.min(h, w * TALLEST);
    const s = Math.max(fw / W, fh / H) * c.z;
    const along = (size, frame, before, full, mid) => {
      const spare = size - full;
      return Phaser.Math.Clamp((size - frame) * before + frame / 2 - mid * full, Math.min(0, spare), Math.max(0, spare));
    };
    const x = along(w, fw, 0.5, W * s, c.x), y = along(h, fh, ABOVE, H * s, c.y);
    this.stage.setScale(s).setPosition(x, y);
    this.mirrors.forEach((m) => m.setVisible((m.i < 0 ? x > -EDGE : m.i > 0 ? x + W * s < w + EDGE : true) && (m.j < 0 ? y > -EDGE : m.j > 0 ? y + H * s < h + EDGE : true)));
  }

  // the painting, and its mirror images all round it
  backdrop(key) {
    const back = this.add.container(0, 0);
    this.stage.add(back);
    this.mirrors = [];
    for (const i of [-1, 0, 1]) for (const j of [-1, 0, 1]) {
      if (!i && !j) continue;
      const m = this.add.image(0, 0, key).setOrigin(0).setFlip(!!i, !!j);
      m.setPosition(i * (m.width - 1), j * (m.height - 1)); // (a hair under each other: no gap between them)
      m.i = i; m.j = j;
      back.add(m); this.mirrors.push(m);
    }
    this.bg = this.add.image(0, 0, key).setOrigin(0);
    back.add(this.bg);
  }

  // ---- playing ----

  bgOf(s) { return view.w > view.h && s.bgWide ? s.bgWide : s.bg; }

  pick(keys) { return (keys || []).find((k) => this.textures.exists(k)) || null; }

  playScene() {
    const id = this.ids.shift();
    if (!id) { this.finish(); return; }
    this.scene_ = sceneById(id);
    this.queue = shots(id);
    this.seen = false;
    this.nextShot();
  }

  next() {
    if (this.waiting || this.fading || this.done || !this.shot || this.time.now - this.shotAt < TAP_GUARD) return;
    this.fading = true;
    this.tweens.add({ targets: this.cover, alpha: 1, duration: FADE, onComplete: () => { this.fading = false; if (!this.done) this.nextShot(); } });
  }

  nextShot() {
    this.clear();
    let s;
    do s = this.queue.shift(); while (s && !this.pick(this.bgOf(s))); // a backdrop not there: the shot is left out
    if (!s) { this.playScene(); return; }
    if (!this.seen) { this.seen = true; Save.seeScene(this.scene_.n); }
    this.shot = s;
    this.shotAt = this.time.now;
    this.cover.setAlpha(1);
    this.tweens.add({ targets: this.cover, alpha: 0, duration: FADE });
    this.backdrop(this.pick(this.bgOf(s)));
    this.fxSize = [view.w, view.h]; this.fx.setScale(1);
    const [a, b] = s.cam;
    this.cam = { x: a[0], y: a[1], z: a[2] };
    this.tweens.add({ targets: this.cam, x: b[0], y: b[1], z: b[2], duration: s.ms + FADE, ease: 'Sine.easeInOut' });
    this.place();
    (s.cast || []).forEach((c) => this.actor(c));
    (s.fx || []).forEach((f) => this.effect(f, s.ms));
    if (s.think) this.think(s.think);
    (s.flash || []).forEach((ms) => this.time.delayedCall(ms, () => this.cameras.main.flash(200, 255, 240, 210)));
    (s.shake || []).forEach((ms) => this.time.delayedCall(ms, () => this.cameras.main.shake(280, 0.008)));
    (s.sound || []).forEach(([ms, name]) => this.time.delayedCall(ms, () => this.audio?.[name]?.()));
    if (s.say) this.narrate(s.say);
    if (s.title) this.showTitle(s);
    this.words();
    this.tweens.add({ targets: this.shade, alpha: s.say || s.title ? 1 : 0, duration: 350 });
    this.time.delayedCall(s.ms, () => this.next());
  }

  clear() {
    this.tweens.killAll();
    this.time.removeAllEvents();
    this.stage.removeAll(true);
    this.fx.removeAll(true);
    this.title?.destroy(); this.title = null;
    this.caption?.destroy(); this.caption = null;
    this.shade.setAlpha(0);
    this.fxSize = null; this.rolled = null;
    this.cameras.main.resetFX();
    this.shot = null; this.cam = null;
  }

  // All told, or skipped (SKIP or Esc): back to the game, or to the storybook.
  finish(skipped = false) {
    if (this.done) return;
    this.done = true;
    // skipped: what was skipped counts as seen, so a retry does not play it again (the storybook keeps it)
    if (skipped) [this.scene_?.id, ...this.ids].forEach((id) => { const s = id && sceneById(id); if (s) Save.seeScene(s.n); });
    this.tweens.add({
      targets: this.cover, alpha: 1, duration: 200,
      onComplete: () => {
        const { done, back, world } = this.opts;
        if (this.over) {
          ['Game', 'UI'].forEach((k) => { if (this.scene.isPaused(k)) this.scene.resume(k); });
          this.registry.set('state', 'playing');
          this.clear(); // (its last picture is let go too: see freeStory)
          this.scene.stop();
          this.scene.get('Game')?.afterStory?.();
          done?.();
        } else { this.clear(); freeStory(this); this.scene.start(back || 'Menu', { world }); }
      },
    });
  }

  // ---- the cast ----

  actor(c) {
    const W = this.bg.width, H = this.bg.height;
    const key = this.pick(c.k);
    if (!key) return;
    const o = this.add.container(c.x * W, c.y * H), body = this.add.container(0, 0), img = this.add.image(0, 0, key);
    body.add(img); o.add(body); this.stage.add(o);
    const dress = (keys) => {
      const k = this.pick(keys);
      if (!k) return;
      img.setTexture(k).setScale((c.h * H) / img.height).setFlipX(!!c.flip);
      body.list.slice(1).forEach((p) => p.destroy());
      if (c.loot && keys[0] !== 'cage_open' && (c.loot.inside || keys[0].endsWith('_carry'))) this.loot(body, img, c.loot, k === keys[0] && !c.loot.inside);
    };
    dress(c.k);
    if (c.tint !== undefined) img.setTint(c.tint);
    if (c.alpha !== undefined) o.setAlpha(c.alpha);
    if (c.at) { o.setVisible(false); this.time.delayedCall(c.at, () => o.setVisible(true)); }
    if (c.to) {
      (Array.isArray(c.to[0]) ? c.to : [c.to]).forEach(([x, y, ms, ease = 'Sine.easeInOut', delay = 0]) => {
        this.tweens.add({ targets: o, x: x * W, y: y * H, duration: ms, delay, ease });
      });
    }
    if (c.swap) this.time.delayedCall(c.swap[0], () => dress(c.swap[1]));
    if (c.fade) this.tweens.add({ targets: o, alpha: c.fade[1], duration: 300, delay: c.fade[0] });
    if (c.glow) this.time.delayedCall(c.glow, () => this.sparkle(o, H));
    if (c.trail) this.trail(o, H);
    this.act(body, c.act, H, img);
  }

  // The stolen egg in his cage: where the carrying picture has it, or (Murk, or a stand-in pose) hung under him.
  loot(body, img, l, inCage) {
    const k = img.scaleX, flip = img.flipX ? -1 : 1, add = (keys, x, y, tall) => {
      const key = this.pick(keys);
      if (!key) return null;
      const p = this.add.image(x, y, key);
      body.add(p.setScale(tall / p.height));
      return p;
    };
    if (inCage && img.texture.key !== 'murk_carry') {
      const at = ([x, y, tall]) => [flip * (x - img.width / 2) * k, (y - img.height / 2) * k, tall * k];
      if (l.friend) add(l.friend, ...at(CAGE_FRIEND));
      add(l.egg, ...at(CAGE_EGG));
      return;
    }
    const tall = img.displayHeight;
    if (l.inside) {
      if (l.friend) add(l.friend, tall * 0.13, tall * 0.1, tall * 0.42);
      add(l.egg, l.friend ? -tall * 0.15 : 0, tall * (l.friend ? 0.16 : 0.12), tall * (l.friend ? 0.3 : 0.36));
      return;
    }
    const hy = tall * 0.62, ht = tall * 0.4;
    if (l.friend) add(l.friend, ht * 0.18, hy + ht * 0.1, ht * 0.4);
    add(l.egg, -ht * 0.12, hy + ht * 0.14, ht * 0.38);
    add([l.holder], 0, hy, ht);
  }

  act(body, how, H, img) {
    const t = (cfg) => this.tweens.add({ targets: body, yoyo: true, repeat: -1, ease: 'Sine.easeInOut', ...cfg });
    if (how === 'bob') t({ y: -H * 0.012, duration: 900 });
    else if (how === 'hop') t({ y: -H * 0.03, duration: 240, repeatDelay: 260, ease: 'Quad.easeOut' });
    else if (how === 'sob') {
      t({ angle: 3, scaleY: 0.97, duration: 480 });
      this.time.addEvent({ delay: 520, loop: true, callback: () => this.tear(body, img) });
    } else if (how === 'shake') t({ x: 7, duration: 45 });
    else if (how === 'laugh') { t({ angle: 4, duration: 200 }); t({ y: -H * 0.01, duration: 160 }); }
    else if (how === 'tumble') this.tweens.add({ targets: body, angle: -50, duration: 1400, ease: 'Quad.easeIn' });
    else if (how === 'peek') { body.y = H * 0.05; this.tweens.add({ targets: body, y: 0, duration: 520, ease: 'Back.easeOut' }); }
    else if (how === 'sway') t({ angle: 5, duration: 900 });
    else if (how === 'spin') this.tweens.add({ targets: body, angle: 360, duration: 1300, repeat: -1 });
  }

  tear(body, img) {
    const o = body.parentContainer;
    if (!o?.visible) return;
    const side = img.flipX ? -1 : 1, x = o.x + body.x + side * img.displayWidth * 0.12, y = o.y + body.y - img.displayHeight * 0.1;
    const d = this.add.image(x, y, 'dot').setTint(0x9fdcff).setScale(0.35);
    this.stage.add(d);
    this.tweens.add({ targets: d, y: y + img.displayHeight * 0.3, alpha: 0, duration: 700, ease: 'Quad.easeIn', onComplete: () => d.destroy() });
  }

  // the mark on its shell flashes
  sparkle(o, H) {
    const g = this.add.image(o.x, o.y, 'dot').setTint(0xffd23f).setBlendMode(Phaser.BlendModes.ADD).setScale(0.5);
    this.stage.add(g);
    this.tweens.add({ targets: g, scale: H / 90, alpha: 0, duration: 700, ease: 'Quad.easeOut', onComplete: () => g.destroy() });
  }

  trail(o, H) {
    this.time.addEvent({ delay: 70, loop: true, callback: () => {
      const d = this.add.image(o.x, o.y, 'dot').setTint(0xffe08a).setBlendMode(Phaser.BlendModes.ADD).setScale(H / 900);
      this.stage.addAt(d, 1);
      this.tweens.add({ targets: d, alpha: 0, scale: 0, duration: 900, onComplete: () => d.destroy() });
    } });
  }

  // a thought in pictures, over somebody's head
  think({ x, y, icons, at = 0, ms = 1500 }) {
    const W = this.bg.width, H = this.bg.height, k = H / 1280;
    const c = this.add.container(x * W, y * H).setScale(0);
    c.add(this.add.image(0, 0, 'thought').setFlipX(x > 0.5));
    icons.forEach(([keys, tall, dx = 0, dy = 0]) => {
      const key = this.pick(keys);
      if (!key) return;
      const p = this.add.image(dx, dy - 22, key);
      c.add(p.setScale(tall / p.height));
    });
    this.stage.add(c);
    this.tweens.add({ targets: c, scale: k * 1.15, delay: at, duration: 260, ease: 'Back.easeOut' });
    this.tweens.add({ targets: c, scale: 0, delay: at + ms, duration: 200, ease: 'Quad.easeIn' });
  }

  // a line of narration, at the foot of the picture as in a picture book
  narrate(text) {
    this.caption = this.add.text(0, 0, text, { fontFamily: FONT, fontSize: '40px', fontStyle: 'italic 700', color: '#fff8e0', align: 'center' })
      .setOrigin(0.5, 1).setDepth(25).setStroke('#2a1a08', 9).setShadow(0, 4, '#000000', 8, true, true).setAlpha(0);
    this.tweens.add({ targets: this.caption, alpha: 1, duration: 450, delay: 250 });
  }

  showTitle(s) {
    const logo = s.logo && this.textures.exists('logo');
    this.title = logo ? this.add.image(0, 0, 'logo').setScale(0.8)
      : this.add.text(0, 0, s.title, { fontFamily: FONT, fontSize: '68px', fontStyle: '800', color: '#ffe08a' })
        .setOrigin(0.5).setStroke('#2a1a08', 12).setShadow(0, 4, '#000000', 8, true, true).setScale(this.big());
    if (logo) this.scene.get('Game')?.logo?.destroy(); // shown here: not again over the first throw
    this.title.setDepth(25).setAlpha(0);
    this.tweens.add({ targets: this.title, alpha: 1, duration: 360, delay: 200 });
    this.tweens.add({ targets: this.title, scale: this.title.scale * 1.04, duration: s.ms, ease: 'Sine.easeOut' });
  }

  // ---- effects ----

  effect(name, ms) {
    const { w, h } = view;
    if (DOTS[name]) { this.dots(DOTS[name], ms); return; }
    if (name === 'dark') {
      const r = this.add.rectangle(-EDGE, -EDGE, w + 2 * EDGE, h + 2 * EDGE, 0x0a0824).setOrigin(0).setAlpha(0);
      this.fx.add(r);
      this.tweens.add({ targets: r, alpha: 0.42, duration: 700 });
    } else if (name === 'light') { // the light comes back: darkness lifts and a warm glow spreads
      const r = this.add.rectangle(-EDGE, -EDGE, w + 2 * EDGE, h + 2 * EDGE, 0x0a0824).setOrigin(0).setAlpha(0.6);
      const g = this.add.image(w / 2, h * 0.35, 'dot').setTint(0xffd27a).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0).setScale(Math.max(w, h) / 30);
      this.fx.add([r, g]);
      this.tweens.add({ targets: r, alpha: 0, duration: ms * 0.7 });
      this.tweens.add({ targets: g, alpha: 0.35, duration: ms * 0.6, yoyo: true });
    } else if (name === 'eyes') { // waking for the first time: black, a crack of light, and the eyes open
      const lids = [0, 1].map((k) => this.add.rectangle(0, k ? h / 2 : 0, w, h / 2, 0x000000).setOrigin(0));
      const crack = this.add.rectangle(0, h / 2 - 2, w, 4, 0xfff3c4).setOrigin(0).setAlpha(0);
      this.fx.add([...lids, crack]);
      this.tweens.add({ targets: crack, alpha: 1, duration: 250, delay: 100, yoyo: true, hold: 100 });
      this.tweens.add({ targets: lids[0], y: -h / 2, duration: 650, delay: 400, ease: 'Sine.easeInOut' });
      this.tweens.add({ targets: lids[1], y: h, duration: 650, delay: 400, ease: 'Sine.easeInOut' });
    } else if (name === 'vignette') {
      const v = this.add.image(w / 2, h / 2, 'st_vignette').setDisplaySize(w + 2 * EDGE, h + 2 * EDGE).setAlpha(0);
      this.fx.add(v);
      this.tweens.add({ targets: v, alpha: 1, duration: 500 });
    } else if (name === 'roll') {
      // the worlds and their thieves, one after another, above the title
      this.fx.add(this.add.rectangle(0, 0, w, h, 0x000000).setOrigin(0).setAlpha(0.5));
      const gap = Math.min(64, (h * 0.5) / ROLL.length), top = -(gap * ROLL.length) / 2 - 40;
      this.rolled = this.add.container(w / 2, h / 2);
      this.fx.add(this.rolled);
      ROLL.forEach((line, i) => {
        const t = this.add.text(0, top + i * gap, line, { fontFamily: FONT, fontSize: '36px', fontStyle: '800', color: '#fff3d0' }).setOrigin(0.5).setStroke('#2a1a08', 8).setAlpha(0);
        this.rolled.add(t);
        this.tweens.add({ targets: t, alpha: 1, delay: 200 + i * 220, duration: 300 });
      });
    }
  }

  dots(d, ms) {
    const { w, h } = view;
    const zone = {
      top: new Phaser.Geom.Rectangle(-100, -40, w + 200, 20), bottom: new Phaser.Geom.Rectangle(-100, h + 10, w + 200, 20),
      left: new Phaser.Geom.Rectangle(-40, 0, 20, h), right: new Phaser.Geom.Rectangle(w + 20, 0, 20, h),
    }[d.from] || new Phaser.Geom.Rectangle(0, 0, w, h);
    const p = this.add.particles(0, 0, 'dot', {
      emitZone: { type: 'random', source: zone }, frequency: d.freq, lifespan: d.life,
      speedX: { min: d.vx[0], max: d.vx[1] }, speedY: { min: d.vy[0], max: d.vy[1] },
      scaleX: d.wide ? { min: d.scale[0] * d.wide, max: d.scale[1] * d.wide } : { min: d.scale[0], max: d.scale[1] },
      scaleY: d.stretch ? { min: d.scale[0] * d.stretch, max: d.scale[1] * d.stretch } : { min: d.scale[0], max: d.scale[1] },
      alpha: { start: d.alpha, end: 0 }, tint: d.tint, blendMode: d.add ? 'ADD' : 'NORMAL',
    });
    if (!d.from) p.fastForward(Math.min(2000, d.life)); // already in the air when the shot begins
    else p.fastForward(Math.min(1200, d.life));
    this.fx.add(p);
  }

  // drawn pictures the scenes use: an angry mark, a question mark, the dark edge round the screen, the shade behind words
  // (not a power of two in size, or its lower edge would show as a line along its upper one)
  icons() {
    const tex = (key, w, h, draw) => {
      if (this.textures.exists(key)) return;
      const t = this.textures.createCanvas(key, w, h);
      draw(t.getContext(), w, h);
      t.refresh();
    };
    tex('st_angry', 96, 96, (c) => { // four red curves round a point: cross
      c.strokeStyle = '#d8262a'; c.lineWidth = 12; c.lineCap = 'round';
      [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([x, y]) => {
        c.beginPath(); c.moveTo(48 + x * 10, 48 + y * 36); c.quadraticCurveTo(48 + x * 12, 48 + y * 12, 48 + x * 36, 48 + y * 10); c.stroke();
      });
    });
    tex('st_ask', 64, 96, (c) => {
      c.font = '800 88px "Baloo 2", "Trebuchet MS", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.lineWidth = 10; c.strokeStyle = '#4a2a0c'; c.strokeText('?', 32, 52); c.fillStyle = '#ffe08a'; c.fillText('?', 32, 52);
    });
    tex('st_shade', 10, 130, (c, w, h) => {
      const g = c.createLinearGradient(0, 0, 0, h);
      [[0, 0], [0.35, 0.2], [0.7, 0.55], [1, 0.8]].forEach(([k, a]) => g.addColorStop(k, `rgba(12,8,24,${a})`));
      c.fillStyle = g; c.fillRect(0, 0, w, h);
    });
    tex('st_vignette', 256, 256, (c, w, h) => {
      const g = c.createRadialGradient(w / 2, h / 2, w * 0.28, w / 2, h / 2, w * 0.72);
      g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.85)');
      c.fillStyle = g; c.fillRect(0, 0, w, h);
    });
  }
}
