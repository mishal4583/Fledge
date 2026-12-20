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
    if (def.kind === 'swing' || def.kind === 'toss' || def.kind === 'tongue') {
      this.x = (from.baseX + to.baseX) / 2;
      this.mid = (this.top + this.bottom) / 2 - 118; // where the egg is halfway through its throw
    }
    if (def.kind === 'swing') this.sprite.setOrigin(0.5, 0).setScale(ROPE / (this.sprite.height * 0.775));
    if (def.kind === 'swing') this.mark = scene.add.tileSprite(this.x, this.mid - ROPE + 4, 48, 1152, 'vine').setOrigin(0.5, 1).setDepth(7.4); // the vine it hangs from
    if (def.kind === 'toss') this.sprite.setDisplaySize(104, 104);
    if (def.kind === 'tongue') this.sprite.setOrigin(side > 0 ? 1 : 0, 0.5).setFlipX(side > 0).setDepth(7.76); // out of his mouth: behind him
    this.cx = this.x; this.cy = this.mid;
    this.update(t);
  }
  update(t) {
    const s = this.sprite, d = this.def;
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
    return ((x - this.sprite.x) / this.def.rx) ** 2 + ((y - this.sprite.y) / this.def.ry) ** 2 < 1;
  }
  leave() {
    const s = this.sprite;
    if (this.mark) this.mark.destroy();
    s.scene.tweens.add({ targets: s, alpha: 0, y: s.y - 60, duration: 300, onComplete: () => s.destroy() });
  }
  destroy() {
    if (this.mark) this.mark.destroy();
    this.sprite.destroy();
  }
}
