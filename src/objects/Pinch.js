// Pinch, the egg thief in his patched balloon. He knows two tricks:
//   climb: rises behind the egg. Throw promptly and he stays back; wait and he arrives; a perfect shoves him down.
//   boss:  hovers beside the climb, throws nets (Threat 'toss'), and snatches at an egg that sits still too long.
// He only ever grabs an egg that is sitting in a nest, never one in the air.
const TALL = 262;          // how tall he is drawn
const HEAD_START = 430;    // the furthest he trails below the nest: still in sight, so the threat is never a surprise
const REACH = 46;          // his net this close below the nest = caught
const NEAR = 210;          // the egg gets scared
const HURRY = 620;         // how fast he closes up when the egg has got far ahead
const PATIENCE = 4.6;      // boss: seconds an egg may sit before he snatches it
const WARNING = 1.3;       // and for how long he shakes his net first

export default class Pinch {
  constructor(scene, { mode, speed = 0, push = 0, ease = 1 }) {
    this.scene = scene; this.mode = mode;
    this.speed = speed * ease; this.push = push; this.patience = PATIENCE / ease;
    this.awake = false;
    this.top = scene.current.baseY + 900; // of his net, in the world
    this.x = 360; this.stun = 0; this.sat = 0; this.side = 1; this.beat = 0;
    this.pic = scene.add.image(this.x, this.top, 'pinch_fly').setOrigin(0.5, 0).setDepth(7.8).setVisible(false);
    this.size = TALL / this.pic.height;
    this.pic.setScale(this.size);
  }

  // how far his net is below the nest the egg sits in
  get gap() { return this.top - this.scene.current.baseY; }
  get near() { return this.awake && (this.mode === 'boss' ? this.sat > this.patience - WARNING : this.gap < NEAR); }

  wake() {
    if (this.awake) return;
    this.awake = true;
    this.top = this.scene.current.baseY + 700;
    this.pic.setVisible(true);
  }

  // Returns true when he has got the egg.
  update(dt, t, sitting) {
    if (!this.awake) return false;
    const s = this.scene;
    this.stun = Math.max(0, this.stun - dt);
    const ease = 1 - Math.exp(-3 * dt);
    let caught = false;
    if (this.mode === 'boss') {
      const from = s.current, to = s.targetNest;
      this.side = (from.baseX + to.baseX) / 2 < 360 ? 1 : -1; // on the side with more room
      this.x += ((this.side > 0 ? 636 : 84) - this.x) * ease;
      this.top += ((from.baseY + to.baseY) / 2 - TALL / 2 - this.top) * ease;
      this.sat = sitting && !this.stun && s.throws > 0 ? this.sat + dt : 0; // time to read before the first throw
      caught = this.sat > this.patience;
    } else {
      this.x += (s.current.x - this.x) * ease;
      if (!this.stun) this.top -= (this.gap > HEAD_START ? HURRY : this.speed) * dt;
      if (!sitting) this.top = Math.max(this.top, s.current.baseY + REACH + 30); // waits for the egg to settle
      caught = sitting && !this.stun && this.gap <= REACH;
    }
    this.draw(t);
    if (this.near && sitting) {
      this.beat -= dt;
      if (this.beat <= 0) { this.beat = 0.42; s.audio.danger(); }
    } else this.beat = 0;
    return caught;
  }

  draw(t) {
    const shake = this.near ? Math.sin(t * 38) * 5 : 0;
    this.pic.setTexture(this.stun ? 'pinch_hit' : this.near ? 'pinch_lunge' : 'pinch_fly');
    this.pic.setPosition(this.x + shake + Math.sin(t * 1.7) * 8, this.top + Math.sin(t * 2.3) * 7)
      .setAngle(this.stun ? Math.sin(t * 20) * 10 : Math.sin(t * 1.7) * 3)
      .setFlipX(this.mode === 'boss' && this.side > 0);
  }

  // where acorns hit him
  get middle() { return [this.x, this.top + TALL * 0.45]; }

  // a perfect landing shoves the climber down
  shove() {
    if (!this.awake || this.mode !== 'climb') return;
    this.top = Math.min(this.top + this.push, this.scene.current.baseY + HEAD_START + 60);
    this.stun = Math.max(this.stun, 0.45);
  }

  // he had his chance, or the egg was rescued: back down he goes
  knock(stun = 1.1) {
    if (!this.awake) return;
    this.stun = stun; this.sat = 0;
    if (this.mode === 'climb') this.top = this.scene.current.baseY + HEAD_START;
  }

  win() { if (this.awake) { this.stun = 0; this.pic.setTexture('pinch_win').setAngle(0); } }

  // down and out, spinning
  fall() {
    this.awake = false;
    const p = this.pic.setTexture('pinch_hit');
    this.scene.tweens.add({ targets: p, y: p.y + 1100, x: p.x + this.side * 40, angle: this.side * 300, duration: 1300, ease: 'Quad.easeIn', onComplete: () => p.setVisible(false) });
  }

  // the egg is home: he gives up and sinks away
  leave() {
    if (!this.awake) return;
    this.awake = false;
    this.pic.setTexture('pinch_hit');
    this.scene.tweens.add({ targets: this.pic, y: this.pic.y + 700, duration: 900, ease: 'Quad.easeIn', onComplete: () => this.pic.setVisible(false) });
  }
}
