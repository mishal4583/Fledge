import { GAME_W, GAME_H, GRAVITY, FONT, SKINS, BIRDS, STAGE_NESTS, STAGE_BONUS, mulberry32 } from '../utils/Constants.js';
import { Save, dayNumber } from '../utils/SaveStore.js';
import { YT } from '../utils/YTSdk.js';
import Nest from '../objects/Nest.js';
import Egg from '../objects/Egg.js';
import { EGG_DESIGNS, NEST_DESIGNS, DESIGN_EGG } from '../utils/Designs.js';
import DifficultyManager from '../managers/DifficultyManager.js';
import Threat from '../objects/Threat.js';
import { WORLDS, worldIndexAt, dailyStartWorld } from '../utils/Worlds.js';
import Backdrop from '../objects/Backdrop.js';
import { view, pauseSpot, hudInset, onLayout } from '../utils/Layout.js';
import { words, onInputMode } from '../utils/InputMode.js';

// Throw model. The aim solver puts the egg in the nest centre at power POWER_CENTER; power then scales
// launch speed by kOf(p). These numbers were tuned with a physics sim of the throw (see GDD): the
// perfect-landing window is centred on POWER_CENTER and ~40–100 ms wide, the whole-landing window
// 130–470 ms. SWEET_HALF is the half-width of the gold zone on the ring, so the ring tells the truth.
const POWER_CENTER = 0.51;
const SWEET_HALF = 0.035;
const SWEEP_SEC = 0.65; // seconds for the ring to sweep 0 → 1
const kOf = (p) => 0.78 + 0.44 * p;
const AIM_DROP = 24; // aim this far above the nest's base line: where the landing test actually fires
const CRUMBLE_SEC = 4;  // how long a crumbling nest holds once you have landed in it
const ASSIST_THROWS = 2; // a first-ever player's first throws are eased toward the gold zone
// What each new stage adds (stage 3 announces the world's own creature).
const STAGE_NEWS = [null, null, 'Some nests move now', null, 'The wind picks up', 'Cracked nests crumble. Be quick!'];
const COMBO_WORDS = [
  ['NICE!', '#ffffff'], ['GREAT!', '#ffefc0'], ['AMAZING!', '#ffe08a'],
  ['PERFECT!', '#ffd76a'], ['LEGENDARY!', '#ffb95e'],
];

export default class GameScene extends Phaser.Scene {
  constructor() { super('Game'); }

  create() {
    this.audio = this.registry.get('audio');
    this.diff = new DifficultyManager();
    YT.gameReady(); // the first throw is playable right now (idempotent: later runs don't re-send it)
    this.daily = !!this.registry.get('daily');
    // Daily run: every stage's nests come from a generator seeded by today's date + the stage number,
    // so the course is the same for everyone that day no matter which choices a player made earlier.
    this.seedBase = this.daily ? (dayNumber() * 7919 + 12345) | 0 : 0;
    this.throwIdx = 0;
    this.landed = 0; this.threat = null; this.crumbleT = null; this.noLand = null;
    // Endless runs set out from the meadow; the daily run starts somewhere else each day.
    this.startWorld = this.daily ? dailyStartWorld(dayNumber()) : 0;
    this.worldIdx = this.startWorld;
    this.world = WORLDS[this.worldIdx];
    this.registry.set('world', this.worldIdx);
    this.audio.setWorld(this.world.sound);
    this.assist = !this.daily && Save.isNew;
    this.registry.set('landed', 0);
    this.throws = 0;
    this.coach = !this.daily && Save.best < 15; // new players get the gold zone drawn on the ring
    this.score = 0; this.streak = 0; this.wind = 0; this.nextGolden = false;
    // Nest motion and the aim prediction share one game clock that only advances while the game runs,
    // so a pause/resume can't teleport moving nests (absolute wall time would).
    this.clock = 0;
    this.registry.set('score', 0);
    this.registry.set('best', this.daily ? Save.dailyBest : Save.best); // persistence is owned by SaveStore
    this.registry.set('bestLabel', this.daily ? 'TODAY' : 'BEST');
    this.registry.set('near', false);
    this.registry.set('newBest', false);
    this.registry.set('combo', 1);
    this.registry.set('wind', 0);
    this.registry.set('state', 'playing');
    this.registry.set('reviveUsed', false);
    this.registry.set('lives', 1); // one free extra life per run
    this.inputLockUntil = this.time.now + 350;

    // Painted skies (one per world) replace the drawn sky when they exist.
    this.paintedBg = this.textures.exists('bg_meadow');
    this.backdrop = new Backdrop(this);
    this.backdrop.setWorld(this.world);
    this.sun = this.add.image(150, 180, 'sun').setScrollFactor(0).setDepth(1).setScale(1.4);
    this.fol2 = this.add.tileSprite(GAME_W / 2, GAME_H / 2, GAME_W, GAME_H, 'foliage2').setScrollFactor(0).setDepth(1);
    this.fol1 = this.add.tileSprite(GAME_W / 2, GAME_H / 2, GAME_W, GAME_H, 'foliage1').setScrollFactor(0).setDepth(2);
    this.overlay = this.add.rectangle(GAME_W / 2, GAME_H / 2, GAME_W, GAME_H, 0xffffff, 0).setScrollFactor(0).setDepth(16);
    if (this.paintedBg) { this.sun.setVisible(false); this.fol2.setVisible(false); this.fol1.setVisible(false); } // the drawn foliage scratches over painted skies

    this.nests = [];
    this.choiceNests = null;
    this.current = this.spawnNest(GAME_W / 2, 600, { scale: 1, moving: null });
    this.current.setDesign(this.nestDesign());
    this.targetNest = this.spawnNext();
    this.egg = new Egg(this, this.current.x, this.current.y - 16);
    this.egg.applySkin(SKINS[Save.skin].tint);
    this.egg.setShell(...this.eggShell());
    this.makeBuddy();
    this.state = 'idle';
    this.power = 0; this.powerDir = 1;
    this.meter = this.add.graphics().setDepth(9);
    this.camY = this.desiredScroll();
    this.cameras.main.scrollY = this.camY;

    this.makeCoach();
    // gold trail behind the egg while a perfect streak is running
    this.trail = this.add.particles(0, 0, 'dot', {
      follow: this.egg, lifespan: 320, frequency: 22, scale: { start: 1.1, end: 0 }, alpha: { start: 0.8, end: 0 }, emitting: false,
    }).setDepth(5.5);
    this.leaves = [];
    this.makeWeather();
    this.cameoT = 5;
    this.lookCur = { ...this.world.look };
    this.lookTween = null;
    this.dressWorld(false);
    onLayout(this, () => this.relayout());
    onInputMode(this, () => { this._coachMsg = null; });

    this.input.on('pointerdown', this.onDown, this);
    this.input.on('pointerup', this.onUp, this);
    this.input.on('pointerupoutside', this.onUp, this); // let go beside or outside the game
    // Desktop keyboard: SPACE charges/throws, arrows pick between choice nests.
    this.input.keyboard.on('keydown-SPACE', this.onKeySpace, this);
    this.input.keyboard.on('keyup-SPACE', this.onUp, this);
    this.input.keyboard.on('keydown-LEFT', () => this.pickChoice(-1));
    this.input.keyboard.on('keydown-RIGHT', () => this.pickChoice(1));
    this.events.once('shutdown', () => {
      this.input.off('pointerdown', this.onDown, this);
      this.input.off('pointerup', this.onUp, this);
      this.input.off('pointerupoutside', this.onUp, this);
      this.input.keyboard.removeAllListeners();
    });
  }

  // The screen changed shape: the play column stays put, everything around it is fitted again.
  // Nothing in the run is touched.
  relayout() {
    const { w, h, ox } = view;
    this.cameras.main.scrollX = -ox;
    this.camY = this.desiredScroll();
    this.cameras.main.scrollY = this.camY;
    this.backdrop.layout();
    this.backdrop.scroll(this.camY);
    [this.fol2, this.fol1].forEach((f) => f.setPosition(w / 2, h / 2).setSize(w, h));
    this.overlay.setPosition(w / 2, h / 2).setSize(w * 1.2, h * 1.2);
    this.coachTxt.y = h - 240;
    this.makeWeather();
    this.makeAmbient();
  }

  spawnNest(x, y, opts) {
    const n = new Nest(this, x, y, { ...opts, world: this.world });
    this.nests.push(n);
    return n;
  }

  pickType(rnd) {
    const r = rnd(), s = this.score, [flower, bee, slippery] = this.world.types;
    if (s >= 4 && r < flower) return 'flower';
    if (s >= 4 && r < bee) return 'bee';
    if (s >= 4 && r < slippery) return 'frozen';
    return 'normal';
  }

  spawnNext() {
    const p = this.diff.params;
    const rnd = this.daily ? mulberry32((this.seedBase + ++this.throwIdx * 0x9e3779b1) | 0) : Math.random;
    const n = this.landed; // the first throw of a new stage always shows that stage's new thing
    const between = (a, b) => Math.floor(a + rnd() * (b - a + 1));
    const gap = between(p.gapMin, p.gapMax);
    const y = this.current.baseY - gap;
    let x;
    do { x = between(110, GAME_W - 110); } while (Math.abs(x - this.current.baseX) < 140);
    const moving = rnd() < p.moveChance || n === STAGE_NESTS
      ? { amp: Math.min(p.moveAmp, x - 80, GAME_W - 80 - x), speed: p.moveSpeed, phase: rnd() * Math.PI * 2 }
      : null;
    const main = this.spawnNest(x, y, { scale: p.nestScale, moving, type: this.pickType(rnd), bonus: 1 });

    // Risk vs reward: sometimes offer a second, harder, +3 nest.
    this.choiceNests = null;
    if (rnd() < p.choiceChance && !(n > 0 && n % STAGE_NESTS === 0)) { // a stage opener shows its new thing alone
      let hx;
      do { hx = between(110, GAME_W - 110); } while (Math.abs(hx - x) < 220);
      const hard = this.spawnNest(hx, y - 130, { scale: p.nestScale * 0.72, moving: null, type: 'normal', bonus: 3 });
      this.choiceNests = [main, hard];
    }

    // A windy world's gusts only join in once wind has been introduced.
    const windy = n === STAGE_NESTS * 3 ? 1 : p.windChance + (this.diff.ramping ? this.world.windy : 0);
    this.wind = rnd() < windy ? between(60, p.windMax) * (rnd() < 0.5 ? -1 : 1) : 0;
    this.registry.set('wind', this.wind);
    this.nextGolden = rnd() < p.goldenChance;

    // Hazards. Never a creature while the nest you are sitting in is crumbling: that would not be fair.
    const crumbleRoll = rnd(), threatRoll = rnd(), threatPhase = rnd() * Math.PI * 2;
    if (!this.choiceNests && (crumbleRoll < p.crumbleChance || n === STAGE_NESTS * 4)) main.setCrumbly();
    if (!this.choiceNests && !this.current.crumbly && (threatRoll < p.threatChance || n === STAGE_NESTS * 2)) {
      this.threat = new Threat(this, this.world.threat, this.current, main, 1.5 + Math.min(0.8, n * 0.012), threatPhase, this.clock);
    }
    return main;
  }

  onDown(pointer) {
    this.audio.init();
    // The pause button owns exactly its own rectangle; every other press charges.
    const btn = pauseSpot(), px = pointer.x - view.ox; // px: in the play column's coordinates
    if (Math.abs(px - btn.x) <= btn.size / 2 && Math.abs(pointer.y - hudInset() - btn.y) <= btn.size / 2) return;
    if (this.choiceNests && this.state === 'idle') {
      const [a, b] = this.choiceNests;
      this.targetNest = Math.abs(px - a.x) < Math.abs(px - b.x) ? a : b;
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
    this.audio.init(); // phones only let sound start once a finger lifts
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
    let power = this.power;
    if (this.assist && this.throws < ASSIST_THROWS) power = POWER_CENTER + (power - POWER_CENTER) * 0.2;
    const k = kOf(power);
    this.crumbleT = null; this.noLand = null;
    this.current.back.rotation = 0; this.current.front.rotation = 0;
    if (this.streak >= 3) this.trail.start();
    this.egg.launch(v.x * k, v.y * k);
    this.throws++;
    this.crossed = false; this.missRatio = null;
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
    if (this.threat) this.threat.update(t);
    this.updateCrumble(dt, t);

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
        if (this.threat && !this.noLand && this.threat.hits(this.egg.x, this.egg.y)) this.bonk();
        this.checkLanding();
        if (this.state === 'flying' && !this.crossed && this.egg.vy > 0 && this.egg.y > this.targetNest.baseY) {
          this.crossed = true; // first time on the way down below the target's rim: how far off was it?
          this.missRatio = Math.abs(this.egg.x - this.targetNest.x) / this.targetNest.halfWidth;
        }
      }
      if (this.state === 'flying') {
        this.egg.setMood(this.egg.vy > 0 && this.egg.y > this.targetNest.baseY + 50 ? 'scared' : 'fly');
        if (this.egg.y > this.camY + view.h + 120) this.gameOver();
      }
    }
    this.egg.tick(dt);
    this.placeBuddy(t);
    this.updateCoach();

    const want = this.desiredScroll();
    this.camY += (want - this.camY) * (1 - Math.exp(-6 * dt)); // frame-rate independent easing
    this.cameras.main.scrollY = this.camY;
    this.fol1.tilePositionY = this.camY * 0.45;
    this.fol2.tilePositionY = this.camY * 0.22;
    this.backdrop.scroll(this.camY);
    this.updateAmbient(dt, t);
    this.updateCameo(dt);
    this.backdrop.sync();
  }

  desiredScroll() {
    let focus = (this.current.baseY + this.targetNest.baseY) / 2;
    if (this.state === 'charging') focus -= 46 * this.power; // anticipation
    if (this.state === 'flying') focus = Math.min(focus, this.egg.y + 200);
    return focus - (view.h - GAME_H * 0.48); // a taller screen shows more sky above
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
    g.beginPath(); g.arc(x, y, 60, -Math.PI / 2, Math.PI * 1.5); g.strokePath();
    if (this.coach) { // early on, show where the gold zone is so the very first throws make sense
      g.lineStyle(10, 0xffdf8a, 0.5);
      g.beginPath();
      g.arc(x, y, 60, -Math.PI / 2 + (POWER_CENTER - SWEET_HALF) * Math.PI * 2, -Math.PI / 2 + (POWER_CENTER + SWEET_HALF) * Math.PI * 2);
      g.strokePath();
    }
    const sweet = Math.abs(p - POWER_CENTER) < SWEET_HALF;
    g.lineStyle(10, sweet ? 0xffdf8a : 0xffffff, 0.9);
    g.beginPath(); g.arc(x, y, 60, -Math.PI / 2, -Math.PI / 2 + p * Math.PI * 2); g.strokePath();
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
    if (this.egg.vy <= 0 || this.noLand === 'all') return;
    // a bonked egg can only drop back into the nest it came from
    const cands = this.noLand === 'target' ? [this.current]
      : this.choiceNests ? [...this.choiceNests, this.current] : [this.targetNest, this.current];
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
    this.trail.stop();
    if (this.current.crumbly) this.crumbleT = CRUMBLE_SEC;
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
    this.trail.stop();
    const dodged = !!this.threat;
    if (this.threat) { this.threat.leave(); this.threat = null; }
    this.landed++;
    Save.worldLanding(this.worldIdx, ((this.landed - 1) % STAGE_NESTS) + 1);
    const newStage = this.landed % STAGE_NESTS === 0;
    const hatched = Save.addNest();
    const pts = n.bonus * (golden ? 3 : 1) * (perfect ? comboMult : 1) + (lucky ? 2 : 0) + (newStage ? STAGE_BONUS : 0);
    this.score += pts;
    this.registry.set('landed', this.landed);
    this.goalSlot = 0; // several goals can finish on one landing; each gets its own lines
    this.goal('nests', 1, n);
    if (perfect) { this.goal('perfect', 1, n); this.goal('combo', comboMult, n); }
    if (dodged) this.goal('owl', 1, n);
    this.goal('score', this.score, n);
    this.goal('stage', Math.floor(this.landed / STAGE_NESTS) + 1, n);
    this.registry.set('score', this.score);
    this.registry.set('combo', perfect ? comboMult : 1);
    // Every run feeds the all-time best (and so the egg colours); a daily run also tracks today's best.
    const wasLoaded = Save.loaded;
    const newAll = Save.submit(this.score);
    const newDay = this.daily && Save.submitDaily(this.score);
    if (this.daily ? newDay : newAll) {
      this.registry.set('best', this.daily ? Save.dailyBest : Save.best);
      // Don't announce a "new best" against a record that hasn't loaded yet (slow cloud load).
      if (wasLoaded) this.registry.set('newBest', true);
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
    n.setDesign(this.nestDesign());
    this.diff.set(this.landed);
    this.cleanupNests();
    if (newStage) this.enterWorld(); // before the next nest is made, so it belongs to the new world
    if (n.crumbly) this.crumbleT = CRUMBLE_SEC;
    this.targetNest = this.spawnNext();
    this.egg.setGolden(this.nextGolden);
    if (newStage) this.stageBanner(this.landed / STAGE_NESTS + 1);
    if (hatched >= 0) this.hatch(hatched, n);
    this.moveBuddy();
    this.time.delayedCall(220, () => { if (this.state === 'settling') this.state = 'idle'; });
  }

  goal(id, value, nest) {
    const done = Save.goalProgress(id, value);
    if (!done) return;
    const y = 520 + 92 * this.goalSlot++;
    this.banner(y, 'GOAL DONE!  ' + done.text, '#c8f0a8', 34);
    this.banner(y + 44, '+3 nests toward your next bird', '#ffffff', 28);
    this.audio.golden();
    Save.claimGoal().forEach((i) => this.hatch(i, nest));
  }

  stageBanner(stage) {
    this.banner(330, this.world.name, '#ffe08a', 76);
    const news = STAGE_NEWS[stage] || (stage >= 3 ? this.world.threat.hint : '');
    if (news) this.banner(410, news, '#ffffff', 34);
    this.audio.milestone(5);
    this.cameras.main.flash(160, 255, 236, 170);
  }

  banner(y, text, color, size) {
    const t = this.add.text(GAME_W / 2, y + hudInset(), text, { fontFamily: FONT, fontSize: size + 'px', fontStyle: '800', color })
      .setOrigin(0.5).setScrollFactor(1, 0).setDepth(40).setStroke('#57703f', 8).setScale(0.4);
    this.tweens.add({ targets: t, scale: 1, duration: 240, ease: 'Back.easeOut' });
    this.tweens.add({ targets: t, alpha: 0, y: '-=40', delay: 1500, duration: 450, onComplete: () => t.destroy() });
  }

  // The companion chosen on the birds screen perches by whichever nest you sit in.
  makeBuddy() {
    const i = Save.companion;
    this.buddy = i < 0 ? null : this.add.image(0, 0, 'bird' + i).setDepth(5.8).setDisplaySize(76, 76);
    if (!this.buddy) return;
    this.buddyHop = 0;
    this.buddySide = this.current.x < GAME_W / 2 ? 1 : -1;
    this.placeBuddy(0);
  }

  // on the side of the nest that has more room, looking at the egg
  buddySpot() {
    const n = this.current;
    return [Phaser.Math.Clamp(n.x + this.buddySide * (n.halfWidth + 30), 40, GAME_W - 40), n.baseY - 6];
  }

  placeBuddy(t) {
    if (!this.buddy || this.buddyHop > 0) return;
    const [x, y] = this.buddySpot();
    this.buddy.setPosition(x, y + Math.sin(t * 3) * 3).setFlipX(this.buddySide > 0);
  }

  // hops over to the nest just landed in, following it if it moves
  moveBuddy() {
    const bird = this.buddy;
    if (!bird) return;
    this.buddySide = this.current.x < GAME_W / 2 ? 1 : -1;
    const x0 = bird.x, y0 = bird.y, hop = { t: 0 };
    bird.setFlipX(this.buddySpot()[0] < x0);
    this.buddyHop = 1;
    this.buddyTween?.stop();
    this.buddyTween = this.tweens.add({
      targets: hop, t: 1, duration: 420, ease: 'Sine.easeInOut',
      onUpdate: () => {
        const [x, y] = this.buddySpot();
        bird.setPosition(x0 + (x - x0) * hop.t, y0 + (y - y0) * hop.t - Math.sin(Math.PI * hop.t) * 90);
      },
      onComplete: () => { this.buddyHop = 0; },
    });
  }

  // A new bird for the collection pops out of the nest just landed in.
  hatch(i, nest) {
    const bird = this.add.image(nest.x, nest.baseY - 20, 'bird' + i).setDepth(31);
    const k = 72 / bird.width; // painted birds are stored at twice the drawn size
    bird.setScale(0.3 * k);
    this.tweens.add({ targets: bird, y: nest.baseY - 190, scale: 1.7 * k, duration: 420, ease: 'Back.easeOut' });
    this.tweens.add({ targets: bird, x: nest.x + (nest.x < GAME_W / 2 ? 420 : -420), y: nest.baseY - 420, alpha: 0, delay: 1500, duration: 800, ease: 'Quad.easeIn', onComplete: () => bird.destroy() });
    this.banner(930, 'NEW BIRD: ' + BIRDS[i].name + '!', '#c8f0a8', 46);
    this.audio.golden();
  }

  // A creature knocked the egg out of the air: it can no longer reach the next nest.
  bonk() {
    this.noLand = 'target';
    this.crossed = true; this.missRatio = null; // a bonk is not a near miss
    this.egg.vx *= -0.35;
    this.egg.vy = Math.max(120, this.egg.vy * 0.2);
    this.egg.setMood('scared');
    this.popup(this.egg.x, this.egg.y - 40, 'BONK!', '#ffb95e', 44);
    this.audio.lucky();
    this.cameras.main.shake(140, 0.005);
  }

  updateCrumble(dt, t) {
    if (this.crumbleT === null || this.state === 'flying' || this.state === 'over') return;
    this.crumbleT -= dt;
    this.current.wobble(1 - this.crumbleT / CRUMBLE_SEC, t);
    if (this.crumbleT > 0) return;
    this.crumbleT = null;
    this.cancelCharge();
    this.current.crumble();
    this.popup(this.current.x, this.current.baseY - 120, 'CRUMBLED!', '#ffb95e', 40);
    this.egg.vx = 0; this.egg.vy = 0;
    this.noLand = 'all'; this.missRatio = null; this.crossed = true;
    this.state = 'flying';
  }

  popup(x, y, txt, color, size = 42) {
    const t = this.add.text(x, y, txt, { fontFamily: FONT, fontSize: size + 'px', fontStyle: '800', color })
      .setOrigin(0.5).setDepth(30).setStroke('#57703f', 6).setScale(0.6);
    this.tweens.add({ targets: t, scale: 1, duration: 140, ease: 'Back.easeOut' });
    this.tweens.add({ targets: t, y: y - 80, alpha: 0, duration: 900, delay: 120, ease: 'Cubic.easeOut', onComplete: () => t.destroy() });
  }

  burst(x, y, perfect, tint) {
    const b = this.world.burst;
    const dust = this.add.particles(x, y, 'dot', {
      speed: { min: 60, max: 200 }, angle: { min: 200, max: 340 },
      scale: { start: 0.7, end: 0 }, lifespan: 500, emitting: false, tint: tint === 0xffffff ? b.dust : tint,
    }).setDepth(8);
    dust.explode(perfect ? 16 : 9);
    const fe = this.add.particles(x, y - 10, b.tex, {
      speed: { min: 40, max: 140 }, angle: { min: 180, max: 360 },
      scale: { start: 0.9, end: 0.4 }, alpha: { start: 1, end: 0 }, tint: b.tint,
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
    // "So close": the egg was within about 2.5 nest half-widths (roughly 30 ms of timing) of the target when it fell past it.
    this.registry.set('near', this.missRatio !== null && this.missRatio < 2.5);
    if (this.daily && this.score > 0) Save.finishDaily();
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
    this.egg.rotation = 0; this.egg.setScale(this.egg.base).setAlpha(1);
    this.noLand = null; this.crumbleT = null;
    this.trail.stop();
    this.current.restore();
    this.egg.setMood('idle');
    this.streak = 0;
    this.registry.set('combo', 1);
    this.inputLockUntil = this.time.now + 450;
    this.burst(this.current.x, this.current.baseY - 10, true, 0xffe9a8);
    this.audio.golden();
  }

  // ---- first-throw coaching ----

  makeCoach() {
    const style = { fontFamily: FONT, fontSize: '40px', fontStyle: '800', color: '#ffffff', align: 'center' };
    this.coachTxt = this.add.text(GAME_W / 2, view.h - 240, '', style).setOrigin(0.5).setScrollFactor(1, 0).setDepth(40)
      .setStroke('#57703f', 8).setVisible(false);
    this.tweens.add({ targets: this.coachTxt, scale: 1.06, duration: 520, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    // A brand-new player skipped the menu, so the name shows once, over the first throw, then fades.
    if (Save.isNew && !this.registry.get('titleShown')) {
      this.registry.set('titleShown', true);
      const t = this.textures.exists('logo')
        ? this.add.image(GAME_W / 2, 330 + hudInset(), 'logo')
        : this.add.text(GAME_W / 2, 330 + hudInset(), 'FLEDGE', { fontFamily: FONT, fontSize: '112px', fontStyle: '800', color: '#fffdf2' })
          .setOrigin(0.5).setStroke('#5d7a43', 14);
      t.setScrollFactor(1, 0).setDepth(40);
      this.tweens.add({ targets: t, alpha: 0, delay: 2200, duration: 700, onComplete: () => t.destroy() });
    }
  }

  updateCoach() {
    let msg = '';
    if (this.coach && this.throws < 3) {
      if (this.state === 'charging') msg = 'RELEASE when the ring\nglows gold!';
      else if (this.state === 'idle') msg = this.throws === 0 ? words('HOLD anywhere to charge', 'HOLD click or SPACE\nto charge') : 'HOLD again';
    }
    if (msg !== this._coachMsg) {
      this._coachMsg = msg;
      this.coachTxt.setText(msg).setVisible(!!msg);
    }
  }

  // ---- worlds & ambience ----

  // The nest design you chose, as a texture suffix ('' = each world's own nest).
  nestDesign() {
    const d = NEST_DESIGNS[Save.nestPick - 1];
    return d ? '_d_' + d.id : '';
  }

  // Which shell the egg wears here: [texture prefix, glow colour].
  eggShell() {
    const pick = Save.eggPick;
    if (pick >= DESIGN_EGG) {
      const d = EGG_DESIGNS[pick - DESIGN_EGG];
      return ['egg_' + d.id, d.halo ?? null];
    }
    const w = pick === 0 ? this.world : WORLDS[Math.max(0, pick - 1)];
    return [w.egg, w.halo];
  }

  enterWorld() {
    Save.reachWorld(this.worldIdx); // the one just crossed: a daily run can start away from the meadow
    this.worldIdx = worldIndexAt(this.startWorld, this.landed / STAGE_NESTS);
    this.world = WORLDS[this.worldIdx];
    this.registry.set('world', this.worldIdx);
    Save.reachWorld(this.worldIdx);
    this.audio.setWorld(this.world.sound);
    this.nests.forEach((n) => n.setWorld(this.world));
    this.dressWorld(true);
    this.time.delayedCall(260, () => {
      const [shell, halo] = this.eggShell();
      if (Save.eggPick === 0) this.egg.morph(shell, halo);
      this.burst(this.egg.x, this.egg.y, true, this.world.burst.dust);
    });
  }

  // Sky, weather, particles and trail for the current world.
  dressWorld(fade) {
    const w = this.world;
    if (fade) this.backdrop.setWorld(w, true);
    if (w.rain) this.rain.start(); else this.rain.stop();
    this.fireflies.forEach((f) => f.setVisible(!!w.fireflies));
    this.trail.setParticleTint(w.trail);
    this.makeAmbient();

    if (this.lookTween) this.lookTween.stop();
    const from = { ...this.lookCur }, to = w.look;
    const lerpC = (a, b, t) => {
      const c = Phaser.Display.Color.Interpolate.ColorWithColor(
        Phaser.Display.Color.IntegerToColor(a), Phaser.Display.Color.IntegerToColor(b), 100, t * 100);
      return Phaser.Display.Color.GetColor(c.r, c.g, c.b);
    };
    const apply = (cur) => {
      this.overlay.setFillStyle(cur.overlay, this.paintedBg ? 0 : cur.oa); // painted skies carry their own light
      this.fol1.setTint(cur.f1);
      this.fol2.setTint(cur.f2);
      this.sun.setAlpha(cur.sunA);
    };
    if (!fade) { this.lookCur = { ...to }; apply(this.lookCur); return; }
    const o = { t: 0 };
    this.lookTween = this.tweens.add({
      targets: o, t: 1, duration: 1400, ease: 'Sine.easeInOut',
      onUpdate: () => {
        const t = o.t;
        Object.assign(this.lookCur, {
          overlay: lerpC(from.overlay, to.overlay, t), oa: from.oa + (to.oa - from.oa) * t,
          f1: lerpC(from.f1, to.f1, t), f2: lerpC(from.f2, to.f2, t), sunA: from.sunA + (to.sunA - from.sunA) * t,
        });
        apply(this.lookCur);
      },
      onComplete: () => { this.lookCur = { ...to }; apply(this.lookCur); this.lookTween = null; },
    });
  }

  // Drifting leaves, spray, sand, snow or embers, depending on the world.
  makeAmbient() {
    this.leaves.forEach((s) => s.destroy());
    const a = this.world.ambient, F = Phaser.Math.FloatBetween;
    this.leaves = [];
    const count = Math.round(a.count * Math.min(3, (view.w * view.h) / (GAME_W * GAME_H)));
    for (let i = 0; i < count; i++) {
      const s = this.add.image(Math.random() * view.w, Math.random() * view.h, a.tex)
        .setScrollFactor(0).setDepth(15).setAlpha(a.alpha).setScale(F(a.scale[0], a.scale[1]))
        .setTint(a.tints[i % a.tints.length]);
      s.vx = F(a.vx[0], a.vx[1]);
      s.vy = F(a.vy[0], a.vy[1]);
      s.spin = F(-a.spin, a.spin);
      s.sway = Math.random() * Math.PI * 2;
      this.leaves.push(s);
    }
  }

  makeWeather() {
    if (this.rain) this.rain.destroy();
    this.rain = this.add.particles(0, 0, 'drop', {
      x: { min: 0, max: view.w + 80 }, y: -20,
      lifespan: (1400 * view.h) / GAME_H, speedY: { min: 720, max: 900 }, speedX: { min: -70, max: -30 },
      alpha: 0.55, quantity: 2, frequency: (30 * GAME_W) / view.w,
    }).setScrollFactor(0).setDepth(15);
    if (!this.world.rain) this.rain.stop();
    (this.fireflies || []).forEach((f) => f.destroy());
    this.fireflies = [];
    for (let i = 0; i < Math.round(9 * Math.min(3, view.w / GAME_W)); i++) {
      const f = this.add.image(Math.random() * view.w, 300 + Math.random() * (view.h - 380), 'dot')
        .setScrollFactor(0).setDepth(15).setScale(0.45).setTint(0xffe9a0).setVisible(!!this.world.fireflies);
      f.ph = Math.random() * Math.PI * 2;
      f.vx = Phaser.Math.FloatBetween(-14, 14);
      f.vy = Phaser.Math.FloatBetween(-10, 10);
      this.fireflies.push(f);
    }
  }

  // Before creatures can hurt, the world's own one passes by far behind, as a preview of what is coming.
  updateCameo(dt) {
    const d = this.world.threat;
    if (this.landed >= STAGE_NESTS * 2 || this.worldIdx === 0 || d.kind === 'drop' || !this.textures.exists(d.key)) return;
    this.cameoT -= dt;
    if (this.cameoT > 0) return;
    this.cameoT = 9;
    const left = Math.random() < 0.5;
    const x0 = left ? -80 : view.w + 80, x1 = left ? view.w + 80 : -80;
    const y = d.kind === 'leap' ? view.h + 60 : 240 + Math.random() * 120;
    const c = this.add.image(d.kind === 'leap' ? view.ox + 120 + Math.random() * 480 : x0, y, d.key)
      .setScrollFactor(0).setDepth(3).setScale(0.5).setAlpha(0.8).setFlipX(!left);
    if (d.kind === 'leap') this.tweens.add({ targets: c, y: view.h - 260, duration: 800, yoyo: true, ease: 'Quad.easeOut', onComplete: () => c.destroy() });
    else this.tweens.add({ targets: c, x: x1, duration: 4200, onComplete: () => c.destroy() });
  }

  updateAmbient(dt, t) {
    for (const s of this.leaves) {
      s.sway += dt * 2;
      s.x += (s.vx + this.wind * 0.35 + Math.sin(s.sway) * this.world.ambient.sway) * dt;
      s.y += s.vy * dt;
      s.angle += s.spin * dt;
      if (s.y > view.h + 30) { s.y = -30; s.x = Math.random() * view.w; }
      if (s.y < -40) { s.y = view.h + 20; s.x = Math.random() * view.w; }
      if (s.x > view.w + 40) s.x = -30;
      if (s.x < -40) s.x = view.w + 30;
    }
    for (const f of this.fireflies) {
      if (!f.visible) continue;
      f.ph += dt * 2.2;
      f.x += f.vx * dt; f.y += f.vy * dt;
      f.setAlpha(0.25 + 0.5 * Math.abs(Math.sin(f.ph)));
      if (f.x < -20) f.x = view.w + 20; if (f.x > view.w + 20) f.x = -20;
      if (f.y < 100) f.y = view.h; if (f.y > view.h + 20) f.y = 100;
    }
  }
}
