// The egg is a character with moods and blinking. Each world gives it a new shell.
const SUFFIX = { idle: '', blink: 'Blink', fly: 'Wow', scared: 'Scared', happy: 'Happy' };
const FACES = { idle: 'faceIdle', blink: 'faceBlink', fly: 'faceWow', scared: 'faceScared', happy: 'faceHappy' };
const MARK_DROP = 16, MARK_SIZE = 20; // the mark: how far below the middle, and how big

export default class Egg extends Phaser.GameObjects.Image {
  constructor(scene, x, y) {
    super(scene, x, y, 'egg');
    scene.add.existing(this);
    this.base = 1.2; // drawn a little larger than life: the egg is the character
    this.setDepth(6).setOrigin(0.5, 0.6).setScale(this.base);
    this.vx = 0; this.vy = 0; this.golden = false;
    this.shell = 'egg'; this.shellHalo = null;
    // a soft glow behind the egg: makes dark shells readable, and marks the golden egg
    this.halo = scene.add.image(x, y, 'dot').setDepth(5.9).setScale(5.6).setBlendMode(Phaser.BlendModes.ADD).setVisible(false);
    this.face = scene.add.image(x, y - 10, 'faceIdle').setDepth(6.5);
    // Painted eggs carry their own face: one picture per mood, and the drawn overlay stays hidden.
    this.painted = scene.textures.exists('eggWow');
    if (this.painted) this.face.setVisible(false);
    // the mark it was found with, at the foot of its shell: one petal lights up with every world crossed
    this.mark = scene.add.image(x, y, 'mark0').setDepth(6.4);
    this.mood = 'idle';
    this.blinkT = 2 + Math.random() * 2;
    this.blinking = 0;
  }
  setShell(prefix, halo) {
    this.shell = this.scene.textures.exists(prefix) ? prefix : 'egg';
    this.shellHalo = halo;
    this.refresh();
  }
  setMark(petals) { this.mark.setTexture('mark' + Math.min(8, petals)); }
  // Flip over into a new shell (entering a world).
  morph(prefix, halo) {
    this.scene.tweens.add({
      targets: this, scaleX: 0.05, duration: 130,
      onComplete: () => {
        this.setShell(prefix, halo);
        this.scene.tweens.add({ targets: this, scaleX: this.base, duration: 220, ease: 'Back.easeOut', onComplete: () => this.setScale(this.base) });
      },
    });
  }
  // The chosen colour only tints the plain cream egg.
  applySkin(tint) {
    this.skinTint = tint;
    this.refresh();
  }
  // the glow (three perfects in a row): soft light around it until the next landing
  setGlowing(g) {
    this.glowing = g;
    this.refresh();
    if (g) this.scene.tweens.add({ targets: this.halo, scale: { from: 4.2, to: 6.4 }, duration: 520, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    else { this.scene.tweens.killTweensOf(this.halo); this.halo.setScale(5.6); }
  }
  setGolden(g) {
    this.golden = g;
    this.refresh();
    if (g) this.scene.tweens.add({ targets: this, alpha: 0.7, yoyo: true, repeat: 3, duration: 110 });
  }
  refresh() {
    this.showMood(this.mood);
    const glow = this.golden ? 0xffd24a : this.glowing ? 0xfff0a0 : this.shellHalo;
    this.halo.setVisible(glow !== null);
    if (glow !== null) {
      // added light lifts a dark shell off a dark nest; gold is painted normally so it stays gold on a bright sky
      this.halo.setTint(glow).setBlendMode(this.golden ? Phaser.BlendModes.NORMAL : Phaser.BlendModes.ADD)
        .setAlpha(this.golden ? 1 : 0.9);
    }
    const tint = this.shell === 'egg' && !this.golden ? this.skinTint ?? 0xffffff : 0xffffff;
    if (tint === 0xffffff) this.clearTint(); else this.setTint(tint);
  }
  setMood(m) {
    if (this.mood === m) return;
    this.mood = m;
    this.showMood(m);
  }
  showMood(m) {
    if (this.painted) {
      const key = this.shell + SUFFIX[m];
      const tex = this.scene.textures;
      // a shell whose other faces have not arrived yet keeps its resting face rather than turning cream
      const rest = this.shell !== 'egg' && tex.exists(this.shell) ? this.shell : 'egg';
      this.setTexture(tex.exists(key) ? key : rest !== 'egg' ? rest : tex.exists('egg' + SUFFIX[m]) ? 'egg' + SUFFIX[m] : 'egg');
    } else {
      this.setTexture(this.golden ? 'eggGold' : 'egg');
      this.face.setTexture(FACES[m] || 'faceIdle');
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
    this.halo.setPosition(this.x, this.y - 4);
    const r = this.rotation;
    this.face.x = this.x + 10 * this.base * Math.sin(r);
    this.face.y = this.y - 10 * this.base * Math.cos(r);
    this.face.rotation = r;
    this.face.setScale(this.scaleX, this.scaleY);
    this.mark.setPosition(this.x - MARK_DROP * this.base * Math.sin(r), this.y + MARK_DROP * this.base * Math.cos(r)).setRotation(r).setAlpha(this.alpha)
      .setScale((MARK_SIZE / this.mark.width) * this.scaleX, (MARK_SIZE / this.mark.height) * this.scaleY);
  }
  launch(vx, vy) {
    this.vx = vx; this.vy = vy;
    this.setMood('fly');
    this.scene.tweens.add({ targets: this, scaleX: 0.82 * this.base, scaleY: 1.18 * this.base, duration: 110, yoyo: true, onComplete: () => this.setScale(this.base) });
  }
  // the flutter: a quick stretch, like a wingbeat
  flap() {
    this.scene.tweens.add({ targets: this, scaleX: 1.28 * this.base, scaleY: 0.82 * this.base, duration: 80, yoyo: true, repeat: 1, onComplete: () => this.setScale(this.base) });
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
