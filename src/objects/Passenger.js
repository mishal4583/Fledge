// A lost little egg on its way home. It sits beside the big one in the nest, and trails behind it on a
// string through the air. It is only looked after, never in the way: it has no part in landing or missing.
const TALL = 50;
const BESIDE = 44;

export default class Passenger {
  // cracks: 0–3, how close it is to hatching
  constructor(scene, key, x, y, cracks = 0) {
    this.scene = scene;
    this.x = x; this.y = y; this.hurry = 14; this.side = 1;
    this.string = scene.add.graphics().setDepth(5.94);
    this.pic = scene.add.image(x, y, key).setDepth(5.95);
    this.size = TALL / this.pic.height;
    this.pic.setScale(this.size);
    this.crack = scene.add.image(x, y, 'crack1').setDepth(5.96);
    this.setCracks(cracks);
  }

  get eggPic() { return this.pic; }

  setCracks(n) {
    this.crack.setVisible(n > 0);
    if (n > 0) this.crack.setTexture('crack' + Math.min(3, n));
  }

  // In the thief's cage, kept where it is put; out of it, it glides to its place unless `now`.
  hold(x, y) { this.held = true; this.x = x; this.y = y; }
  release(now = false) { this.held = false; this.hurry = now ? 14 : 2.5; }

  // flying: behind the egg; otherwise: in the nest, at its side
  follow(dt, t, egg, nest, flying) {
    if (this.held) {
      this.pic.setPosition(this.x, this.y).setAngle(Math.sin(t * 2.4) * 4);
      this.crack.setPosition(this.x, this.y).setAngle(this.pic.angle);
      this.string.clear();
      return;
    }
    let tx, ty;
    if (flying) {
      if (Math.abs(egg.vx) > 20) this.side = egg.vx > 0 ? -1 : 1;
      tx = egg.x + this.side * 34; ty = egg.y + 30;
    } else {
      this.side = nest.x < 360 ? 1 : -1; // towards the middle: a companion bird perches there, outside the nest
      tx = nest.x + this.side * Math.min(BESIDE, nest.halfWidth * 0.6); ty = nest.baseY - 8;
    }
    const k = 1 - Math.exp(-this.hurry * dt);
    this.x += (tx - this.x) * k; this.y += (ty - this.y) * k;
    this.hurry = Math.min(14, this.hurry + dt * 9);
    this.pic.setPosition(this.x, this.y).setAngle(flying ? Math.sin(t * 16) * 14 : Math.sin(t * 2.4) * 4);
    this.crack.setPosition(this.x, this.y).setAngle(this.pic.angle).setScale(this.pic.scaleX, this.pic.scaleY);
    this.string.clear();
    if (!flying) return;
    this.string.lineStyle(4, 0xfff3c4, 0.9).beginPath().moveTo(egg.x, egg.y - 6);
    for (let i = 1; i <= 6; i++) {
      const u = i / 6;
      this.string.lineTo(egg.x + (this.x - egg.x) * u, egg.y - 6 + (this.y - TALL / 2 - egg.y + 6) * u + Math.sin(Math.PI * u) * 10);
    }
    this.string.strokePath();
  }

  hop() {
    this.scene.tweens.killTweensOf(this.pic);
    this.pic.setScale(this.size);
    this.scene.tweens.add({ targets: this.pic, scaleX: this.size * 1.25, scaleY: this.size * 0.78, duration: 90, yoyo: true, ease: 'Sine.easeOut' });
  }

  destroy() { [this.string, this.pic, this.crack].forEach((o) => o.destroy()); }
}
