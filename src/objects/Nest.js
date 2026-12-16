// Nests have personalities: normal, flower (petals + pollen), bee (orbiting bees),
// frozen (frost tint + slippery wiggle). Textures are 176x136, rim at y=48 → sprites at y+20.
export default class Nest {
  constructor(scene, x, y, { scale = 1, moving = null, type = 'normal', bonus = 1 } = {}) {
    this.scene = scene;
    this.baseX = x; this.baseY = y;
    this.scaleVal = scale;
    this.moving = moving;
    this.type = type; this.bonus = bonus;
    this.back = scene.add.image(x, y + 20, 'nestBack').setDepth(5).setScale(scale);
    this.front = scene.add.image(x, y + 20, 'nestFront').setDepth(7).setScale(scale);
    this.halfWidth = 72 * scale;
    this.extras = [];
    // A branch from the nearer edge holds up a still nest (painted art only).
    if (!moving && scene.textures.exists('branch')) {
      const left = x < 360;
      // 0.55 is the height of the wood inside the picture; it meets the underside of the bowl.
      this.branch = scene.add.image(left ? -20 : 740, y + 20 + 33 * scale, 'branch').setDepth(4.5).setOrigin(left ? 0 : 1, 0.55).setFlipX(!left);
      this.branch.setScale(((left ? x : 720 - x) + 60) / this.branch.width);
    }
    if (type === 'flower') {
      this.petalOff = [[-52, -6, -0.7], [52, -6, 0.7], [-30, -20, -0.2], [30, -20, 0.2]];
      this.petalOff.forEach(([ox, oy, rot]) => {
        const p = scene.add.image(x + ox * scale, y + oy * scale, 'petal').setDepth(7.1).setScale(scale * 1.2).setRotation(rot);
        this.extras.push(p);
      });
    }
    if (type === 'bee') {
      for (let i = 0; i < 2; i++) this.extras.push(scene.add.image(x, y, 'bee').setDepth(7.1).setScale(scale));
    }
    if (type === 'frozen') {
      this.back.setTint(0xbfe0ff);
      this.front.setTint(0xcfe8ff);
    }
    if (bonus > 1) {
      this.tag = scene.add.text(x, y - 60 * scale - 24, '+' + bonus, {
        fontFamily: '"Baloo 2", sans-serif', fontSize: '32px', fontStyle: '800', color: '#ffe9a8',
      }).setOrigin(0.5).setDepth(8).setStroke('#57703f', 6);
    }
  }
  // A crumbling nest looks dry and cracked, and shakes harder the closer it is to giving way.
  setCrumbly() {
    this.crumbly = true;
    if (this.scene.textures.exists('nestBackDry')) {
      this.back.setTexture('nestBackDry'); this.front.setTexture('nestFrontDry');
    } else {
      this.back.setTint(0xb9a08a);
      this.front.setTint(0xc9ac92);
    }
  }
  wobble(k, t) {
    const a = Math.sin(t * 40) * 0.09 * k * k;
    this.back.rotation = a; this.front.rotation = a;
  }
  crumble() { this.back.setAlpha(0.3); this.front.setAlpha(0.3); }
  restore() { // after a rescue the nest holds (no second collapse)
    this.crumbly = false;
    this.back.setTexture('nestBack'); this.front.setTexture('nestFront');
    [this.back, this.front].forEach((s) => { s.setAlpha(1).clearTint(); s.rotation = 0; });
  }
  xAt(t) { return this.baseX + (this.moving ? Math.sin(t * this.moving.speed + this.moving.phase) * this.moving.amp : 0); }
  get x() { return this.back.x; }
  update(t) {
    const nx = this.xAt(t);
    this.back.x = nx; this.front.x = nx;
    if (this.tag) this.tag.x = nx;
    if (this.type === 'flower') {
      this.extras.forEach((p, i) => { p.x = nx + this.petalOff[i][0] * this.scaleVal; });
    } else if (this.type === 'bee') {
      this.extras.forEach((b, i) => {
        const a = t * 2.6 + i * Math.PI;
        b.x = nx + Math.cos(a) * 58 * this.scaleVal;
        b.y = this.baseY - 24 + Math.sin(a * 2.3) * 16;
        b.setFlipX(Math.sin(a) > 0);
        b.setDepth(Math.sin(a) > 0 ? 7.1 : 4.9);
      });
    }
  }
  // Returns particle tint + whether landing is slippery.
  landFx() {
    if (this.type === 'flower') {
      this.scene.tweens.add({ targets: this.extras, scale: this.scaleVal * 1.6, duration: 140, yoyo: true, ease: 'Sine.easeOut' });
      return { tint: 0xf2b8c6, slippery: false };
    }
    if (this.type === 'frozen') return { tint: 0xcfe8ff, slippery: true };
    return { tint: 0xffffff, slippery: false };
  }
  // Re-triggerable: a second call mid-tween restarts from the true rest pose instead of
  // yoyo-ing back to a half-squashed scale/offset.
  bounce() {
    if (this._bounceTween) this._bounceTween.stop();
    this.back.scaleY = this.scaleVal; this.front.scaleY = this.scaleVal;
    this._bounceTween = this.scene.tweens.add({ targets: [this.back, this.front], scaleY: this.scaleVal * 0.8, duration: 90, yoyo: true, ease: 'Sine.easeOut' });
  }
  recoil() {
    if (this._recoilTween) this._recoilTween.stop();
    this.back.y = this.baseY + 20; this.front.y = this.baseY + 20;
    this._recoilTween = this.scene.tweens.add({ targets: [this.back, this.front], y: this.baseY + 30, duration: 80, yoyo: true, ease: 'Sine.easeOut' });
  }
  fadeOut() {
    const all = [this.back, this.front, ...this.extras, this.tag, this.branch].filter(Boolean);
    this.scene.tweens.add({ targets: all, alpha: 0, duration: 350, onComplete: () => this.destroy() });
  }
  destroy() {
    this.back.destroy(); this.front.destroy();
    this.extras.forEach((e) => e.destroy());
    if (this.tag) this.tag.destroy();
    if (this.branch) this.branch.destroy();
  }
}
