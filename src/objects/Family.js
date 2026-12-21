// The story scenes, all played out at a nest in the middle of the game: the family waiting at the end of the
// way, the little egg hatching among them, the parents showing the next world, and the egg's own homecoming.
import { GAME_W } from '../utils/Constants.js';
import { WORLDS } from '../utils/Worlds.js';
import { villainOf } from '../utils/Villains.js';
import { scenery, label } from '../utils/Ui.js';
import { view } from '../utils/Layout.js';
import { chicksIn, chickTex, lostTex, parentTex, petals, isEnding } from '../utils/Story.js';

const GROWN = 104, CHICK = 96;
const FLAP = 120; // ms a wing stays up, or down

export default class Family {
  constructor(scene) { this.scene = scene; this.parents = []; }

  // a picture drawn `tall` pixels high
  pic(x, y, key, tall, depth) {
    const p = this.scene.add.image(x, y, key).setDepth(depth);
    return p.setScale(tall / p.height);
  }

  // A bird takes off: its picture with the wings up, and the one with the wings down in turn (or squashed, while there is none).
  fly(p, who, tall) {
    const s = this.scene, tex = s.textures, up = 'fly_' + who, down = up + '_down';
    if (!tex.exists(up)) return;
    s.tweens.killTweensOf(p);
    p.y -= p.displayHeight * p.originY - p.displayHeight / 2;
    p.setTexture(up).setOrigin(0.5).setAngle(0);
    const size = tall / p.height;
    p.setScale(size);
    if (!tex.exists(down)) { s.tweens.add({ targets: p, scaleY: size * 0.8, duration: FLAP, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' }); return; }
    let high = true;
    const beat = s.time.addEvent({ delay: FLAP, loop: true, callback: () => { if (p.active) p.setTexture((high = !high) ? up : down); else beat.remove(); } });
  }

  // The parents wait on either side of their nest, looking out for the little one.
  seat(nest) {
    const s = this.scene, own = isEnding(s.level);
    const key = own ? (s.textures.exists('parent_magic') ? 'parent_magic' : 'bird11') : parentTex(s, s.worldIdx);
    const tall = own ? 150 : GROWN;
    this.parents = [-1, 1].map((side) => {
      const x = Phaser.Math.Clamp(nest.x + side * (nest.halfWidth + (own ? 26 : 10)), 46, GAME_W - 46);
      const p = this.pic(x, nest.baseY + 14, key, tall * (side < 0 ? 1 : 0.9), 5.7).setOrigin(0.5, 1).setFlipX(side > 0);
      s.tweens.add({ targets: p, y: p.y - 14, duration: 380, delay: side < 0 ? 0 : 190, yoyo: true, repeat: -1, repeatDelay: 500, ease: 'Quad.easeOut' });
      return p;
    });
    nest.flag?.setVisible(false);
  }

  hearts(x, y, count = 5) {
    for (let i = 0; i < count; i++) {
      const h = this.pic(x + (i - (count - 1) / 2) * 46, y, 'heart', 30 + (i % 2) * 12, 31).setAlpha(0);
      this.scene.tweens.add({ targets: h, alpha: { from: 1, to: 0 }, y: y - 130 - (i % 3) * 34, delay: i * 90, duration: 1200, ease: 'Sine.easeOut', onComplete: () => h.destroy() });
    }
  }

  // A thought over somebody's head, all in pictures; it goes by itself.
  think(x, y, keys, ms = 2600) {
    const s = this.scene, c = s.add.container(Phaser.Math.Clamp(x, 120, GAME_W - 120), y).setDepth(32).setScale(0);
    const puff = s.add.image(0, 0, 'thought');
    c.add(puff.setFlipX(x > GAME_W / 2));
    keys.forEach(([key, tall, dx = 0, dy = 0]) => {
      const p = s.add.image(dx, dy - 22, key);
      c.add(p.setScale(tall / p.height));
    });
    s.tweens.add({ targets: c, scale: 1, duration: 260, ease: 'Back.easeOut' });
    s.tweens.add({ targets: c, scale: 0, delay: ms, duration: 200, ease: 'Quad.easeIn', onComplete: () => c.destroy() });
  }

  // the shell in `pic` shakes, cracks open and is gone; then `done`
  open(pic, crack, ms, done) {
    const s = this.scene;
    s.tweens.add({ targets: [pic, crack], angle: { from: -9, to: 9 }, duration: 70, yoyo: true, repeat: Math.floor(ms / 140) });
    [1, 2, 3].forEach((n) => s.time.delayedCall((ms * n) / 4, () => {
      crack.setVisible(true).setTexture('crack' + n);
      s.audio.crack();
    }));
    s.time.delayedCall(ms, () => {
      const { x, y } = pic;
      const ring = s.add.image(x, y, 'dot').setDepth(30).setScale(3).setTint(0xfff3c4);
      s.tweens.add({ targets: ring, scale: 16, alpha: 0, duration: 420, ease: 'Quad.easeOut', onComplete: () => ring.destroy() });
      s.burst(x, y, true, 0xfff3c4);
      s.audio.hatch();
      done(x, y);
    });
  }

  // Out of the shell: up it jumps, and it cannot stop hopping.
  popOut(x, y, key, tall) {
    const s = this.scene, bird = this.pic(x, y, key, tall, 30.5), size = bird.scale;
    bird.setScale(size * 0.2);
    s.tweens.add({ targets: bird, scale: size, duration: 360, ease: 'Back.easeOut' });
    s.tweens.add({ targets: bird, y: y - 70, duration: 230, yoyo: true, repeat: 7, ease: 'Quad.easeOut' });
    return bird;
  }

  // The little egg is home. Returns how many ms it all takes.
  reunion(nest, passenger) {
    const s = this.scene, { x, baseY } = nest, level = s.level, last = level.step === WORLDS.length - 1;
    passenger?.destroy();
    this.hearts(x, baseY - 110);
    s.tweens.add({ targets: s.egg, x: x - 36, duration: 320, ease: 'Sine.easeInOut' });
    const little = this.pic(x + 44, baseY - 8, lostTex(s, s.worldIdx), 50, 6.2);
    s.tweens.add({ targets: little, x: x + 36, y: baseY - 26, scale: little.scale * 1.4, duration: 320, ease: 'Back.easeOut' });
    s.time.delayedCall(330, () => {
      const crack = s.add.image(little.x, little.y, 'crack1').setDepth(6.3).setVisible(false).setScale(little.scale);
      this.open(little, crack, 1000, (cx, cy) => {
        little.destroy(); crack.destroy();
        this.chick = this.popOut(cx, cy - 16, chickTex(s, s.worldIdx), CHICK);
        s.banner(330, 'WELCOME HOME!', '#c8f0a8', 76);
        this.hearts(x, baseY - 150, 7);
      });
    });
    if (!last) {
      s.time.delayedCall(2700, () => this.otherOne(nest));
      return 5200;
    }
    s.time.delayedCall(2500, () => this.light(nest));
    s.time.delayedCall(3700, () => this.showWay(nest));
    return 6800;
  }

  // One is home, and one is still missing: the thief has it, or it is out there somewhere.
  otherOne(nest) {
    const s = this.scene, thief = s.bossAhead && villainOf(s.worldIdx);
    if (thief?.small) { // nobody's egg this time: it is the light he wants
      s.passBy(nest);
      s.banner(330, thief.name + ' STEALS THE LIGHT!', '#d8c8ff', 56);
      return;
    }
    if (thief) {
      s.passBy(nest, lostTex(s, s.worldIdx));
      s.banner(330, thief.name + ' HAS THE OTHER EGG!', '#ffb95e', 56);
      return;
    }
    this.think(nest.x < GAME_W / 2 ? nest.x + 150 : nest.x - 150, nest.baseY - 220, [[lostTex(s, s.worldIdx), 92]], 2200);
    s.banner(330, 'ONE MORE EGG IS LOST', '#ffe08a', 54);
  }

  // Thanks: a light goes from the chick to the mark on the egg, and one more petal shines.
  light(nest) {
    const s = this.scene, from = this.chick, spark = s.add.image(from.x, from.y - 30, 'dot').setDepth(33).setScale(2.2).setTint(0xffd23f);
    s.banner(330, s.world.name + ' COMPLETE!', '#ffe08a', 62);
    s.tweens.add({
      targets: spark, x: s.egg.mark.x, y: s.egg.mark.y, duration: 520, ease: 'Sine.easeInOut',
      onComplete: () => {
        spark.destroy();
        s.egg.setMark(petals());
        s.burst(s.egg.mark.x, s.egg.mark.y, true, 0xffd23f);
        s.audio.golden();
        s.egg.setMood('happy');
      },
    });
  }

  // The parents fly ahead and the next world opens above, at the end of a trail of light.
  showWay(nest) {
    const s = this.scene, to = WORLDS[s.worldIdx + 1], x = GAME_W / 2, y = Math.min(s.camY + view.h * 0.27, nest.baseY - 300);
    s.tweens.killTweensOf(this.parents);
    this.parents.forEach((p, i) => {
      p.setDepth(33);
      this.fly(p, s.world.id, 150);
      p.setFlipX(x + (i ? 210 : -210) < p.x);
      s.tweens.add({ targets: p, x: x + (i ? 210 : -210), y: y + 20, duration: 900, delay: i * 120, ease: 'Sine.easeInOut' });
    });
    for (let i = 1; i <= 9; i++) {
      const u = i / 10, d = s.add.image(nest.x + (x - nest.x) * u + Math.sin(u * 6) * 26, nest.baseY - 60 + (y + 120 - nest.baseY + 60) * u, 'dot').setDepth(29).setTint(0xffe08a).setScale(0);
      s.tweens.add({ targets: d, scale: 1.5, delay: i * 70, duration: 200, ease: 'Back.easeOut' });
      s.tweens.add({ targets: d, alpha: 0.35, delay: 700 + i * 70, duration: 260, yoyo: true, repeat: -1 });
    }
    const c = s.add.container(x, y).setDepth(32).setScale(0), picture = scenery(s, to.id, 300, 220);
    c.add(s.add.ellipse(0, 0, 324, 244, 0xffe08a));
    c.add(picture ? s.add.image(0, 0, picture) : s.add.ellipse(0, 0, 300, 220, to.look.f1));
    c.add(label(s, 0, 150, to.name, 46, '#ffe08a', { stroke: '#57703f', strokeThickness: 8 }));
    s.tweens.add({ targets: c, scale: 1, delay: 620, duration: 420, ease: 'Back.easeOut' });
    s.time.delayedCall(620, () => s.audio.milestone(5));
    s.flyFlock(nest);
  }

  // The end of the journey: the egg's own parents know the mark on its shell, and it hatches.
  ending(nest) {
    const s = this.scene, { x, baseY } = nest, egg = s.egg;
    this.hearts(x, baseY - 150, 7);
    // light rises behind the nest, as behind every new egg on its card
    const lit = s.textures.exists('kit_burst');
    const rays = lit ? s.add.image(x, baseY - 60, 'kit_burst').setBlendMode(Phaser.BlendModes.ADD) : s.add.star(x, baseY - 60, 14, 90, 420, 0xfff3c4, 0.3);
    rays.setDepth(4.2).setScale(0);
    s.tweens.add({ targets: rays, angle: 360, duration: 22000, repeat: -1 });
    s.time.delayedCall(700, () => {
      egg.setMark(8); egg.setMood('happy');
      s.burst(egg.mark.x, egg.mark.y, true, 0xffd23f);
      s.audio.golden();
      s.tweens.add({ targets: rays, scale: lit ? 1.5 : 1, duration: 1400, ease: 'Sine.easeOut' });
      s.banner(330, 'YOU ARE HOME', '#ffe08a', 84);
    });
    s.time.delayedCall(2500, () => {
      const crack = s.add.image(egg.x, egg.y - 8, 'crack1').setDepth(6.6).setVisible(false);
      crack.setScale((egg.displayHeight * 0.98) / crack.height);
      this.open(egg, crack, 1500, () => {
        crack.destroy();
        [egg, egg.mark, egg.halo, egg.face].forEach((o) => o.setVisible(false));
        s.cameras.main.flash(260, 255, 246, 220);
        s.tweens.killTweensOf(this.parents);
        this.parents.forEach((p, i) => s.tweens.add({ targets: p, x: p.x + (i ? 34 : -34), y: baseY + 14, duration: 300, ease: 'Sine.easeOut' })); // room to come out
        this.hero = this.popOut(x, baseY - 70, s.textures.exists('hero_bird') ? 'hero_bird' : 'bird11', 170);
        this.hearts(x, baseY - 190, 9);
      });
    });
    // everyone it helped comes to see
    const guests = WORLDS.flatMap((w, i) => Array(chicksIn(i)).fill(chickTex(s, i)));
    guests.push('murk_small'); // and he who was only lonely
    guests.forEach((key, k) => {
      const row = k % 2, side = Math.floor(k / 2) % 2 ? 1 : -1, out = Math.floor(k / 4);
      const gx = GAME_W / 2 + side * (110 + out * 72 + row * 30), gy = baseY + 210 + row * 92 + (out % 2) * 26;
      const c = this.pic(side < 0 ? -view.ox - 80 : GAME_W + view.ox + 80, gy - 160, key, 70, 30);
      s.tweens.add({ targets: c, x: gx, y: gy, delay: 4700 + k * 90, duration: 900, ease: 'Sine.easeOut',
        onComplete: () => s.tweens.add({ targets: c, y: gy - 16, duration: 300, yoyo: true, repeat: -1, ease: 'Quad.easeOut' }) });
    });
    s.time.delayedCall(6700, () => { s.banner(330, 'EVERY JOURNEY LEADS HOME', '#ffe08a', 60); s.audio.milestone(5); });
    s.time.delayedCall(7000, () => this.firstFlight(x, baseY));
    return 11200;
  }

  // Its very first flight: round and round over the nest, and its parents with it.
  firstFlight(x, y) {
    const s = this.scene, mid = GAME_W / 2, birds = [[this.hero, 'hero', 200], ...this.parents.map((p) => [p, 'magic', 210])].filter(([p]) => p);
    if (!s.textures.exists('fly_hero')) return;
    s.audio.whoosh();
    birds.forEach(([p, who, tall], i) => {
      this.fly(p, who, tall);
      p.setDepth(31 - i * 0.1);
      const go = { a: 0, k: 0 }, x0 = p.x, y0 = p.y;
      s.tweens.add({ targets: go, k: 1, duration: 1100, delay: i * 260, ease: 'Sine.easeInOut' }); // from where it sat into the round
      s.tweens.add({
        targets: go, a: Math.PI * 2, duration: 3400, delay: i * 260, repeat: -1,
        onUpdate: () => {
          const ox = mid + Math.sin(go.a) * 240, oy = y - 330 - Math.sin(go.a * 2) * 90;
          p.setPosition(x0 + (ox - x0) * go.k, y0 + (oy - y0) * go.k).setFlipX(Math.cos(go.a) < 0);
        },
      });
    });
  }
}
