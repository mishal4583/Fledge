import { GAME_W } from '../utils/Constants.js';

// The creature guarding the gap between two nests. Three behaviours, all on the game clock so they are
// readable and freeze with a pause:
//   patrol: flies across. Wait for it to pass.
//   leap:   jumps up from below; a glow warns where it is coming from.
//   drop:   hangs overhead, shakes, then falls. Only the falling one hurts.
// Two more, which are not a world's creature:
//   swing:  a beehive on a rope, swinging through the middle of the throw.
//   toss:   Pinch throws a net across, after winding up. side: 1 = from the right.
//   tongue: Gulp opens his mouth, shoots his tongue right across, and draws it in again.
export const HIVE = { key: 'hive_swing', kind: 'swing', rx: 48, ry: 52 };
export const NET = { key: 'net_throw', kind: 'toss', rx: 46, ry: 46 };
export const TONGUE = { key: 'gulp_throw', kind: 'tongue', ry: 40, word: 'SLURP!' };
// What the later thieves throw. He holds it up and shakes it, and then:
//   bounce: it hops across in three big bounds.          roll: two of them roll down from his side to the other.
//   lob:    up in a high arc, and down between the nests. loop: out across the top and back along the bottom.
export const SHOTS = {
  dusty: { key: 'dusty_throw', kind: 'bounce', rx: 42, ry: 42, word: 'PRICKLY!', away: 0.38 },
  grumble: { key: 'grumble_throw', kind: 'roll', rx: 42, ry: 42, word: 'SPLAT!', away: 0.46 },
  sizzle: { key: 'sizzle_throw', kind: 'lob', rx: 42, ry: 46, word: 'HOT!', away: 0.4 },
  snatch: { key: 'snatch_throw', kind: 'loop', rx: 42, ry: 42, word: 'OUCH!', away: 0.46 },
};
const BEHIND = 0.22; // how far the second snowball is behind the first
const ROPE = 300, SWING = 0.46;
export default class Threat {
  // from = the nest the egg sits in, to = the nest it is aiming for
  constructor(scene, def, from, to, speed, phase, t, side = 1) {
    this.def = def; this.speed = speed; this.phase = phase;
    this.top = to.baseY; this.bottom = from.baseY;
    this.x = Phaser.Math.Clamp((from.baseX + to.baseX) / 2, 150, GAME_W - 150);
    const key = scene.textures.exists(def.key) ? def.key : 'owl';
    this.sprite = scene.add.image(this.x, (this.top + this.bottom) / 2, key).setDepth(7.5); // in front of nest rims, so it never looks tucked inside one
    this.mark = def.kind === 'leap'
      ? scene.add.image(this.x, this.bottom + 90, 'dot').setDepth(7.4).setTint(def.mark).setVisible(false) : null;
    this.live = true;
    this.side = side;
    if (def.away || def.kind === 'swing' || def.kind === 'toss' || def.kind === 'tongue') {
      this.x = (from.baseX + to.baseX) / 2;
      this.mid = (this.top + this.bottom) / 2 - 118; // where the egg is halfway through its throw
    }
    if (def.kind === 'swing') this.sprite.setOrigin(0.5, 0).setScale(ROPE / (this.sprite.height * 0.775));
    if (def.kind === 'swing') this.mark = scene.add.tileSprite(this.x, this.mid - ROPE + 4, 48, 1152, 'vine').setOrigin(0.5, 1).setDepth(7.4); // the vine it hangs from
    if (def.kind === 'toss') this.sprite.setDisplaySize(104, 104);
    if (def.away) this.sprite.setDisplaySize(98, 98);
    if (def.kind === 'roll') this.twin = scene.add.image(this.x, 0, key).setDepth(7.5).setDisplaySize(98, 98).setVisible(false);
    if (def.kind === 'tongue') this.sprite.setOrigin(side > 0 ? 1 : 0, 0.5).setFlipX(side > 0).setDepth(7.76); // out of his mouth: behind him
    this.cx = this.x; this.cy = this.mid;
    this.update(t);
  }
  // where a thrown thing is after the part k of its way (0–1), from his side to the other
  way(k) {
    const { mid, side } = this, from = side > 0 ? 620 : 100, over = (u) => from + (side > 0 ? -710 : 710) * u;
    switch (this.def.kind) {
      case 'bounce': return [over(k), mid + 92 - Math.abs(Math.sin(Math.PI * 3 * k)) * 190];
      case 'roll': return [over(k), mid - 74 + 260 * k * k - Math.abs(Math.sin(Math.PI * 5 * k)) * 22];
      case 'lob': { const u = k / 0.72; return [from + (this.x - from) * u, mid + 20 - 1240 * u * (1 - u)]; }
      default: { const far = side > 0 ? 100 : 620, a = 2 * Math.PI * k; return [(from + far) / 2 + ((from - far) / 2) * Math.cos(a), mid - 84 * Math.sin(a)]; }
    }
  }
  update(t) {
    const s = this.sprite, d = this.def;
    if (d.away) {
      const u = (((t * this.speed) / 2.9 + this.phase / (Math.PI * 2)) % 1 + 1) % 1, go = 1 - d.away;
      const k = ((u - go) / d.away) * (this.twin ? 1 + BEHIND : 1);
      this.live = k >= 0;
      this.aiming = u > go - 0.2;
      const [x, y] = this.way(Math.max(0, k));
      s.setVisible(this.aiming).setPosition(x + (this.live ? 0 : Math.sin(t * 50) * 6), y).setRotation(t * (this.live ? -8 * this.side : 1));
      this.twin?.setVisible(k >= BEHIND).setPosition(...this.way(Math.max(0, k - BEHIND))).setRotation(t * -8 * this.side);
      return;
    }
    if (d.kind === 'patrol') {
      const a = t * this.speed + this.phase;
      s.x = GAME_W / 2 + Math.sin(a) * 270;
      s.y = (this.top + this.bottom) / 2 - 10 + Math.sin(a * 3) * 6;
      s.setFlipX(Math.cos(a) < 0);
      if (d.flap) { // one pose: squash it like a wingbeat and lean into the turn
        const beat = Math.sin(t * 16);
        s.setScale(1 - beat * 0.04, 1 + beat * 0.08).setAngle(Math.cos(a) * 6);
      }
      return;
    }
    if (d.kind === 'swing') {
      const a = Math.sin(t * this.speed + this.phase) * SWING;
      s.setPosition(this.x, this.mid - ROPE).setRotation(-a);
      this.cx = this.x + Math.sin(a) * ROPE; this.cy = this.mid - ROPE + Math.cos(a) * ROPE;
      return;
    }
    if (d.kind === 'toss') {
      const u = (((t * this.speed) / 2.9 + this.phase / (Math.PI * 2)) % 1 + 1) % 1;
      const k = (u - 0.66) / 0.34;
      this.live = k >= 0;
      s.setVisible(u > 0.48); // winding up beside him, then away
      const start = this.side > 0 ? 610 : 110, end = this.side > 0 ? -90 : 810;
      s.x = this.live ? start + (end - start) * k : start + Math.sin(t * 50) * 6;
      s.y = this.mid + 20 - (this.live ? Math.sin(Math.PI * k) * 60 : 0);
      s.rotation = t * (this.live ? 9 : 2);
      return;
    }
    if (d.kind === 'tongue') {
      const u = (((t * this.speed) / 2.9 + this.phase / (Math.PI * 2)) % 1 + 1) % 1;
      const out = u < 0.62 ? 0 : u < 0.7 ? (u - 0.62) / 0.08 : u < 0.84 ? 1 : 1 - (u - 0.84) / 0.16;
      this.aiming = u > 0.44;
      this.live = out > 0.05;
      const from = this.side > 0 ? 620 : 100, long = Math.max(34, 560 * out);
      s.setVisible(this.aiming).setPosition(from + (this.aiming && !this.live ? Math.sin(t * 50) * 5 : 0), this.mid + 20);
      s.setDisplaySize(long, 70);
      this.tip = from - this.side * long;
      return;
    }
    const period = 3.6 - this.speed * 0.6;
    const u = (((t / period + this.phase / (Math.PI * 2)) % 1) + 1) % 1;
    if (d.kind === 'leap') {
      this.live = u < 0.6;
      s.setVisible(this.live);
      this.mark.setVisible(u > 0.74);
      if (u > 0.74) this.mark.setScale(2 + (u - 0.74) * 9).setAlpha(0.35 + 0.35 * Math.abs(Math.sin(t * 14)));
      if (!this.live) return;
      const k = u / 0.6, apex = this.top - 40, base = this.bottom + 90;
      s.x = this.x + Math.sin(t * 9) * 3;
      s.y = base - (base - apex) * 4 * k * (1 - k);
      s.setFlipY(!!d.dive && k > 0.5).setAngle(Math.sin(t * 12) * 6);
      return;
    }
    const hang = this.top - 210, end = this.bottom + 60;
    this.live = u >= 0.55 && u < 0.85;
    s.setVisible(u < 0.85);
    if (u < 0.55) {
      s.x = this.x + (u > 0.35 ? Math.sin(t * 45) * 6 : 0);
      s.y = hang;
      s.setAlpha(Math.min(1, u / 0.12));
    } else if (this.live) {
      const k = (u - 0.55) / 0.3;
      s.x = this.x; s.y = hang + (end - hang) * k * k;
      s.setAlpha(1);
    }
  }
  hits(x, y) {
    if (!this.live) return false;
    if (this.def.kind === 'swing') return ((x - this.cx) / this.def.rx) ** 2 + ((y - this.cy) / this.def.ry) ** 2 < 1;
    if (this.def.kind === 'tongue') return Math.abs(y - 10 - this.mid - 20) < this.def.ry && (x - this.tip) * this.side > -20;
    const on = (p) => ((x - p.x) / this.def.rx) ** 2 + ((y - p.y) / this.def.ry) ** 2 < 1;
    return on(this.sprite) || (!!this.twin?.visible && on(this.twin));
  }
  leave() {
    const s = this.sprite;
    this.mark?.destroy(); this.twin?.destroy(); this.twin = null;
    s.scene.tweens.add({ targets: s, alpha: 0, y: s.y - 60, duration: 300, onComplete: () => s.destroy() });
  }
  destroy() {
    this.mark?.destroy(); this.twin?.destroy();
    this.sprite.destroy();
  }
}
