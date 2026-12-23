// A young bird freed from the thief's cage together with a stolen egg. It carries the egg in its feet beside the big
// one, and sits on the rim of each nest the big one lands in, the egg put down in the nest at its side. Like the lost
// egg on its string it is only looked after, never in the way: it has no part in landing or missing.
// It answers to everything the game asks of that egg (follow, hop, setCracks, destroy, hurry).
import { GAME_W } from '../utils/Constants.js';
import { friendTex } from '../utils/Story.js';

const TALL = 82;    // the bird sitting
const FLY = 132;    // the flying pictures' canvas
const TOE = 0.28;   // the toe tips on the flying pictures: below their middle, as a share of their height
const EGG = 46;
const BESIDE = 44;  // the egg in the nest, from the middle
const FLAP = 0.12;  // s a wing stays up, or down

export default class Friend {
  // bird: friendOf(world); cracks: 0–3, how close the egg is to hatching
  constructor(scene, bird, eggKey, x, y, cracks = 0) {
    this.scene = scene; this.bird = bird;
    this.x = x; this.y = y - TALL; this.ex = x; this.ey = y;
    this.dir = 1; this.hurry = 14; this.bump = 0; this.held = false; this.flying = false; this.shiver = 0;
    this.pic = scene.add.image(this.x, this.y, friendTex(scene, bird, 'sit')).setDepth(5.8);
    this.egg = scene.add.image(x, y, eggKey).setDepth(5.95);
    this.eggSize = EGG / this.egg.height;
    this.egg.setScale(this.eggSize);
    this.crack = scene.add.image(x, y, 'crack1').setDepth(5.96);
    this.setCracks(cracks);
  }

  get name() { return this.bird.name; }
  get eggPic() { return this.egg; }

  setCracks(n) {
    this.crack.setVisible(n > 0);
    if (n > 0) this.crack.setTexture('crack' + Math.min(3, n));
  }

  has(pose) { return this.scene.textures.exists(this.bird.id + '_' + pose); }

  // a still picture, `tall` high
  show(pose, tall = TALL) {
    this.pic.setTexture(friendTex(this.scene, this.bird, pose));
    this.pic.setScale(tall / this.pic.height);
  }

  // in flight: the two wing pictures in turn, or the one picture squashed while they have not loaded
  wings(t) {
    if (this.has('fly')) {
      const down = this.has('fly_down') && Math.floor(t / FLAP) % 2 === 1;
      this.show(down ? 'fly_down' : 'fly', FLY);
    } else {
      this.show('sit');
      this.pic.setScale(this.pic.scaleX * 1.08, this.pic.scaleY * (0.86 + Math.abs(Math.sin(t * 26)) * 0.14));
    }
  }

  // where its egg hangs while it flies: under its toes
  get toe() { return this.has('fly') ? FLY * TOE + EGG * 0.42 : TALL * 0.5 + EGG * 0.3; }

  // flying: just behind and above the big egg; otherwise on the rim of its nest, towards the middle
  follow(dt, t, egg, nest, flying) {
    this.bump = Math.max(0, this.bump - dt * 6);
    this.shiver = Math.max(0, this.shiver - dt);
    if (this.held) { this.place(t); return; }
    if (this.diving && this.flyDive(t)) return;
    let bx, by;
    if (flying) {
      if (Math.abs(egg.vx) > 20) this.dir = egg.vx > 0 ? 1 : -1;
      bx = egg.x - this.dir * 64; by = egg.y - 96;
    } else {
      this.dir = nest.x < GAME_W / 2 ? 1 : -1;
      bx = Phaser.Math.Clamp(nest.x + this.dir * (nest.halfWidth + 34), 44, GAME_W - 44);
      by = nest.baseY - 6 - TALL / 2;
    }
    const k = 1 - Math.exp(-this.hurry * dt);
    this.x += (bx - this.x) * k; this.y += (by - this.y) * k;
    this.hurry = Math.min(14, this.hurry + dt * 9);
    this.flying = flying || Math.hypot(bx - this.x, by - this.y) > 16; // it sits only once it is there
    let tx, ty;
    if (this.flying) { tx = this.x; ty = this.y + this.toe; }
    else { tx = nest.x + this.dir * Math.min(BESIDE, nest.halfWidth * 0.6); ty = nest.baseY - 8; }
    const j = 1 - Math.exp(-18 * dt);
    this.ex += (tx - this.ex) * j; this.ey += (ty - this.ey) * j;
    this.place(t);
  }

  place(t) {
    if (!this.held) {
      if (this.flying) this.wings(t); else this.show('sit');
      // the pictures face right: in flight it looks where it goes, sitting it looks at the big egg
      this.pic.setFlipX(this.flying ? this.dir < 0 : this.dir > 0);
    }
    const b = this.bump;
    this.pic.setPosition(this.x, this.y + (this.flying || this.held ? Math.sin(t * 5) * 3 : Math.sin(t * 3) * 2));
    if (b > 0) this.pic.setScale(this.pic.scaleX * (1 + b * 0.18), this.pic.scaleY * (1 - b * 0.18));
    this.pic.setAngle(this.shiver > 0 ? Math.sin(t * 44) * 14 * Math.min(1, this.shiver * 3) : 0); // shaking a drop off
    if (!this.egg) return;
    this.egg.setPosition(this.ex, this.ey).setAngle(this.flying && !this.held ? Math.sin(t * 9) * 8 : Math.sin(t * 2.4) * 4);
    this.crack.setPosition(this.ex, this.ey).setAngle(this.egg.angle).setScale(this.egg.scaleX, this.egg.scaleY);
  }

  hop() { this.bump = 1; }

  // The practice dive: it flies the throw first, along `points` (where the big egg would go) in `ms`, then comes back.
  dive(points, ms) { this.diving = { points, ms, t0: this.scene.time.now }; }
  flyDive(t) {
    const d = this.diving, u = (this.scene.time.now - d.t0) / d.ms;
    if (u >= 1) { this.diving = null; this.hurry = 2; return false; }
    const i = u * (d.points.length - 1), a = d.points[Math.floor(i)], b = d.points[Math.min(d.points.length - 1, Math.floor(i) + 1)], f = i % 1;
    const x = a.x + (b.x - a.x) * f, y = a.y + (b.y - a.y) * f - 30;
    if (Math.abs(x - this.x) > 0.5) this.dir = x > this.x ? 1 : -1;
    this.x = x; this.y = y; this.flying = true;
    this.ex = x; this.ey = y + this.toe;
    this.place(t);
    return true;
  }

  // Locked up: small and scared, its egg beside it, both kept where they are put.
  hold(x, y, ex, ey) {
    this.held = true;
    this.x = x; this.y = y; this.ex = ex; this.ey = ey;
    this.show('sad', TALL * 0.72);
    this.pic.setFlipX(false);
  }

  // Out of the cage. It glides to its place unless `now`.
  release(now = false) {
    this.held = false;
    this.hurry = now ? 14 : 2.5;
  }

  // Home: the egg goes into the nest (the family scene takes it from here), and the bird stays to say thank you.
  dropEgg() { this.egg.destroy(); this.crack.destroy(); this.egg = this.crack = null; }

  destroy() { [this.pic, this.egg, this.crack].forEach((o) => o?.destroy()); }
}
