// The egg is a character: face sprite rides on top with moods and blinking.
export default class Egg extends Phaser.GameObjects.Image {
  constructor(scene, x, y) {
    super(scene, x, y, 'egg');
    scene.add.existing(this);
    this.setDepth(6).setOrigin(0.5, 0.6);
    this.vx = 0; this.vy = 0; this.golden = false;
    this.face = scene.add.image(x, y - 10, 'faceIdle').setDepth(6.5);
    this.mood = 'idle';
    this.blinkT = 2 + Math.random() * 2;
    this.blinking = 0;
  }
  setGolden(g) {
    this.golden = g;
    this.setTexture(g ? 'eggGold' : 'egg');
    if (g) this.scene.tweens.add({ targets: this, alpha: 0.7, yoyo: true, repeat: 3, duration: 110 });
  }
  setMood(m) {
    if (this.mood === m) return;
    this.mood = m;
    const map = { idle: 'faceIdle', fly: 'faceWow', scared: 'faceScared', happy: 'faceHappy' };
    this.face.setTexture(map[m] || 'faceIdle');
  }
  tick(dt) {
    if (this.mood === 'idle') {
      if (this.blinking > 0) {
        this.blinking -= dt;
        if (this.blinking <= 0) this.face.setTexture('faceIdle');
      } else {
        this.blinkT -= dt;
        if (this.blinkT <= 0) {
          this.face.setTexture('faceBlink');
          this.blinking = 0.13;
          this.blinkT = 2 + Math.random() * 3;
        }
      }
    }
    const r = this.rotation;
    this.face.x = this.x + 10 * Math.sin(r);
    this.face.y = this.y - 10 * Math.cos(r);
    this.face.rotation = r;
    this.face.setScale(this.scaleX, this.scaleY);
  }
  launch(vx, vy) {
    this.vx = vx; this.vy = vy;
    this.setMood('fly');
    this.scene.tweens.add({ targets: this, scaleX: 0.82, scaleY: 1.18, duration: 110, yoyo: true });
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
    this.scene.tweens.add({ targets: this, scaleX: 1.25, scaleY: 0.72, duration: 90, yoyo: true, ease: 'Sine.easeOut', onComplete: () => this.setScale(1) });
  }
}
