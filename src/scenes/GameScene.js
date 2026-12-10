import { GAME_W, GAME_H, GRAVITY, FONT, PAUSE_BTN } from '../utils/Constants.js';
import { Save } from '../utils/SaveStore.js';
import Nest from '../objects/Nest.js';
import Egg from '../objects/Egg.js';
import DifficultyManager from '../managers/DifficultyManager.js';

// Evolving biomes: colors shift smoothly every 20 points.
const BIOMES = [
  { key: 'sunny', overlay: 0xffffff, oa: 0, f1: 0xffffff, f2: 0xffffff, leaf: 0xffffff, sunA: 1, rain: false, fireflies: false, windy: 0 },
  { key: 'autumn', overlay: 0xffb45e, oa: 0.1, f1: 0xe8b878, f2: 0xf4d0a0, leaf: 0xe89850, sunA: 1, rain: false, fireflies: false, windy: 0.12 },
  { key: 'rain', overlay: 0x6a8698, oa: 0.18, f1: 0x9cb4a4, f2: 0xaec4b4, leaf: 0xa8c090, sunA: 0.25, rain: true, fireflies: false, windy: 0.18 },
  { key: 'night', overlay: 0x2c3c60, oa: 0.3, f1: 0x7890b8, f2: 0x8aa0c4, leaf: 0x88a0b8, sunA: 0.35, rain: false, fireflies: true, windy: 0 },
];
// Throw model. The aim solver puts the egg in the nest centre at power POWER_CENTER; power then scales
// launch speed by kOf(p). These numbers were tuned with a physics sim of the throw (see GDD): the
// perfect-landing window is centred on POWER_CENTER and ~40–100 ms wide, the whole-landing window
// 130–470 ms. SWEET_HALF is the half-width of the gold zone on the ring, so the ring tells the truth.
const POWER_CENTER = 0.51;
const SWEET_HALF = 0.035;
const SWEEP_SEC = 0.65; // seconds for the ring to sweep 0 → 1
const kOf = (p) => 0.78 + 0.44 * p;
const AIM_DROP = 24; // aim this far above the nest's base line: where the landing test actually fires
const COMBO_WORDS = [
  ['NICE!', '#ffffff'], ['GREAT!', '#ffefc0'], ['AMAZING!', '#ffe08a'],
  ['PERFECT!', '#ffd76a'], ['LEGENDARY!', '#ffb95e'],
];

export default class GameScene extends Phaser.Scene {
  constructor() { super('Game'); }

  create() {
    this.audio = this.registry.get('audio');
    this.diff = new DifficultyManager();
    this.score = 0; this.streak = 0; this.wind = 0; this.nextGolden = false;
    // Nest motion and the aim prediction share one game clock that only advances while the game runs,
    // so a pause/resume can't teleport moving nests (absolute wall time would).
    this.clock = 0;
    this.registry.set('score', 0);
    this.registry.set('best', Save.best); // persistence is owned by SaveStore (cloud save in Playables)
    this.registry.set('newBest', false);
    this.registry.set('combo', 1);
    this.registry.set('wind', 0);
    this.registry.set('state', 'playing');
    this.registry.set('reviveUsed', false);
    this.registry.set('lives', 1); // one free extra life per run
    this.inputLockUntil = this.time.now + 350;

    this.add.image(GAME_W / 2, GAME_H / 2, 'sky').setScrollFactor(0).setDepth(0);
    this.sun = this.add.image(150, 180, 'sun').setScrollFactor(0).setDepth(1).setScale(1.4);
    this.fol2 = this.add.tileSprite(GAME_W / 2, GAME_H / 2, GAME_W, GAME_H, 'foliage2').setScrollFactor(0).setDepth(1);
    this.fol1 = this.add.tileSprite(GAME_W / 2, GAME_H / 2, GAME_W, GAME_H, 'foliage1').setScrollFactor(0).setDepth(2);
    this.overlay = this.add.rectangle(GAME_W / 2, GAME_H / 2, GAME_W, GAME_H, 0xffffff, 0).setScrollFactor(0).setDepth(16);

    this.nests = [];
    this.choiceNests = null;
    this.current = this.spawnNest(GAME_W / 2, 600, { scale: 1, moving: null });
    this.targetNest = this.spawnNext();
    this.egg = new Egg(this, this.current.x, this.current.y - 16);
    this.state = 'idle';
    this.power = 0; this.powerDir = 1;
    this.meter = this.add.graphics().setDepth(9);
    this.camY = this.desiredScroll();
    this.cameras.main.scrollY = this.camY;

    this.makeLeaves();
    this.makeWeather();
    this.biomeIndex = 0;
    this.biomeCur = { ...BIOMES[0] };
    this.biomeTween = null;

    this.input.on('pointerdown', this.onDown, this);
    this.input.on('pointerup', this.onUp, this);
    // Desktop keyboard: SPACE charges/throws, arrows pick between choice nests.
    this.input.keyboard.on('keydown-SPACE', this.onKeySpace, this);
    this.input.keyboard.on('keyup-SPACE', this.onUp, this);
    this.input.keyboard.on('keydown-LEFT', () => this.pickChoice(-1));
    this.input.keyboard.on('keydown-RIGHT', () => this.pickChoice(1));
    this.events.once('shutdown', () => {
      this.input.off('pointerdown', this.onDown, this);
      this.input.off('pointerup', this.onUp, this);
      this.input.keyboard.removeAllListeners();
    });
  }

  spawnNest(x, y, opts) {
    const n = new Nest(this, x, y, opts);
    this.nests.push(n);
    return n;
  }

  pickType(p) {
    const r = Math.random(), s = this.score;
    if (s >= 4 && r < 0.15) return 'flower';
    if (s >= 4 && r < 0.27) return 'bee';
    if (s >= 12 && r < 0.37) return 'frozen';
    return 'normal';
  }

  spawnNext() {
    const p = this.diff.params;
    const gap = Phaser.Math.Between(p.gapMin, p.gapMax);
    const y = this.current.baseY - gap;
    let x;
    do { x = Phaser.Math.Between(110, GAME_W - 110); } while (Math.abs(x - this.current.baseX) < 140);
    const moving = Math.random() < p.moveChance
      ? { amp: Math.min(p.moveAmp, x - 80, GAME_W - 80 - x), speed: p.moveSpeed, phase: Math.random() * Math.PI * 2 }
      : null;
    const main = this.spawnNest(x, y, { scale: p.nestScale, moving, type: this.pickType(p), bonus: 1 });

    // Risk vs reward: sometimes offer a second, harder, +3 nest.
    this.choiceNests = null;
    if (Math.random() < p.choiceChance) {
      let hx;
      do { hx = Phaser.Math.Between(110, GAME_W - 110); } while (Math.abs(hx - x) < 220);
      const hard = this.spawnNest(hx, y - 130, { scale: p.nestScale * 0.72, moving: null, type: 'normal', bonus: 3 });
      this.choiceNests = [main, hard];
    }

    // Biome gusts only join in once the easy plateau is over (the GDD promises no wind before then).
    const windy = p.windChance + (this.diff.ramping ? BIOMES[this.biomeIndex || 0].windy : 0);
    this.wind = Math.random() < windy ? Phaser.Math.Between(60, p.windMax) * (Math.random() < 0.5 ? -1 : 1) : 0;
    this.registry.set('wind', this.wind);
    this.nextGolden = Math.random() < p.goldenChance;
    return main;
  }

  onDown(pointer) {
    this.audio.init();
    // The pause button owns exactly its own rectangle; every other press charges.
    if (Math.abs(pointer.x - PAUSE_BTN.x) <= PAUSE_BTN.size / 2 && Math.abs(pointer.y - PAUSE_BTN.y) <= PAUSE_BTN.size / 2) return;
    if (this.choiceNests && this.state === 'idle') {
      const [a, b] = this.choiceNests;
      this.targetNest = Math.abs(pointer.x - a.x) < Math.abs(pointer.x - b.x) ? a : b;
    }
    this.beginCharge();
  }

  onKeySpace(e) {
    if (e && e.repeat) return;
    this.audio.init();
    this.beginCharge();
  }

  pickChoice(dir) {
    if (this.registry.get('state') !== 'playing') return;
    if (!this.choiceNests || (this.state !== 'idle' && this.state !== 'charging')) return;
    const [a, b] = this.choiceNests;
    this.targetNest = dir < 0 ? (a.x < b.x ? a : b) : (a.x > b.x ? a : b);
  }

  // Called when the game pauses: a charge needs a finger/key held down, and that hold does not
  // survive a pause — so drop it rather than resume into a ring that sweeps by itself.
  cancelCharge() {
    if (this.state !== 'charging') return;
    this.state = 'idle';
    this.meter.clear();
  }

  beginCharge() {
    if (this.time.now < this.inputLockUntil) return;
    if (this.registry.get('state') !== 'playing') return;
    if (this.state !== 'idle') return;
    this.state = 'charging';
    this.power = 0.15; this.powerDir = 1;
    this.audio.pop();
  }

  onUp() {
    // Guards independently of update() stopping: a queued pointerup/keyup must not
    // be able to launch() if it's delivered while paused or right as resume catches up.
    if (this.registry.get('state') !== 'playing') return;
    if (this.state !== 'charging') return;
    this.launch();
  }

  computeT() {
    const dx = this.targetNest.x - this.egg.x, dy = this.targetNest.baseY - this.egg.y;
    return Phaser.Math.Clamp(Math.hypot(dx, dy) / 520, 0.75, 1.3);
  }

  aimVelocity(T) {
    const tx = this.targetNest.xAt(this.clock + T);
    const dx = tx - this.egg.x;
    const dy = (this.targetNest.baseY - AIM_DROP) - this.egg.y;
    return { x: (dx - 0.5 * this.wind * T * T) / T, y: (dy - 0.5 * GRAVITY * T * T) / T };
  }

  launch() {
    const T = this.computeT();
    const v = this.aimVelocity(T);
    const k = kOf(this.power);
    this.egg.launch(v.x * k, v.y * k);
    this.state = 'flying';
    this.meter.clear();
    this.audio.whoosh();
    this.current.recoil();
  }

  update(time, delta) {
    const dt = Math.min(delta / 1000, 0.033);
    this.clock += dt;
    const t = this.clock;
    this.nests.forEach((n) => n.update(t));

    if (this.state === 'idle' || this.state === 'charging') {
      this.egg.x = this.current.x;
      this.egg.y = this.current.baseY - 16 * this.current.scaleVal;
    } else if (this.state === 'settling') {
      this.egg.x = this.current.x; // keep riding a moving nest while settle tweens play
    }
    if (this.state === 'charging') {
      this.power += this.powerDir * dt / SWEEP_SEC;
      if (this.power >= 1) { this.power = 1; this.powerDir = -1; }
      if (this.power <= 0.05) { this.power = 0.05; this.powerDir = 1; }
      this.drawMeter();
    }
    if (this.state === 'flying') {
      // Fixed 8ms substeps: stable arcs and no tunneling through the rim at low FPS.
      let rem = dt;
      while (rem > 0 && this.state === 'flying') {
        const h = Math.min(0.008, rem);
        rem -= h;
        this.egg.step(h, this.wind, GRAVITY);
        this.checkLanding();
      }
      if (this.state === 'flying') {
        this.egg.setMood(this.egg.vy > 0 && this.egg.y > this.targetNest.baseY + 50 ? 'scared' : 'fly');
        if (this.egg.y > this.camY + GAME_H + 120) this.gameOver();
      }
    }
    this.egg.tick(dt);

    const want = this.desiredScroll();
    this.camY += (want - this.camY) * (1 - Math.exp(-6 * dt)); // frame-rate independent easing
    this.cameras.main.scrollY = this.camY;
    this.fol1.tilePositionY = this.camY * 0.45;
    this.fol2.tilePositionY = this.camY * 0.22;
    this.updateAmbient(dt, t);
  }

  desiredScroll() {
    let focus = (this.current.baseY + this.targetNest.baseY) / 2;
    if (this.state === 'charging') focus -= 46 * this.power; // anticipation
    if (this.state === 'flying') focus = Math.min(focus, this.egg.y + 200);
    return focus - GAME_H * 0.52;
  }

  drawMeter() {
    const g = this.meter; g.clear();
    const x = this.egg.x, y = this.egg.y, p = this.power;
    if (this.choiceNests) {
      const n = this.targetNest;
      g.lineStyle(5, 0xffe9a8, 0.85);
      g.strokeCircle(n.x, n.baseY - 4, 66 * n.scaleVal);
    }
    g.lineStyle(10, 0xffffff, 0.22);
    g.beginPath(); g.arc(x, y, 52, -Math.PI / 2, Math.PI * 1.5); g.strokePath();
    const sweet = Math.abs(p - POWER_CENTER) < SWEET_HALF;
    g.lineStyle(10, sweet ? 0xffdf8a : 0xffffff, 0.9);
    g.beginPath(); g.arc(x, y, 52, -Math.PI / 2, -Math.PI / 2 + p * Math.PI * 2); g.strokePath();
    // Short preview: only the launch direction, the rest stays uncertain.
    const T = this.computeT(), v = this.aimVelocity(T), k = kOf(p);
    let px = x, py = y, vx = v.x * k, vy = v.y * k;
    const st = 0.055;
    for (let i = 0; i < 6; i++) {
      vx += this.wind * st; vy += GRAVITY * st;
      px += vx * st; py += vy * st;
      g.fillStyle(0xffffff, Math.max(0, 0.55 - i * 0.1));
      g.fillCircle(px, py, Math.max(2, 6.5 - i * 0.7));
    }
  }

  checkLanding() {
    if (this.egg.vy <= 0) return;
    const cands = this.choiceNests ? [...this.choiceNests, this.current] : [this.targetNest, this.current];
    for (const n of cands) {
      const rimY = n.baseY - 6;
      if (this.egg.y > rimY - 16 && this.egg.y < rimY + 34 * n.scaleVal + 12) {
        const off = Math.abs(this.egg.x - n.x);
        if (off < n.halfWidth * 1.06) {
          if (n === this.current) this.onLandBack();
          else this.onLand(n, off);
          return;
        }
      }
    }
  }

  onLandBack() {
    this.state = 'settling';
    this.egg.settle(this.current);
    this.egg.setMood('idle');
    this.streak = 0;
    this.registry.set('combo', 1);
    this.current.bounce();
    this.audio.land();
    this.burst(this.current.x, this.current.baseY - 10, false, 0xffffff);
    this.time.delayedCall(220, () => { if (this.state === 'settling') this.state = 'idle'; });
  }

  onLand(n, off) {
    const perfect = off < n.halfWidth * 0.38;
    const lucky = !perfect && off > n.halfWidth * 0.82; // clipped the rim
    const golden = this.egg.golden;
    this.state = 'settling';
    this.egg.settle(n);
    this.egg.setMood('happy');
    this.time.delayedCall(750, () => { if (this.state === 'idle' || this.state === 'settling') this.egg.setMood('idle'); });

    if (perfect) this.streak++; else this.streak = 0;
    const comboMult = Math.min(5, 1 + this.streak);
    const pts = n.bonus * (golden ? 3 : 1) * (perfect ? comboMult : 1) + (lucky ? 2 : 0);
    this.score += pts;
    this.registry.set('score', this.score);
    this.registry.set('combo', perfect ? comboMult : 1);
    if (Save.submit(this.score)) {
      this.registry.set('best', Save.best);
      // Don't announce a "new best" against a record that hasn't loaded yet (slow cloud load).
      if (Save.loaded) this.registry.set('newBest', true);
    }

    const fx = n.landFx();
    this.popup(n.x, n.baseY - 90, '+' + pts, golden ? '#ffd76a' : '#ffffff');
    if (perfect) {
      const [word, color] = COMBO_WORDS[Math.min(this.streak - 1, COMBO_WORDS.length - 1)];
      this.popup(n.x, n.baseY - 148, word, color, 34 + Math.min(this.streak, 5) * 2);
      this.audio.milestone(this.streak);
      const glow = this.add.image(n.x, n.baseY - 10, 'dot').setDepth(8).setScale(6).setTint(0xffe9a8).setAlpha(0.55);
      this.tweens.add({ targets: glow, scale: 9, alpha: 0, duration: 320, onComplete: () => glow.destroy() });
    }
    if (lucky) {
      this.popup(n.x, n.baseY - 148, 'LUCKY!', '#c8f0a8', 34);
      this.audio.lucky();
      this.tweens.add({ targets: this.egg, y: '-=30', duration: 130, yoyo: true, ease: 'Quad.easeOut' });
      this.cameras.main.shake(90, 0.002);
    }
    if (fx.slippery) {
      this.tweens.add({ targets: this.egg, rotation: { from: -0.16, to: 0.16 }, duration: 110, yoyo: true, repeat: 2, onComplete: () => { this.egg.rotation = 0; } });
    }
    n.bounce();
    this.burst(n.x, n.baseY - 10, perfect, fx.tint);
    this.audio.land();
    if (golden) this.audio.golden();

    const cam = this.cameras.main;
    if (perfect) {
      cam.zoomTo(1.06, 120, 'Sine.easeOut', true);
      this.time.delayedCall(170, () => cam.zoomTo(1, 220, 'Sine.easeOut', true));
      cam.shake(120, 0.003);
      cam.flash(70, 255, 246, 220);
    }

    if (this.choiceNests) {
      const other = this.choiceNests.find((c) => c !== n);
      this.nests = this.nests.filter((c) => c !== other);
      other.fadeOut();
      this.choiceNests = null;
    }
    this.current = n;
    this.diff.set(this.score);
    this.cleanupNests();
    this.targetNest = this.spawnNext();
    this.egg.setGolden(this.nextGolden);
    this.checkBiome();
    this.time.delayedCall(220, () => { if (this.state === 'settling') this.state = 'idle'; });
  }

  popup(x, y, txt, color, size = 42) {
    const t = this.add.text(x, y, txt, { fontFamily: FONT, fontSize: size + 'px', fontStyle: '800', color })
      .setOrigin(0.5).setDepth(30).setStroke('#57703f', 6).setScale(0.6);
    this.tweens.add({ targets: t, scale: 1, duration: 140, ease: 'Back.easeOut' });
    this.tweens.add({ targets: t, y: y - 80, alpha: 0, duration: 900, delay: 120, ease: 'Cubic.easeOut', onComplete: () => t.destroy() });
  }

  burst(x, y, perfect, tint) {
    const dust = this.add.particles(x, y, 'dot', {
      speed: { min: 60, max: 200 }, angle: { min: 200, max: 340 },
      scale: { start: 0.7, end: 0 }, lifespan: 500, emitting: false, tint,
    }).setDepth(8);
    dust.explode(perfect ? 16 : 9);
    const fe = this.add.particles(x, y - 10, 'feather', {
      speed: { min: 40, max: 140 }, angle: { min: 180, max: 360 },
      scale: { start: 0.9, end: 0.4 }, alpha: { start: 1, end: 0 },
      rotate: { min: -180, max: 180 }, lifespan: 900, gravityY: 60, emitting: false,
    }).setDepth(8);
    fe.explode(perfect ? 8 : 5);
    this.time.delayedCall(1200, () => { dust.destroy(); fe.destroy(); });
  }

  cleanupNests() {
    this.nests = this.nests.filter((n) => {
      if (n.baseY > this.current.baseY + GAME_H * 1.2) { n.destroy(); return false; }
      return true;
    });
  }

  gameOver() {
    // Free extra life: first miss puts you back on your last nest automatically.
    const lives = this.registry.get('lives') || 0;
    if (lives > 0) {
      this.registry.set('lives', lives - 1);
      this.audio.fail();
      this.cameras.main.shake(150, 0.004);
      this.popup(this.current.x, this.current.baseY - 120, 'SAVED!', '#c8f0a8', 40);
      this.revive();
      return;
    }
    this.state = 'over';
    this.registry.set('state', 'over');
    Save.flush(true); // save, then report that same saved best (sendScore must equal the saved best)
    this.audio.fail();
    this.cameras.main.shake(200, 0.006);
  }

  // Rewarded-ad second chance: back on the last safe nest, score kept, combo reset.
  revive() {
    this.state = 'idle';
    this.registry.set('state', 'playing');
    this.egg.vx = 0; this.egg.vy = 0;
    this.egg.rotation = 0; this.egg.setScale(1).setAlpha(1);
    this.egg.setMood('idle');
    this.streak = 0;
    this.registry.set('combo', 1);
    this.inputLockUntil = this.time.now + 450;
    this.burst(this.current.x, this.current.baseY - 10, true, 0xffe9a8);
    this.audio.golden();
  }

  // ---- biomes & ambience ----

  checkBiome() {
    const i = Math.floor(this.score / 20) % BIOMES.length;
    if (i === this.biomeIndex) return;
    this.biomeIndex = i;
    const to = BIOMES[i];
    // Blend from wherever the previous blend currently is (biomeCur is updated live), so two biome
    // changes in quick succession (big combo jumps) never snap back to a stale colour.
    if (this.biomeTween) this.biomeTween.stop();
    const from = { ...this.biomeCur };
    const lerpC = (a, b, t) => {
      const c = Phaser.Display.Color.Interpolate.ColorWithColor(
        Phaser.Display.Color.IntegerToColor(a), Phaser.Display.Color.IntegerToColor(b), 100, t * 100);
      return Phaser.Display.Color.GetColor(c.r, c.g, c.b);
    };
    const apply = (cur) => {
      this.overlay.setFillStyle(cur.overlay, cur.oa);
      this.fol1.setTint(cur.f1);
      this.fol2.setTint(cur.f2);
      this.sun.setAlpha(cur.sunA);
      this.leaves.forEach((l) => l.setTint(cur.leaf));
    };
    if (to.rain) this.rain.start(); else this.rain.stop();
    this.fireflies.forEach((f) => f.setVisible(to.fireflies));
    const o = { t: 0 };
    this.biomeTween = this.tweens.add({
      targets: o, t: 1, duration: 1400, ease: 'Sine.easeInOut',
      onUpdate: () => {
        const t = o.t;
        Object.assign(this.biomeCur, {
          overlay: lerpC(from.overlay, to.overlay, t), oa: from.oa + (to.oa - from.oa) * t,
          f1: lerpC(from.f1, to.f1, t), f2: lerpC(from.f2, to.f2, t),
          leaf: lerpC(from.leaf, to.leaf, t), sunA: from.sunA + (to.sunA - from.sunA) * t,
        });
        apply(this.biomeCur);
      },
      onComplete: () => { this.biomeCur = { ...to }; apply(this.biomeCur); this.biomeTween = null; },
    });
  }

  makeWeather() {
    this.rain = this.add.particles(0, 0, 'drop', {
      x: { min: 0, max: GAME_W }, y: -20,
      lifespan: 1400, speedY: { min: 720, max: 900 }, speedX: { min: -70, max: -30 },
      alpha: 0.55, quantity: 2, frequency: 30,
    }).setScrollFactor(0).setDepth(15);
    this.rain.stop();
    this.fireflies = [];
    for (let i = 0; i < 9; i++) {
      const f = this.add.image(Math.random() * GAME_W, 300 + Math.random() * 900, 'dot')
        .setScrollFactor(0).setDepth(15).setScale(0.45).setTint(0xffe9a0).setVisible(false);
      f.ph = Math.random() * Math.PI * 2;
      f.vx = Phaser.Math.FloatBetween(-14, 14);
      f.vy = Phaser.Math.FloatBetween(-10, 10);
      this.fireflies.push(f);
    }
  }

  makeLeaves() {
    this.leaves = [];
    for (let i = 0; i < 12; i++) {
      const s = this.add.image(Math.random() * GAME_W, Math.random() * GAME_H, 'leaf')
        .setScrollFactor(0).setDepth(15).setAlpha(0.8).setScale(0.6 + Math.random() * 0.7);
      s.vx = Phaser.Math.FloatBetween(-20, 20);
      s.vy = Phaser.Math.FloatBetween(25, 60);
      s.spin = Phaser.Math.FloatBetween(-90, 90);
      s.sway = Math.random() * Math.PI * 2;
      this.leaves.push(s);
    }
  }

  updateAmbient(dt, t) {
    for (const s of this.leaves) {
      s.sway += dt * 2;
      s.x += (s.vx + this.wind * 0.35 + Math.sin(s.sway) * 18) * dt;
      s.y += s.vy * dt;
      s.angle += s.spin * dt;
      if (s.y > GAME_H + 30) { s.y = -30; s.x = Math.random() * GAME_W; }
      if (s.x > GAME_W + 40) s.x = -30;
      if (s.x < -40) s.x = GAME_W + 30;
    }
    for (const f of this.fireflies) {
      if (!f.visible) continue;
      f.ph += dt * 2.2;
      f.x += f.vx * dt; f.y += f.vy * dt;
      f.setAlpha(0.25 + 0.5 * Math.abs(Math.sin(f.ph)));
      if (f.x < -20) f.x = GAME_W + 20; if (f.x > GAME_W + 20) f.x = -20;
      if (f.y < 100) f.y = GAME_H; if (f.y > GAME_H + 20) f.y = 100;
    }
  }
}
