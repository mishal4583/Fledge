// The small scripted moments of the first levels (FLEDGE-CAMPAIGN-PLAN.md section 2). Each is switched on by a
// field of its level (utils/Levels.js), and none of them is ever in the way of a throw:
//   wake   the little egg we carry is asleep until this landing, then opens its eyes and sneezes
//   steal  Pinch snatches the floating feather; landing in the star nest of this hop knocks it off his goggles
//   drip   at this landing a drop from the falls hits the friend, who shakes it off
//   wander the very first level: a light to follow, stronger with every nest, and two riddles to look at, each at its
//          landing: a shadow with a cage flies over; tears fall from above. The story at the end answers them
//   lick   Gulp licks the bubble the egg drops out of, and gapes (the water stops for a moment)
// Every picture has a stand-in, so a moment whose art has not loaded yet still plays.
import { GAME_W, FONT } from '../utils/Constants.js';
import { hudInset, view } from '../utils/Layout.js';
import { Save } from '../utils/SaveStore.js';

const SAY_MS = 3200; // a line of narration stays this long

export default class Moments {
  constructor(scene) {
    this.s = scene;
    this.l = scene.level;
    this.pinch = null;   // his picture while he has the feather
    this.taken = false;  // he got it
  }

  get on() { return !!this.l; }
  has(key) { return this.s.textures.exists(key); }

  // ---- the little egg wakes up ----

  start() {
    if (this.on && this.l.wander) this.shine();
    if (!this.on || !this.l.wake || !this.s.passenger) return;
    const img = this.s.passenger.eggPic, sleep = img?.texture.key + '_sleep';
    if (!img) return;
    this.awakeKey = img.texture.key;
    if (this.has(sleep)) img.setTexture(sleep);
    else img.setTint(0xb8b8c8); // no sleeping picture yet: dimmed
    this.asleep = true;
  }

  wake() {
    const p = this.s.passenger, img = p?.eggPic;
    this.asleep = false;
    if (!img) return;
    img.clearTint().setTexture(this.awakeKey);
    const s = this.s, { x, y } = img;
    s.burst(x, y - 10, true, 0xfff3a8);
    s.audio.golden();
    // it opens its eyes ... and sneezes: a squash, a puff, and a little jump
    s.time.delayedCall(650, () => {
      if (!img.active) return;
      s.tweens.add({ targets: img, scaleX: img.scaleX * 1.25, scaleY: img.scaleY * 0.78, duration: 110, yoyo: true, ease: 'Sine.easeOut' });
      for (let k = 0; k < 7; k++) {
        const d = s.add.image(img.x, img.y - 6, 'dot').setDepth(7).setTint(0xffffff).setAlpha(0.8).setScale(0.3 + Math.random() * 0.3);
        s.tweens.add({ targets: d, x: d.x + (Math.random() - 0.5) * 120, y: d.y - 40 - Math.random() * 60, alpha: 0, scale: 0.9, duration: 600, ease: 'Quad.easeOut', onComplete: () => d.destroy() });
      }
      s.popup(img.x, img.y - 80, 'ACHOO!', '#ffffff', 40);
      s.audio.pop();
    });
    if (!Save.levelDone(this.s.levelIndex)) this.say('The egg opened its eyes.\nWas that... magic?', 1500); // (the story line: until it is won)
  }

  // ---- the first level: alone, after a light ----

  shine() {
    const s = this.s;
    this.beam = [[26, 0xffd27a], [13, 0xfff6d0]].map(([size, tint]) => {
      const g = s.add.image(GAME_W / 2, -30, 'dot').setScrollFactor(1, 0).setDepth(3.2).setTint(tint).setBlendMode(Phaser.BlendModes.ADD);
      g.size = size;
      return g;
    });
    // slow sunbeams out of it, down over the sky
    const rays = this.beam[2] = s.add.star(GAME_W / 2, -30, 14, 60, 620, 0xfff0b8, 1).setScrollFactor(1, 0).setDepth(3.15).setBlendMode(Phaser.BlendModes.ADD);
    rays.size = 1;
    s.tweens.add({ targets: rays, angle: 360, duration: 60000, repeat: -1 });
    this.brighten(0);
  }

  // stronger with every nest: the way is the right one
  brighten(ms = 900) {
    const s = this.s, k = Math.min(1, s.landed / (this.l.nests.length - 1));
    this.beam.forEach((g) => {
      g.pulse?.stop();
      const rays = g === this.beam[2];
      g.pulse = s.tweens.add({ targets: g, scale: g.size * (0.8 + 0.7 * k), alpha: rays ? 0.1 + 0.12 * k : 0.5 + 0.35 * k, duration: ms, ease: 'Sine.easeOut',
        onComplete: () => { g.pulse = s.tweens.add({ targets: g, scale: g.scale * 1.08, duration: 1100, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' }); } });
    });
  }

  wander(n) {
    const s = this.s, { shadow, tears } = this.l.wander;
    this.brighten();
    if (s.landed === shadow) s.time.delayedCall(500, () => this.shadow());
    if (s.landed === tears) s.time.delayedCall(400, () => this.tears(n));
    if (n.home) this.halo?.forEach((o) => s.tweens.add({ targets: o, scale: o.scale * 1.5, duration: 700, ease: 'Quad.easeOut' }));
  }

  // the last nest: this is where the light comes from
  glowHome(n) {
    const s = this.s, y = n.baseY - 30, rays = s.add.star(n.x, y, 12, 90, 190, 0xfff3b0, 0.4).setDepth(4.7), glow = s.add.image(n.x, y, 'dot').setDepth(4.75).setTint(0xffdf80).setAlpha(0.85).setScale(9);
    s.tweens.add({ targets: rays, angle: 360, duration: 16000, repeat: -1 });
    s.tweens.add({ targets: glow, alpha: 0.6, duration: 800, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.halo = [rays, glow];
  }

  // something big and dark crosses the sky, with a cage. Who that was, the story tells
  shadow() {
    const s = this.s;
    if (s.state === 'won' || s.state === 'over') return;
    const y = 330 + hudInset(), far = GAME_W / 2 + view.ox + 260, dim = s.add.rectangle(GAME_W / 2, view.h / 2, view.w * 1.2, view.h * 1.2, 0x140e30, 0).setScrollFactor(1, 0).setDepth(3.5);
    const c = s.add.container(GAME_W / 2 + far, y).setScrollFactor(1, 0).setDepth(3.6).setAlpha(0.8);
    [['pinch_fly', 0, 330], ['cage', 190, 130]].forEach(([key, dy, tall]) => { const p = s.add.image(0, dy, key).setTintFill(0x1c1438).setFlipX(true); c.add(p.setScale(tall / p.height).setScrollFactor(1, 0)); });
    s.tweens.add({ targets: dim, fillAlpha: 0.3, duration: 700, hold: 1300, yoyo: true, onComplete: () => dim.destroy() });
    s.tweens.add({ targets: c, x: GAME_W / 2 - far, duration: 2900, ease: 'Sine.easeInOut', onComplete: () => c.destroy() });
    s.tweens.add({ targets: c, y: y + 26, duration: 700, yoyo: true, repeat: 3, ease: 'Sine.easeInOut' });
    s.audio.whoosh();
    [500, 1000, 1500].forEach((ms) => s.time.delayedCall(ms, () => s.audio.danger()));
  }

  // tears from far above: somebody up there is crying
  tears(n) {
    const s = this.s, top = s.camY - 30, side = n.x < GAME_W / 2 ? 1 : -1;
    [0, 420, 840, 1260].forEach((delay, k) => {
      const x = n.x + side * [74, 112, 56, 92][k], end = n.baseY - 6;
      const d = s.add.image(x, top, 'tear').setDepth(7.4).setScale(0.62);
      s.tweens.add({ targets: d, y: end, delay, duration: 800, ease: 'Quad.easeIn', onComplete: () => {
        d.destroy();
        s.audio.pop();
        for (let i = 0; i < 6; i++) {
          const p = s.add.image(x, end, 'dot').setDepth(7.4).setTint(0xc8ecff).setScale(0.28);
          s.tweens.add({ targets: p, x: x + (i - 2.5) * 15, y: end - 26 - (i % 3) * 12, alpha: 0, duration: 380, ease: 'Quad.easeOut', onComplete: () => p.destroy() });
        }
      } });
    });
    s.time.delayedCall(1700, () => { if (s.state !== 'won' && s.state !== 'over' && s.current === n) this.wonder(n, [['tear', 58, -28, 4], ['st_ask', 74, 30, 0]]); });
  }

  // (on the side away from the nest that comes next)
  wonder(n, about = [['st_ask', 92, 0, 0]]) { this.s.family.think(n.x + ((this.s.targetNest?.x ?? 0) < n.x ? 150 : -150), n.baseY - 190, about, 1900); }

  // A line of narration at the top, like a storybook (only where pictures are not enough).
  say(text, delay = 0) {
    const s = this.s;
    s.time.delayedCall(delay, () => {
      if (s.state === 'won' || s.state === 'over') return;
      const t = s.add.text(GAME_W / 2, 0, text, { fontFamily: FONT, fontSize: '34px', fontStyle: 'italic 700', color: '#fff8e0', align: 'center', lineSpacing: 2 })
        .setOrigin(0.5).setScrollFactor(1, 0).setDepth(60).setStroke('#3a2410', 8).setShadow(0, 3, '#000000', 6, true, true).setAlpha(0);
      t.y = 215 + hudInset(); // under the top bar, above the play
      s.tweens.add({ targets: t, alpha: 1, duration: 400 });
      s.tweens.add({ targets: t, alpha: 0, delay: SAY_MS, duration: 500, onComplete: () => t.destroy() });
    });
  }

  // ---- after every landing ----

  land(n) {
    if (!this.on) return;
    const s = this.s, l = this.l, hop = s.landed - 1;
    if (this.asleep && s.landed >= l.wake) this.wake();
    if (l.wander) this.wander(n);
    if (l.drip && s.landed === l.drip) this.drip();
    if (l.lick && s.dropping && s.villain?.awake && s.villain.who.id === 'gulp') this.lick(n);
    if (l.steal === hop && this.pinch) this.settle(n);
  }

  // ---- Pinch and the feather ----

  // The feather has just been hung: he swoops in for it (unless the egg is quicker).
  snatch() {
    if (!this.on || this.l.steal === undefined || this.taken) return;
    const s = this.s, f = s.feather;
    if (!f) return;
    const side = f.x < GAME_W / 2 ? 1 : -1;
    const p = this.pinch = s.add.image(f.x + side * 520, f.y - 260, 'pinch_fly').setDepth(7.9).setFlipX(side > 0);
    p.setScale(190 / p.height);
    s.audio.whoosh();
    s.tweens.add({
      targets: p, x: f.x, y: f.y - 30, delay: 500, duration: 650, ease: 'Quad.easeOut',
      onComplete: () => {
        if (s.featherHeld || s.featherGot || s.feather !== f) { this.miss(p, side); return; } // too slow, Pinch
        this.taken = true;
        s.dropFeather();
        p.setTexture(this.has('pinch_feather') ? 'pinch_feather' : 'pinch_hit');
        s.popup(p.x, p.y - 130, 'HEY! MY FEATHER!', '#ffb95e', 38);
        s.audio.danger();
        s.tweens.add({ targets: p, x: GAME_W / 2 - side * 520, y: p.y - 420, delay: 500, duration: 1100, ease: 'Sine.easeIn', onComplete: () => p.setVisible(false) });
      },
    });
  }

  miss(p, side) {
    const s = this.s;
    p.setTexture('pinch_hit');
    if (s.featherHeld || s.featherGot) s.popup(p.x, p.y - 130, 'TOO SLOW, PINCH!', '#c8f0a8', 36);
    s.tweens.add({ targets: p, x: p.x - side * 600, y: p.y - 300, duration: 1000, ease: 'Sine.easeIn', onComplete: () => p.destroy() });
    this.pinch = null;
  }

  // The hop with the star nest: there he is, blinded by the feather and flapping about above it.
  spawned(i) {
    if (this.on && this.l.wander && i === this.l.nests.length - 1) this.glowHome(this.s.nests[this.s.nests.length - 1]);
    if (!this.on || this.l.steal !== i || !this.taken || !this.pinch) return;
    const s = this.s, star = s.choiceNests?.[1];
    if (!star) return;
    s.tweens.killTweensOf(this.pinch); // (still flying off with it, if the egg was quick)
    const p = this.pinch.setVisible(true).setAngle(0);
    p.setPosition(star.x + (star.x < GAME_W / 2 ? -300 : 300), star.baseY - 520);
    s.tweens.add({ targets: p, x: star.x, y: star.baseY - 250, duration: 900, ease: 'Sine.easeOut' });
    this.flail = s.tweens.add({ targets: p, angle: { from: -9, to: 9 }, duration: 260, yoyo: true, repeat: -1, delay: 900 });
    s.time.delayedCall(700, () => s.banner(330, 'LAND IN THE \u2605 NEST TO WIN IT BACK!', '#ffe08a', 36));
  }

  // landed on the hop with the star nest: in it, the feather is won back; beside it, he gets away with it
  settle(n) {
    const s = this.s, p = this.pinch;
    this.pinch = null;
    this.flail?.stop();
    if (n.star) {
      s.featherGot = true;
      p.setTexture('pinch_hit');
      const f = s.add.image(p.x, p.y - 40, 'feather_gold').setDepth(8);
      f.setScale(80 / Math.max(f.width, f.height));
      s.tweens.add({ targets: f, x: n.x, y: n.baseY - 60, angle: 360, duration: 600, ease: 'Quad.easeIn', onComplete: () => { s.burst(f.x, f.y, true, 0xffe9a8); f.destroy(); } });
      s.tweens.add({ targets: p, y: p.y + 900, angle: 260, duration: 1300, ease: 'Quad.easeIn', onComplete: () => p.destroy() });
      s.popup(n.x, n.baseY - 200, 'FEATHER WON BACK!', '#ffd76a', 42);
      s.audio.golden();
      s.report();
    } else {
      p.setTexture('pinch_win').setAngle(0);
      s.tweens.add({ targets: p, x: p.x < GAME_W / 2 ? -300 : GAME_W + 300, y: p.y - 500, duration: 1400, ease: 'Sine.easeIn', onComplete: () => p.destroy() });
      s.missedFeather('PINCH KEPT THE FEATHER!', 'PLAY AGAIN TO WIN IT BACK');
      s.report();
    }
  }

  // ---- the Waterfall ----

  // a drop from the falls lands on the friend, who shakes it off
  drip() {
    const s = this.s, f = s.passenger;
    if (typeof f?.shiver !== 'number') return; // only a friend can shake
    const d = s.add.image(f.x, f.y - 640, 'dot').setDepth(7.5).setTint(0x9fdcff).setScale(0.55, 0.8);
    s.tweens.add({
      targets: d, y: f.y - 30, delay: 900, duration: 650, ease: 'Quad.easeIn',
      onComplete: () => {
        d.destroy();
        f.shiver = 0.7;
        s.audio.pop();
        for (let k = 0; k < 8; k++) {
          const a = (k / 8) * Math.PI * 2, o = s.add.image(f.x, f.y - 10, 'dot').setDepth(7.5).setTint(0xbfe8ff).setScale(0.3);
          s.tweens.add({ targets: o, x: o.x + Math.cos(a) * 70, y: o.y + Math.sin(a) * 50 + 30, alpha: 0, duration: 520, ease: 'Quad.easeOut', onComplete: () => o.destroy() });
        }
      },
    });
  }

  // He licks the bubble the egg just left, by mistake: eyes crossed, mouth wide open, the water stops a moment.
  lick(n) {
    const s = this.s, v = s.villain;
    if (this.licked) return;
    this.licked = true;
    const [x, y] = v.middle, b = s.add.image(s.egg.x, s.egg.y - 60, 'bubble').setDepth(7.85);
    b.setScale(70 / b.height);
    s.tweens.add({
      targets: b, x, y, scale: b.scale * 0.6, duration: 700, ease: 'Sine.easeIn',
      onComplete: () => {
        b.destroy();
        v.gape(2.2);
        s.flood?.shove(170);
        s.popup(x, y - 120, 'BLEH!', '#d8f6ff', 46);
        s.audio.pop();
        for (let k = 0; k < 6; k++) {
          const o = s.add.image(x + (Math.random() - 0.5) * 60, y - 30, 'bubble').setDepth(7.86);
          o.setScale((14 + Math.random() * 12) / o.height);
          s.tweens.add({ targets: o, y: o.y - 160 - Math.random() * 80, x: o.x + (Math.random() - 0.5) * 80, alpha: 0, delay: k * 120, duration: 1100, onComplete: () => o.destroy() });
        }
      },
    });
  }
}
