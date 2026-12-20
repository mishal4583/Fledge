import Bubble from './Bubble.js';

// Nests have personalities: normal, flower (petals + pollen), bee (orbiting bees),
// frozen (frost tint + slippery wiggle). Textures are 176x136, rim at y=48 → sprites at y+20.
export default class Nest {
  constructor(scene, x, y, { scale = 1, moving = null, type = 'normal', bonus = 1, world = null, home = false, tag = '', plain = false, spring = false, honey = false, frost = false, fake = false, bubble = 0 } = {}) {
    this.scene = scene;
    this.plain = plain; // the shared wicker nest even where the world has its own
    this.spring = spring; // a mushroom instead of a nest
    this.sticky = frost ? 2 : honey ? 1 : 0; // pulls it takes to get out of the honey, or of the ice
    this.frost = frost;
    this.fake = fake;     // a trick: it falls apart when the egg lands in it
    this.baseX = x; this.baseY = y;
    this.scaleVal = scale;
    this.moving = moving;
    this.type = type; this.bonus = bonus;
    this.back = scene.add.image(x, y + 20, 'nestBack').setDepth(5).setScale(scale);
    this.front = scene.add.image(x, y + 20, 'nestFront').setDepth(7).setScale(scale);
    this.halfWidth = 72 * scale;
    this.extras = [];
    if (type === 'flower') {
      this.petalOff = [[-52, -6, -0.7], [52, -6, 0.7], [-30, -20, -0.2], [30, -20, 0.2]];
      this.petalOff.forEach(([ox, oy, rot]) => {
        const p = scene.add.image(x + ox * scale, y + oy * scale, 'petal').setDepth(7.1).setRotation(rot);
        p.setScale((28 / p.height) * scale);
        this.extras.push(p);
      });
    }
    if (type === 'bee') {
      for (let i = 0; i < 2; i++) {
        const b = scene.add.image(x, y, 'bee').setDepth(7.1);
        this.extras.push(b.setScale((42 / b.height) * scale));
      }
    }
    if (bonus > 1 || tag) {
      this.tag = scene.add.text(x, y - 60 * scale - 24, tag || '+' + bonus, {
        fontFamily: '"Baloo 2", sans-serif', fontSize: '32px', fontStyle: '800', color: '#ffe9a8',
      }).setOrigin(0.5).setDepth(8).setStroke('#57703f', 6);
    }
    // the last nest of a level flies a little flag
    if (home) this.flag = scene.add.image(x + 70 * scale, y - 18 * scale, 'home_flag').setOrigin(0.5, 1).setDepth(4.9);
    this.flag?.setScale((142 * scale) / this.flag.height);
    if (honey || frost) this.honey = scene.add.image(x, y + 20, frost ? 'ice_block' : 'honey_drip').setDepth(7.05).setScale(scale);
    if (bubble) { // nothing but a bubble: the nest is only there to be landed in
      this.bubble = new Bubble(scene, this, bubble);
      this.back.setVisible(false); this.front.setVisible(false);
    }
    this.setWorld(world);
    if (fake) { // easy to tell: it hangs crooked, with the thief's buttons and a feather of his in it
      [this.back, this.front].forEach((o) => o.setAngle(-8));
      this.extras.push(scene.add.image(x, y + 20, 'fake_mark').setDepth(7.1).setScale(scale).setAngle(-8));
    }
  }
  // the egg pulls: out of the honey at once, out of the ice at the second try
  pullFree() {
    this.sticky--;
    if (this.sticky) { this.honey.setTexture('ice_block_cracked'); this.bounce(); return; }
    this.scene.tweens.add({ targets: this.honey, alpha: 0.45, scaleY: this.scaleVal * 1.2, duration: 220, ease: 'Quad.easeOut' });
    this.bounce();
  }
  // a mushroom has a dent for the egg: the whole cap is behind it, the near side of the dent in front
  squash(on) {
    const key = on ? 'mushroom_squash' : 'mushroom_rest';
    this.back.setTexture(key); this.front.setTexture(key + '_front');
  }
  // The world decides what the nest is made of and what holds it up.
  setWorld(world) {
    const tex = this.scene.textures;
    this.art = !this.plain && world && world.art && tex.exists('nestBack_' + world.art) ? '_' + world.art : '';
    this.skin();
    const key = world && world.art && tex.exists('branch_' + world.art) ? 'branch_' + world.art : 'branch';
    // A perch from the nearer edge holds up a still nest (painted art only).
    if (this.moving || this.bubble || !tex.exists(key)) return;
    const left = this.baseX < 360;
    if (!this.branch) {
      this.branch = this.scene.add.image(left ? -20 : 740, this.baseY + 20 + 29 * this.scaleVal, key)
        .setDepth(4.5).setOrigin(left ? 0 : 1, 0.5).setFlipX(!left);
    } else this.branch.setTexture(key);
    this.branch.setScale(((left ? this.baseX : 720 - this.baseX) + 60) / this.branch.width);
  }
  // The nest design you chose, worn by the nest you sit in ('' = the world's own).
  setDesign(suffix) {
    this.design = suffix && this.scene.textures.exists('nestBack' + suffix) ? suffix : '';
    this.skin();
  }
  // Textures and tint for the current world, design and state.
  skin() {
    const tex = this.scene.textures, art = this.design || this.art;
    const dry = this.crumbly && tex.exists('nestBackDry' + art);
    this.back.setTexture((dry ? 'nestBackDry' : 'nestBack') + art);
    this.front.setTexture((dry ? 'nestFrontDry' : 'nestFront') + art);
    if (this.spring) this.squash(false);
    this.back.clearTint(); this.front.clearTint();
    if (this.moon) { this.back.setTint(0xcdbcff); this.front.setTint(0xdcd0ff); }
    else if (this.crumbly && !dry) { this.back.setTint(0xb9a08a); this.front.setTint(0xc9ac92); }
    else if (this.type === 'frozen' && art !== '_ice') { this.back.setTint(0xbfe0ff); this.front.setTint(0xcfe8ff); }
  }
  // A crumbling nest looks dry and cracked, and shakes harder the closer it is to giving way.
  setCrumbly() {
    this.crumbly = true;
    this.skin();
  }
  // A moon nest is there for `on` seconds, then gone for a moment. It holds only while you can see it.
  setMoon(t, on) {
    this.moon = { t0: t, on, period: on + 1.2 };
    // a pale glow marks it out, and goes with it
    this.glow = this.scene.add.image(this.baseX, this.baseY + 14, 'dot').setDepth(4.8)
      .setScale(8 * this.scaleVal, 5.6 * this.scaleVal).setTint(0xcbb8ff).setBlendMode(Phaser.BlendModes.ADD);
    this.extras.push(this.glow);
    this.skin();
  }
  solid(t) { return !this.moon || (t - this.moon.t0) % this.moon.period < this.moon.on; }
  // landed in: it stays from now on
  wake() {
    if (!this.moon) return;
    this.moon = null;
    this.skin();
    this.fade(1);
    this.glow?.setVisible(false);
  }
  fade(alpha) {
    [this.back, this.front, this.branch, this.flag].forEach((o) => o?.setAlpha(alpha));
    this.glow?.setAlpha(alpha * 0.75);
  }
  wobble(k, t) {
    const a = Math.sin(t * 40) * 0.09 * k * k;
    this.back.rotation = a; this.front.rotation = a;
  }
  crumble() { this.back.setAlpha(0.3); this.front.setAlpha(0.3); }
  restore() { // after a rescue the nest holds (no second collapse)
    this.crumbly = false;
    this.skin();
    [this.back, this.front].forEach((o) => { o.setAlpha(1); o.rotation = 0; });
  }
  xAt(t) { return this.baseX + (this.moving ? Math.sin(t * this.moving.speed + this.moving.phase) * this.moving.amp : 0); }
  get x() { return this.back.x; }
  update(t) {
    if (this.moon) {
      const u = (t - this.moon.t0) % this.moon.period, left = this.moon.on - u;
      // fades in quickly, flickers just before it goes, and stays a faint ghost while away
      this.fade(left <= 0 ? 0.14 : left < 0.5 ? 0.6 + 0.4 * Math.cos(u * 28) : Math.min(1, 0.25 + u * 4));
    }
    const nx = this.xAt(t);
    this.back.x = nx; this.front.x = nx;
    if (this.honey) this.honey.x = nx;
    this.bubble?.float(nx, t);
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
      this.scene.tweens.add({ targets: this.extras, scale: (38 / this.extras[0].height) * this.scaleVal, duration: 140, yoyo: true, ease: 'Sine.easeOut' });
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
    const all = [this.back, this.front, ...this.extras, this.tag, this.branch, this.flag, this.honey, this.bubble?.pic].filter(Boolean);
    this.scene.tweens.add({ targets: all, alpha: 0, duration: 350, onComplete: () => this.destroy() });
  }
  destroy() {
    this.back.destroy(); this.front.destroy();
    this.extras.forEach((e) => e.destroy());
    if (this.tag) this.tag.destroy();
    if (this.branch) this.branch.destroy();
    this.flag?.destroy();
    this.honey?.destroy();
    this.bubble?.destroy();
  }
}
