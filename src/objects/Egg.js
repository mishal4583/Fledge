// The egg is a character: face sprite rides on top with moods and blinking.
export default class Egg extends Phaser.GameObjects.Image {
  constructor(scene, x, y) {
    super(scene, x, y, 'egg');
    scene.add.existing(this);
    this.base = 1.2; // drawn a little larger than life: the egg is the character
    this.setDepth(6).setOrigin(0.5, 0.6).setScale(this.base);
    this.vx = 0; this.vy = 0; this.golden = false;
    this.face = scene.add.image(x, y - 10, 'faceIdle').setDepth(6.5);
    // Painted eggs carry their own face: one picture per mood, and the drawn overlay stays hidden.
    this.painted = scene.textures.exists('eggWow');
    if (this.painted) this.face.setVisible(false);
    this.mood = 'idle';
    this.blinkT = 2 + Math.random() * 2;
    this.blinking = 0;
  }
  // The chosen colour only tints the plain egg; a golden egg always shows its own gold.
  applySkin(tint) {
    this.skinTint = tint;
    if (this.painted && this.golden) this.setTint(0xffd060); // gold is a tint on the painted egg
    else if (this.golden || tint === 0xffffff) this.clearTint();
    else this.setTint(tint);
  }
  setGolden(g) {
    this.golden = g;
    if (this.painted) this.showMood(this.mood);
    else this.setTexture(g ? 'eggGold' : 'egg');
    this.applySkin(this.skinTint ?? 0xffffff);
    if (g) this.scene.tweens.add({ targets: this, alpha: 0.7, yoyo: true, repeat: 3, duration: 110 });
  }
  setMood(m) {
    if (this.mood === m) return;
    this.mood = m;
    this.showMood(m);
  }
  showMood(m) {
    if (this.painted) {
      const art = { idle: 'egg', blink: 'eggBlink', fly: 'eggWow', scared: 'eggScared', happy: 'eggHappy' }[m] || 'egg';
      this.setTexture(this.scene.textures.exists(art) ? art : 'egg');
    } else {
      this.face.setTexture({ idle: 'faceIdle', blink: 'faceBlink', fly: 'faceWow', scared: 'faceScared', happy: 'faceHappy' }[m] || 'faceIdle');
    }
  }
  tick(dt) {
    if (this.mood === 'idle') {
      if (this.blinking > 0) {
        this.blinking -= dt;
        if (this.blinking <= 0) this.showMood('idle');
      } else {
        this.blinkT -= dt;
        if (this.blinkT <= 0) {
          this.showMood('blink');
          this.blinking = 0.13;
          this.blinkT = 2 + Math.random() * 3;
        }
      }
    }
    const r = this.rotation;
    this.face.x = this.x + 10 * this.base * Math.sin(r);
    this.face.y = this.y - 10 * this.base * Math.cos(r);
    this.face.rotation = r;
    this.face.setScale(this.scaleX, this.scaleY);
  }
  launch(vx, vy) {
    this.vx = vx; this.vy = vy;
    this.setMood('fly');
    this.scene.tweens.add({ targets: this, scaleX: 0.82 * this.base, scaleY: 1.18 * this.base, duration: 110, yoyo: true });
  }
  step(dt, windAx, g) {
    // Semi-implicit Euler — velocity first, then position: stable under gravity.
    this.vx += windAx * dt;
    this.vy += g * dt;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.rotation += this.vx * 0.132 * dt;
  }
  settle(nest) {
    this.vx = 0; this.vy = 0; this.rotation = 0;
    this.x = nest.x; this.y = nest.baseY - 16 * nest.scaleVal;
    this.scene.tweens.add({ targets: this, scaleX: 1.25 * this.base, scaleY: 0.72 * this.base, duration: 90, yoyo: true, ease: 'Sine.easeOut', onComplete: () => this.setScale(this.base) });
  }
}
