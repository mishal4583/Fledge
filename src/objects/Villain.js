// An egg thief (see utils/Villains.js). What he can do:
//   climb: rises behind the egg. Throw promptly and he stays back; wait and he arrives; a perfect shoves him down.
//          With `dash` he dawdles, shakes himself and then races, over and over (just as fast on the whole).
//   boss:  hovers beside the climb and throws something across it (a Threat). One with little patience also
//          snatches at an egg that sits still too long.
//   ride:  sits on the rising water (Flood), which does the chasing for him.
// He only ever grabs an egg that is sitting in a nest, never one in the air.
const HEAD_START = 430;    // the furthest he trails below the nest: still in sight, so the threat is never a surprise
const REACH = 46;          // his net this close below the nest = caught
const NEAR = 210;          // the egg gets scared
const HURRY = 620;         // how fast he closes up when the egg has got far ahead
const DASH = { every: 3.6, from: 2.6, slow: 0.45, fast: 2.43 }; // seconds of his round, and how much of his speed
const WARNING = 1.3;       // for how long he shakes his net before he snatches

export default class Villain {
  // loot: the picture of an egg he has stolen, which he keeps in his cage or bubble
  constructor(scene, who, { mode, speed = 0, push = 0, dash = false, ease = 1, loot = null }) {
    this.scene = scene; this.who = who; this.mode = mode;
    this.speed = speed * ease; this.push = push; this.patience = (who.patience ?? Infinity) / ease;
    this.tall = who.tall;
    this.dash = dash; this.racing = 0; // 0: dawdling, 1: about to race, 2: racing
    this.awake = false;
    this.top = scene.current.baseY + 900; // of his net, in the world
    this.x = 360; this.stun = 0; this.sat = 0; this.side = 1; this.beat = 0;
    if (who.seat && mode === 'boss') this.seat = scene.add.tileSprite(this.x, this.top, 110, 1500, who.seat).setOrigin(0.5, 0).setDepth(7.75).setVisible(false);
    this.pic = scene.add.image(this.x, this.top, who.id + '_fly').setOrigin(0.5, 0).setDepth(7.8).setVisible(false);
    this.size = this.tall / this.pic.height;
    this.pic.setScale(this.size);
    this.loot = loot ? [[loot, 46], [who.holder, 88]].map(([key, tall]) => {
      const p = scene.add.image(0, 0, key).setDepth(7.7).setVisible(false);
      return p.setScale(tall / p.height);
    }) : [];
  }

  // how far his net is below the nest the egg sits in
  get gap() { return this.top - this.scene.current.baseY; }
  get near() { return this.awake && (this.mode === 'ride' ? this.scene.flood.near : this.mode === 'boss' ? this.sat > this.patience - WARNING : this.gap < NEAR); }

  wake() {
    if (this.awake) return;
    this.awake = true;
    this.top = this.scene.current.baseY + 700;
    [this.seat, this.pic, ...this.loot].forEach((p) => p?.setVisible(true));
  }

  // Returns true when he has got the egg.
  update(dt, t, sitting) {
    if (!this.awake) return false;
    const s = this.scene;
    this.stun = Math.max(0, this.stun - dt);
    const ease = 1 - Math.exp(-3 * dt);
    let caught = false;
    if (this.mode === 'ride') {
      this.side = s.current.x < 360 ? 1 : -1; // beside the egg, not under it
      this.x += (Phaser.Math.Clamp(s.current.x + this.side * 210, 110, 610) - this.x) * ease;
      this.top = s.flood.top - this.tall + 34; // his raft floats
    } else if (this.mode === 'boss') {
      const from = s.current, to = s.targetNest;
      this.side = (from.baseX + to.baseX) / 2 < 360 ? 1 : -1; // on the side with more room
      this.x += ((this.side > 0 ? 720 - (this.who.edge ?? 84) : this.who.edge ?? 84) - this.x) * ease;
      this.top += ((from.baseY + to.baseY) / 2 - 98 - (this.who.lift ?? 0) - this.tall * this.who.mouth - this.top) * ease; // level with what he throws
      this.sat = sitting && !this.stun && s.throws > 0 ? this.sat + dt : 0; // time to read before the first throw
      caught = this.sat > this.patience;
    } else {
      this.x += (s.current.x - this.x) * ease;
      if (!this.stun) this.top -= (this.gap > HEAD_START ? HURRY : this.speed * this.pace(dt)) * dt;
      if (!sitting) this.top = Math.max(this.top, s.current.baseY + REACH + 30); // waits for the egg to settle
      caught = sitting && !this.stun && this.gap <= REACH;
    }
    this.draw(t);
    if (this.mode === 'ride') return false; // the water sees to it
    if (this.near && sitting) {
      this.beat -= dt;
      if (this.beat <= 0) { this.beat = 0.42; s.audio.danger(); }
    } else this.beat = 0;
    return caught;
  }

  // how much of his speed he makes just now
  pace(dt) {
    if (!this.dash) return 1;
    this.round = ((this.round ?? 0) + dt) % DASH.every;
    const was = this.racing;
    this.racing = this.round >= DASH.from ? 2 : this.round >= DASH.from - 0.6 ? 1 : 0;
    if (this.racing === 2 && was !== 2 && this.gap < HEAD_START - 20) this.scene.audio.whoosh();
    return this.racing === 2 ? DASH.fast : DASH.slow;
  }

  draw(t) {
    const shake = this.racing === 1 ? Math.sin(t * 60) * 7 : this.near ? Math.sin(t * 38) * 5 : 0;
    if (this.gaping > 0) this.gaping -= this.scene.game.loop.delta / 1000;
    this.pose(this.gaping > 0 ? 'gape' : this.stun ? 'hit' : this.near || this.racing || this.scene.threat?.aiming ? 'lunge' : 'fly');
    this.pic.setPosition(this.x + shake + Math.sin(t * 1.7) * 8, this.top + Math.sin(t * 2.3) * 7)
      .setAngle(this.stun ? Math.sin(t * 20) * 10 : Math.sin(t * 1.7) * 3)
      .setFlipX(this.mode !== 'climb' && this.side > 0);
    this.seat?.setPosition(this.x + Math.sin(t * 1.7) * 8, this.pic.y + this.tall - 26).setTilePosition(0, t * (this.who.flow ?? 420));
    const [x, y] = this.lootAt;
    this.loot.forEach((p, i) => p.setPosition(x - Math.sin(t * 1.7) * 10, y + (i ? 0 : 12)).setAngle(Math.sin(t * 2.6) * 7));
  }

  pose(name) {
    const key = this.who.id + '_' + name;
    this.pic.setTexture(this.scene.textures.exists(key) ? key : this.who.id + '_hit'); // (gape, netted: only some have them)
  }

  // shocked for a moment (Gulp, after licking a bubble)
  gape(s) { this.gaping = s; }
  get lootAt() { return [this.pic.x + this.who.at[0], this.pic.y + this.tall / 2 + this.who.at[1]]; }

  // where acorns hit him
  get middle() { return [this.x, this.top + this.tall * 0.45]; }

  // a perfect landing shoves the climber down
  shove() {
    if (!this.awake || this.mode !== 'climb') return;
    this.top = Math.min(this.top + this.push, this.scene.current.baseY + HEAD_START + 60);
    this.stun = Math.max(this.stun, 0.45);
  }

  // he had his chance, or the egg was rescued: back down he goes
  knock(stun = 1.1) {
    if (!this.awake) return;
    this.stun = stun; this.sat = 0; this.round = 0; this.racing = 0;
    if (this.mode === 'climb') this.top = this.scene.current.baseY + HEAD_START;
  }

  win() { if (this.awake) { this.stun = 0; this.pose('win'); this.pic.setAngle(0); } }

  // what he stole comes loose; returns where it was
  dropLoot() {
    const spot = this.lootAt, [egg, cage] = this.loot;
    this.loot = [];
    if (!egg) return spot;
    egg.destroy();
    this.scene.tweens.add({ targets: cage, y: cage.y + 700, angle: 200, alpha: 0, duration: 900, ease: 'Quad.easeIn', onComplete: () => cage.destroy() });
    return spot;
  }

  // down and out, spinning
  fall() {
    this.awake = false;
    const p = this.pic;
    if (this.who.small) { // only lonely: he is small all of a sudden, and flutters off
      p.setTexture(this.who.small).setOrigin(0.5).setScale(150 / p.height).setPosition(p.x, p.y + this.tall * 0.45).setAngle(0);
      this.scene.tweens.add({ targets: p, scale: 96 / p.height, duration: 700, ease: 'Bounce.easeOut' });
      this.scene.tweens.add({ targets: p, x: this.side > 0 ? 130 : 590, y: p.y - 900, delay: 500, duration: 2600, ease: 'Sine.easeInOut', onComplete: () => p.setVisible(false) });
      return;
    }
    if (this.seat) this.scene.tweens.add({ targets: this.seat, y: '+=1400', duration: 900, ease: 'Quad.easeIn', onComplete: () => this.seat.setVisible(false) });
    if (this.scene.textures.exists(this.who.id + '_netted')) { // caught in his own net: he sinks away slowly, wobbling
      this.pose('netted');
      p.setAngle(0);
      this.scene.tweens.add({ targets: p, angle: { from: -6, to: 6 }, duration: 300, yoyo: true, repeat: 4 });
      this.scene.tweens.add({ targets: p, y: p.y + 1100, delay: 900, duration: 2200, ease: 'Sine.easeIn', onComplete: () => p.setVisible(false) });
      this.scene.time.delayedCall(250, () => this.scene.popup(p.x, p.y - 40, 'TANGLED!', '#ffd76a', 44));
      return;
    }
    this.pose('hit');
    this.scene.tweens.add({ targets: p, y: p.y + 1100, x: p.x + this.side * 40, angle: this.side * 300, duration: 1300, ease: 'Quad.easeIn', onComplete: () => p.setVisible(false) });
  }

  destroy() {
    const all = [this.pic, this.seat, ...this.loot].filter(Boolean);
    this.scene.tweens.killTweensOf(all);
    all.forEach((p) => p.destroy());
  }

  // the egg is home: he gives up and sinks away
  leave() {
    if (!this.awake) return;
    this.awake = false;
    this.pose('hit');
    const all = [this.pic, this.seat, ...this.loot].filter(Boolean);
    this.scene.tweens.add({ targets: all, y: '+=700', duration: 900, ease: 'Quad.easeIn', onComplete: () => all.forEach((p) => p.setVisible(false)) });
  }
}
