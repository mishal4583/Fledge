import { GAME_W } from '../utils/Constants.js';
import { view } from '../utils/Layout.js';

// Rising water, or lava in the Volcano. It never stops and a perfect does not push it back: the only way is up.
// An egg that has got far ahead still sees it coming, at the foot of the screen.
const HEAD_START = 420;  // the furthest it stays below the nest the egg sits in
const REACH = 26;        // this close below the nest = it has the egg
const NEAR = 190;        // the egg gets scared
const HURRY = 620;       // how fast it closes up after a throw
const DEEP = 320;        // how much of it is the picture; below that it is one flat colour
const LOOKS = { flood: { deep: 0x006b76, spray: 0xe8fbff }, lava: { deep: 0x8f1c13, spray: 0xffd27a } };

export default class Flood {
  constructor(scene, { speed, ease = 1, key = 'flood' }) {
    this.scene = scene; this.speed = speed * ease; this.look = LOOKS[key];
    this.awake = false; this.still = 0; this.beat = 0;
    this.top = scene.current.baseY + 900;
    this.pic = scene.add.tileSprite(GAME_W / 2, this.top, 10, DEEP, key).setOrigin(0.5, 0).setDepth(8.2).setAlpha(0.86).setVisible(false);
    this.pic.setTileScale(DEEP / scene.textures.getFrame(key).height);
    this.below = scene.add.rectangle(GAME_W / 2, this.top, 10, 1600, this.look.deep).setOrigin(0.5, 0).setDepth(8.2).setAlpha(0.86).setVisible(false);
    this.layout();
  }

  // as wide as the screen
  layout() { this.pic.width = view.w + 80; this.below.setSize(view.w + 80, 1600); }

  // what it is after: the nest the egg sits in, or the bubble it is riding up in
  get goal() { const s = this.scene; return s.state === 'riding' ? Math.min(s.current.baseY, s.egg.y + 40) : s.current.baseY; }
  get gap() { return this.top - this.goal; }
  get near() { return this.awake && this.gap < NEAR; }

  wake() {
    if (this.awake) return;
    this.awake = true;
    this.top = this.scene.current.baseY + 760;
    this.pic.setVisible(true); this.below.setVisible(true);
  }

  // Returns true when it has reached the egg.
  update(dt, t, sitting) {
    if (!this.awake) return false;
    this.still = Math.max(0, this.still - dt);
    if (!this.still) this.top -= (this.gap > HEAD_START ? HURRY : this.speed) * dt;
    if (!sitting) this.top = Math.max(this.top, this.scene.current.baseY + REACH + 30); // waits for the egg to settle
    this.draw(t);
    if (this.near && sitting) {
      this.beat -= dt;
      if (this.beat <= 0) { this.beat = 0.42; this.scene.audio.danger(); }
    } else this.beat = 0;
    return sitting && this.gap <= REACH;
  }

  draw(t) {
    const y = this.top + Math.sin(t * 2.3) * 5;
    this.pic.setY(y); this.pic.tilePositionX = t * 60;
    this.below.setY(y + DEEP - 1);
  }

  // an egg that falls in is gone at once
  swallows(egg) { return this.awake && egg.vy > 0 && egg.y > this.top + 34; }

  splash(x) {
    const s = this.scene;
    for (const [tint, n] of [[this.look.spray, 14], [this.look.deep, 10]]) {
      const drops = s.add.particles(x, this.top + 8, 'dot', {
        speed: { min: 140, max: 420 }, angle: { min: 235, max: 305 }, scale: { start: 1.1, end: 0.2 }, lifespan: 700, gravityY: 900, emitting: false, tint,
      }).setDepth(8.3);
      drops.explode(n);
      s.time.delayedCall(900, () => drops.destroy());
    }
    s.audio.splash();
  }

  // the thief was hit: the water drops too
  shove(by) { if (this.awake) this.top = Math.min(this.top + by, this.scene.current.baseY + HEAD_START + 60); }

  // it had its chance: down it goes, and waits a moment
  knock() {
    if (!this.awake) return;
    this.top = this.scene.current.baseY + HEAD_START;
    this.still = 0.9;
  }

  destroy() {
    this.scene.tweens.killTweensOf([this.pic, this.below]);
    this.pic.destroy(); this.below.destroy();
  }

  // the egg is safe
  leave() {
    if (!this.awake) return;
    this.awake = false;
    const all = [this.pic, this.below];
    this.scene.tweens.add({ targets: all, y: '+=900', duration: 1100, ease: 'Quad.easeIn', onComplete: () => all.forEach((p) => p.setVisible(false)) });
  }
}
