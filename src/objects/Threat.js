import { GAME_W } from '../utils/Constants.js';

// The creature guarding the gap between two nests. Three behaviours, all on the game clock so they are
// readable and freeze with a pause:
//   patrol: flies across. Wait for it to pass.
//   leap:   jumps up from below; a glow warns where it is coming from.
//   drop:   hangs overhead, shakes, then falls. Only the falling one hurts.
export default class Threat {
  // from = the nest the egg sits in, to = the nest it is aiming for
  constructor(scene, def, from, to, speed, phase, t) {
    this.def = def; this.speed = speed; this.phase = phase;
    this.top = to.baseY; this.bottom = from.baseY;
    this.x = Phaser.Math.Clamp((from.baseX + to.baseX) / 2, 150, GAME_W - 150);
    const key = scene.textures.exists(def.key) ? def.key : 'owl';
    this.sprite = scene.add.image(this.x, (this.top + this.bottom) / 2, key).setDepth(7.5); // in front of nest rims, so it never looks tucked inside one
    this.mark = def.kind === 'leap'
      ? scene.add.image(this.x, this.bottom + 90, 'dot').setDepth(7.4).setTint(def.mark).setVisible(false) : null;
    this.live = true;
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
