import { GAME_W, GAME_H, CALM, GRAVITY, FONT, SKINS, BIRDS, STAGE_NESTS, STAGE_BONUS, mulberry32 } from '../utils/Constants.js';
import { ALERT } from '../utils/Ui.js';
import { Save, dayNumber } from '../utils/SaveStore.js';
import { YT } from '../utils/YTSdk.js';
import Nest from '../objects/Nest.js';
import Egg from '../objects/Egg.js';
import { EGG_DESIGNS, NEST_DESIGNS, DESIGN_EGG } from '../utils/Designs.js';
import DifficultyManager from '../managers/DifficultyManager.js';
import Threat, { HIVE, NET, TONGUE, SHOTS, SNOWBALL } from '../objects/Threat.js';
import Villain from '../objects/Villain.js';
import Flood from '../objects/Flood.js';
import { villainOf } from '../utils/Villains.js';
import Passenger from '../objects/Passenger.js';
import Friend from '../objects/Friend.js';
import Family from '../objects/Family.js';
import Moments from '../objects/Moments.js';
import ClimbRun, { NAME_Y } from '../objects/ClimbRun.js';
import { GIFTS, GIFT_SLOW } from '../utils/Climb.js';
import { twistOf } from '../utils/Twists.js';
import { WORLDS, worldIndexAt, dailyStartWorld, worldOfUid, pickTex } from '../utils/Worlds.js';
import Backdrop from '../objects/Backdrop.js';
import { view, pauseSpot, hudInset, onLayout } from '../utils/Layout.js';
import { words, onInputMode, usingDesktop } from '../utils/InputMode.js';
import { POWER_CENTER, SWEET_HALF, SWEEP_SEC, PERFECT, FEATHER_REACH, EGG_MIDDLE, ICE_GRIP, FLUTTER, DESKTOP, kOf, truePower, flightTime, aim, landing, flight } from '../utils/Throw.js';
import { layout, secondChance, LEVELS, lastOf, halfOf, isLast, perchOf, CHOICE_RISE, CHOICE_SCALE, FLUTTER_FROM } from '../utils/Levels.js';
import { due, keysOf, freeStory } from '../utils/Cutscenes.js';
import { carries, isEnding, isReunion, isStolen, lostTex, meets, parentTex, petals, friendOf, withFriend, secondHalf, nearHome, friendTex, memoryPieces } from '../utils/Story.js';

const CRUMBLE_SEC = 4;  // how long a crumbling nest holds once you have landed in it
const ASSIST_THROWS = 2; // a first-ever player's first throws are eased toward the gold zone
// After this many failed tries at a level the game quietly eases off: slower ring, wider gold zone.
const EASE_AFTER = 3;
const EASE_AFTER_LEARNING = 1; // in the first levels (`easy` in utils/Levels.js) sooner
const BARELY = 0.3;     // let go before the ring gets this far, and the throw could not reach: a tap, not a throw
const SWIRL = 0.12;     // how far a sand whirl drives the gold spot, either way
const BOLT_MERCY = 2.8; // whoever lands under a thundercloud has at least this long
const PORTAL_DROP = 300; // how far above the next nest a portal lets the egg out
const GUST_BLOWS = 1.5; // seconds a gust lasts
const GUST_CALM = 2.2;  // and the lull after it, longer once the game eases off
const MOON_ON = 2.4;    // seconds a moon nest stays
const TOO_LATE = 0.16;  // a tap this close to landing is the next press coming early, not a flutter
const SLIDE_CANCEL = 180; // sliding a held finger this far down lets go of the charge without a throw
// What each new stage adds (stage 3 announces the world's own creature).
const STAGE_NEWS = [null, null, 'Some nests move now', null, 'The wind picks up', 'Cracked nests crumble. Be quick!'];
const COMBO_WORDS = [
  ['NICE!', '#ffffff'], ['GREAT!', '#ffefc0'], ['AMAZING!', '#ffe08a'],
  ['PERFECT!', '#ffd76a'], ['ON FIRE!', '#ffb95e'], ['ON FIRE!', '#ffb95e'], ['ON FIRE!', '#ffb95e'], ['LEGENDARY!', '#ff9ae0'],
];
const HOT = [[8, 0xff7ad8], [5, 0xff7a2c]]; // the trail's colour from this many perfects in a row (below that, the world's)
const RECORD_FROM = 5;  // a record of perfects in a row is worth saying from here

export default class GameScene extends Phaser.Scene {
  constructor() { super('Game'); }

  create() {
    this.audio = this.registry.get('audio');
    if (CALM) ['shake', 'flash', 'zoomTo'].forEach((k) => { this.cameras.main[k] = () => this.cameras.main; });
    this.diff = new DifficultyManager();
    YT.gameReady(); // the first throw is playable right now (idempotent: later runs don't re-send it)
    this.daily = !!this.registry.get('daily');
    // Journey: a fixed course of nests. Endless and daily runs have no level; an endless one has a `climb` (objects/ClimbRun.js).
    this.climb = null;
    this.levelIndex = this.registry.get('level') ?? null;
    this.level = this.levelIndex === null ? null : layout(this.levelIndex);
    this.banners = []; this.logo = null;
    this.perfects = 0; this.feather = null; this.featherHeld = false; this.featherMissed = false;
    this.featherGot = !!this.level && !this.level.feather; // a level without a floating feather gives it for coming home
    // the glow: perfects in a row; the nest it has made wider, and the sleeping egg in it
    this.glowRun = 0; this.glowPending = false; this.glowNest = null; this.glowEgg = null;
    this.clean = true; // not one fall yet, from the first nest on
    this.recordSaid = false;
    this.missAt = {}; this.caught = false; // misses at each nest, and whether Robin has caught the egg yet this level
    this.early = null; // a press that came just before the egg had settled, and is still held (its pointer, or 'key')
    this.dived = {}; this.dives = 0; // the Kingfisher's practice dives: at which nests, and how many
    const ease = this.level && Save.failsAt(this.levelIndex) >= (this.level.easy ? EASE_AFTER_LEARNING : EASE_AFTER);
    this.ease = ease;
    this.setTiming();
    this.grip = ease ? ICE_GRIP + 0.12 : ICE_GRIP;
    this.gustCalm = ease ? GUST_CALM + 1 : GUST_CALM;
    this.moonOn = ease ? MOON_ON + 0.8 : MOON_ON;
    this.gust = null; this.gustNow = 0;
    this.sweet = POWER_CENTER;      // where this throw's gold spot sits on the ring
    this.dressed = null;            // the world whose own nests are on screen
    this.dark = null;               // the darkness of the last world
    this.swirl = null;              // a sand whirl: the spot drifts to and fro
    this.flutterOn = this.level ? this.levelIndex >= FLUTTER_FROM : !this.daily && (Save.perks.flutter || Save.levelDone(FLUTTER_FROM));
    this.fluttered = false; this.sprung = false;
    this.villain = null; this.flood = null; this.moments = null; this.hits = 0; this.cause = null; this.rides = 0; this.dropping = false;
    // Daily run: every stage's nests come from a generator seeded by today's date + the stage number,
    // so the course is the same for everyone that day no matter which choices a player made earlier.
    this.today = dayNumber(); // the day this run belongs to, also when it goes on past midnight
    this.seedBase = this.daily ? (this.today * 7919 + 12345) | 0 : 0;
    this.throwIdx = 0;
    this.landed = 0; this.threat = null; this.crumbleT = null; this.noLand = null;
    // Endless runs set out from the meadow, or the world chosen on their page; the daily run starts somewhere else each day.
    this.startWorld = this.daily ? dailyStartWorld(this.today) : this.level ? this.level.world : Save.climbStart;
    this.worldIdx = this.startWorld;
    this.world = WORLDS[this.worldIdx];
    this.registry.set('world', this.worldIdx);
    this.audio.setWorld(this.world.sound);
    // the very first throws of the Journey: the ring waits on the gold for the player to let go
    this.guided = this.levelIndex === 0 && !this.daily && !Save.levelDone(0);
    this.assist = this.guided || (!this.daily && Save.isNew);
    this.registry.set('landed', 0);
    this.throws = 0;
    this.twoNests = 0; // charges with a fake nest beside the real one: the first ones show how to switch or let go
    // new players get the gold zone drawn on the ring
    this.coach = !this.daily && (this.level ? !Save.levelDone(1) : Save.best < 15);
    this.score = 0; this.streak = 0; this.wind = 0; this.nextGolden = false;
    // Nest motion and the aim prediction share one game clock that only advances while the game runs,
    // so a pause/resume can't teleport moving nests (absolute wall time would).
    this.clock = 0;
    this.registry.set('score', 0);
    this.registry.set('best', this.daily ? Save.dailyBestOn(this.today) : Save.best); // persistence is owned by SaveStore
    this.registry.set('bestLabel', this.daily ? 'TODAY' : 'BEST');
    this.registry.set('near', false);
    this.registry.set('newBest', false);
    this.registry.set('combo', 1);
    this.registry.set('wind', 0);
    this.registry.set('gust', false);
    this.registry.set('state', 'playing');
    this.registry.set('reviveUsed', false);
    this.registry.set('lives', this.level?.misses ?? 1); // free misses: one a run, two in the long levels
    this.registry.set('event', ''); this.registry.set('gifts', '');
    if (!this.level && !this.daily) {
      this.climb = new ClimbRun(this);
      if (this.climb.perks.life) this.registry.set('lives', 2);
      this.diff.set(this.climb.height);
      this.setTiming();
    }
    this.inputLockUntil = this.time.now + 350;

    // Painted skies (one per world) replace the drawn sky when they exist.
    this.paintedBg = this.textures.exists('bg_meadow');
    this.backdrop = new Backdrop(this);
    this.backdrop.hour = this.level?.hour ?? null; // the Meadow's levels go from morning to night
    this.backdrop.setWorld(this.world);
    this.sun = this.add.image(150, 180, 'sun').setScrollFactor(0).setDepth(1).setScale(1.4).setVisible(this.level?.hour !== 'night');
    this.fol2 = this.add.tileSprite(GAME_W / 2, GAME_H / 2, GAME_W, GAME_H, 'foliage2').setScrollFactor(0).setDepth(1);
    this.fol1 = this.add.tileSprite(GAME_W / 2, GAME_H / 2, GAME_W, GAME_H, 'foliage1').setScrollFactor(0).setDepth(2);
    this.overlay = this.add.rectangle(GAME_W / 2, GAME_H / 2, GAME_W, GAME_H, 0xffffff, 0).setScrollFactor(0).setDepth(16);
    if (this.paintedBg) { this.sun.setVisible(false); this.fol2.setVisible(false); this.fol1.setVisible(false); } // the drawn foliage scratches over painted skies

    this.nests = [];
    this.choiceNests = null;
    // a try after a fall starts at the retry perch, if it was reached: what was won before it is kept
    const perch = this.level && this.registry.get('perch');
    this.perch = perch && perch.index === this.levelIndex ? perch : null;
    this.perchHop = this.level ? perchOf(this.level) : -1;
    if (this.perch) {
      this.clean = false;
      this.landed = this.perch.landed; this.perfects = this.perch.perfects; this.featherGot = this.perch.feather;
      this.registry.set('landed', this.landed);
      this.report();
    }
    this.current = this.perch ? this.spawnNest(this.perch.x, this.perch.y, { scale: this.perch.scale, moving: null })
      : this.spawnNest(GAME_W / 2, 600, { scale: this.level ? this.level.start.scale : 1, moving: null });
    this.current.setDesign(this.nestDesign());
    this.targetNest = this.spawnNext();
    this.egg = new Egg(this, this.current.x, this.current.y - 16);
    this.egg.applySkin(SKINS[Save.skin].tint);
    this.egg.setShell(...this.eggShell());
    this.makeBuddy();
    this.state = 'idle';
    this.makeVillain();
    this.power = 0; this.powerDir = 1;
    this.meter = this.add.graphics().setDepth(9);
    this.markPic = this.add.image(0, 0, 'feather_gold').setDepth(9.1).setVisible(false); // sits by the orange mark
    this.markPic.setScale(46 / this.markPic.height);
    this.camY = this.desiredScroll();
    this.cameras.main.scrollY = this.camY;

    this.makeCoach();
    if (this.level) this.startLevel();
    this.climb?.begin();
    if (this.daily) { // today's twist
      const twist = twistOf(this.today);
      this.banner(330, twist.name, '#ffe08a', 60);
      this.banner(410, twist.text, '#ffffff', 34);
    }
    // gold trail behind the egg while a perfect streak is running
    this.trail = this.add.particles(0, 0, 'dot', {
      follow: this.egg, lifespan: 320, frequency: 22, scale: { start: 1.1, end: 0 }, alpha: { start: 0.8, end: 0 }, emitting: false,
    }).setDepth(5.5);
    this.startStory();
    this.leaves = [];
    this.makeWeather();
    this.cameoT = 5;
    this.lookCur = { ...this.world.look };
    this.lookTween = null;
    this.dressWorld(false);
    onLayout(this, () => this.relayout());
    onInputMode(this, () => { this._coachMsg = null; this.setTiming(); });

    this.input.on('pointerdown', this.onDown, this);
    this.input.on('pointerup', this.onUp, this);
    this.input.on('pointermove', this.onSlide, this);
    this.input.on('pointerupoutside', this.onUp, this); // let go beside or outside the game
    // Desktop keyboard: SPACE charges/throws, arrows pick between choice nests.
    this.input.keyboard.on('keydown-SPACE', this.onKeySpace, this);
    this.input.keyboard.on('keyup-SPACE', this.onUp, this);
    // the window lost the keyboard: a held SPACE is never reported as let go, so the charge is dropped (this pauses nothing)
    const keysLost = () => { if (this.byKey || this.early === 'key') this.cancelCharge(); };
    window.addEventListener('blur', keysLost);
    this.input.keyboard.on('keydown-LEFT', () => this.pickChoice(-1));
    this.input.keyboard.on('keydown-RIGHT', () => this.pickChoice(1));
    this.input.keyboard.on('keydown-DOWN', () => { if (this.state === 'charging' && this.registry.get('state') === 'playing') this.cancelCharge(); });
    this.events.once('shutdown', () => {
      window.removeEventListener('blur', keysLost);
      this.input.off('pointerdown', this.onDown, this);
      this.input.off('pointerup', this.onUp, this);
      this.input.off('pointermove', this.onSlide, this);
      this.input.off('pointerupoutside', this.onUp, this);
      this.input.keyboard.removeAllListeners();
    });
    // the story so far, the first time this level is played (the level waits underneath, paused)
    this.storyKeep = null;
    if (!this.scene.isActive('Story')) freeStory(this); // (any left from before that came in late)
    if (this.level && !this.daily) this.tellStory(due('before', this.levelIndex));
  }

  // How fast the ring sweeps, and how wide its gold zone is (and with it, how near the middle a perfect landing is).
  // Kinder in the first levels, after a few falls, and with a mouse or keys, which let go later than a finger does.
  setTiming() {
    const [slow, wide] = this.level?.easy ?? [1, 1], c = this.climb;
    const help = this.ease ? 1.25 : c ? (c.gifts.slow ? GIFT_SLOW : 1) * Math.max(0.76, 1 - 0.08 * c.lap) : 1, desk = usingDesktop() ? DESKTOP : { slow: 1, wide: 1, ring: 1 };
    const more = Math.min(2, wide * help * desk.wide);
    this.sweepSec = SWEEP_SEC * slow * help * desk.slow;
    this.perfectPart = PERFECT * more;
    this.sweetHalf = SWEET_HALF * more;
    this.ringSize = desk.ring;
  }

  // Story scenes (scenes/StoryScene.js) over the paused game; then `then`.
  tellStory(ids, then) {
    if (!ids.length) { then?.(); return; }
    this.registry.set('state', 'story');
    // after it, its pictures are let go (all but those of a scene still to come in this level)
    this.scene.launch('Story', { ids, back: 'Game', done: () => { freeStory(this, this.storyKeep || []); then?.(); } });
  }

  // back from a story scene: the tap that ended it is not a throw
  afterStory() { this.early = null; this.inputLockUntil = this.time.now + 300; }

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
    this.flood?.layout();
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
    if (this.level) return this.spawnLevelNext();
    if (this.climb) return this.climb.next();
    const p = this.diff.params;
    twistOf(this.today).change(p);
    const rnd = mulberry32((this.seedBase + ++this.throwIdx * 0x9e3779b1) | 0);
    const n = this.landed;
    // the first throw in a new world is an easy one; the stage's new thing comes on the throw after it
    const breather = n > 0 && n % STAGE_NESTS === 0;
    const brings = (stage) => n === STAGE_NESTS * stage + 1;
    const between = (a, b) => Math.floor(a + rnd() * (b - a + 1));
    const gap = between(p.gapMin, p.gapMax);
    const y = this.current.baseY - gap;
    let x;
    do { x = between(110, GAME_W - 110); } while (Math.abs(x - this.current.baseX) < 140);
    const moving = !breather && (rnd() < p.moveChance || brings(1))
      ? { amp: Math.min(p.moveAmp, x - 80, GAME_W - 80 - x), speed: p.moveSpeed, phase: rnd() * Math.PI * 2 }
      : null;
    const main = this.spawnNest(x, y, { scale: breather ? Math.max(1.2, p.nestScale) : p.nestScale, moving, type: this.pickType(rnd), bonus: 1 });

    // Risk vs reward: sometimes offer a second, harder, +3 nest.
    this.choiceNests = null;
    if (!breather && rnd() < p.choiceChance && ![1, 2, 3, 4].some(brings)) { // the breather, and a stage's new thing, come alone
      let hx;
      do { hx = between(110, GAME_W - 110); } while (Math.abs(hx - x) < 220);
      const hard = this.spawnNest(hx, y - 130, { scale: p.nestScale * 0.72, moving: null, type: 'normal', bonus: 3 });
      this.choiceNests = [main, hard];
    }

    // A windy world's gusts only join in once wind has been introduced.
    const windy = breather ? 0 : brings(3) ? 1 : p.windChance + (this.diff.ramping ? this.world.windy : 0);
    this.wind = rnd() < windy ? between(60, p.windMax) * (rnd() < 0.5 ? -1 : 1) : 0;
    this.registry.set('wind', this.wind);
    this.nextGolden = rnd() < p.goldenChance;

    // Hazards. Never a creature while the nest you are sitting in is crumbling: that would not be fair.
    const crumbleRoll = rnd(), threatRoll = rnd(), threatPhase = rnd() * Math.PI * 2;
    const calm = breather || this.choiceNests;
    if (!calm && (crumbleRoll < p.crumbleChance || brings(4))) main.setCrumbly();
    if (!calm && !this.current.crumbly && (threatRoll < p.threatChance || brings(2))) {
      this.threat = new Threat(this, this.world.threat, this.current, main, 1.5 + Math.min(0.8, n * 0.012), threatPhase, this.clock);
    }
    return main;
  }

  // ---- journey ----

  startLevel() {
    this.report();
    if (Save.isNew) return; // the very first throw has the game's name over it instead
    this.banner(330, 'LEVEL ' + (this.levelIndex + 1), '#ffe08a', 76);
    if (this.level.hint && !this.lesson()) this.banner(410, this.hint(), '#ffffff', 34);
    this.time.delayedCall(2300, () => { if (this.landed === (this.perch?.landed ?? 0)) this.sign(); });
  }

  // the name of the part of the level that begins here
  sign() {
    const words = this.level?.signs?.[this.landed];
    if (!words || this.state === 'won' || this.state === 'over') return;
    this.banner(330, words, '#ffe08a', 56);
    if (this.landed) this.audio.milestone(3);
  }

  // some hints have their own wording for a keyboard
  hint() { const h = this.level.hint; return Array.isArray(h) ? words(h[0], h[1]) : h; }

  // the first level of a world with something new to learn: its hint stays up for the first throws
  lesson() { return !!this.level && (!!this.level.teach || (this.level.step === 0 && this.level.world >= 2)); }

  spawnLevelNext() {
    const i = this.landed, next = this.hopAt(i);
    const h = next.again && !this.featherGot && this.level.steal === undefined ? next.again : next; // the feather was missed: here it is again (Pinch's is not)
    const n = this.placeHop(h, i);
    if (this.level.feather?.hop === i) { this.hangFeather(this.level.feather); this.moments?.snatch(); }
    this.moments?.spawned(i);
    return n;
  }

  // Builds the nest, or two, of one hop and all that goes with it. The words of a hop: utils/Levels.js and utils/Climb.js.
  // i: how many nests were landed on before it
  placeHop(h, i) {
    const moving = h.move ? { amp: h.move[0], speed: h.move[1], phase: h.move[2] ?? (this.levelIndex + i) * 1.7 } : null;
    const y = this.current.baseY - h.gap, type = h.ice ? 'frozen' : h.type || 'normal';
    const n = this.spawnNest(h.x, y, { scale: h.scale, moving, home: h.home, type, plain: h.plain, spring: h.spring, honey: h.honey, frost: h.frost, bubble: h.bubble, portal: h.portal, bolt: h.bolt, cover: h.cover, tag: h.gifts ? GIFTS[h.gifts[0].id].tag : '',
      vent: h.spring && this.world.id === 'volcano', lantern: h.fade && this.world.id === 'night' });
    if (n.storm) n.storm.at = this.clock + h.bolt;
    n.icy = !!h.ice; n.home = h.home;
    if (h.home && isReunion(this.level)) this.family.seat(n);
    this.sweet = h.sweet;
    this.setSwirl(h);
    if (h.acorn) this.hangAcorn(n);
    if (h.crumble) n.setCrumbly();
    if (h.fade) n.setMoon(this.clock, this.moonOn);
    this.choiceNests = null;
    if (h.choice) { // a second, harder nest: landing in it counts as one more perfect, or gives more points (bonus)
      const hard = this.spawnNest(h.choice, y - CHOICE_RISE, { scale: h.scale * CHOICE_SCALE, type: h.bonus ? 'normal' : type, ...(h.bonus ? { bonus: h.bonus } : { tag: '\u2605' }) });
      hard.icy = !!h.ice; hard.star = !h.bonus;
      this.choiceNests = [n, hard];
    }
    if (h.gifts) { // two gifts, and each nest holds one
      const other = this.spawnNest(h.gifts[1].x, y, { scale: h.scale, tag: GIFTS[h.gifts[1].id].tag });
      [n.gift, other.gift] = h.gifts.map((g) => g.id);
      this.choiceNests = [n, other];
    }
    if (h.fake) this.choiceNests = [n, this.spawnNest(h.fake, y, { scale: h.scale, fake: true })]; // one of the two is a trick
    this.wind = h.wind || 0;
    this.gust = h.gust ? { a: h.gust, t0: this.clock } : null;
    this.gustNow = 0;
    this.registry.set('gust', false);
    this.registry.set('wind', this.wind);
    this.nextGolden = !!h.gold;
    if (h.creature) this.threat = new Threat(this, this.world.threat, this.current, n, h.creature, i * 2.1, this.clock);
    if (h.snow) this.threat = new Threat(this, SNOWBALL, this.current, n, h.snow, i * 2.1, this.clock, (this.current.baseX + n.baseX) / 2 < GAME_W / 2 ? 1 : -1);
    if (h.hive) this.threat = new Threat(this, HIVE, this.current, n, h.hive, i * 2.1, this.clock);
    const thrown = h.net || h.tongue || h.shot;
    if (thrown) { // what the thief throws across: quicker with every hit he has taken
      const side = (this.current.baseX + n.baseX) / 2 < GAME_W / 2 ? 1 : -1; // the side he hovers on
      const speed = thrown * (1 + this.hits * 0.12);
      this.threat = new Threat(this, h.net ? NET : h.tongue ? TONGUE : SHOTS[this.villain.who.id], this.current, n, speed, -this.clock * speed * 2.166, this.clock, side);
    }
    if (h.spot) this.hangFeather(h.spot);
    return n;
  }

  // Lightning: it strikes its nest over and over. Nobody should be sitting there just then.
  updateStorm(t) {
    if (this.state === 'won' || this.state === 'over') return;
    for (const n of [this.current, this.targetNest]) {
      if (!n.storm || n.storm.at > t) continue;
      n.storm.at = t + n.storm.every;
      const { x, y } = n.storm.cloud, bolt = this.add.image(n.baseX, (y + n.baseY) / 2 + 24, 'rumble_throw').setDepth(8.2);
      bolt.setScale((n.baseY - y + 60) / bolt.height);
      if (n.cover) { bolt.setScale(bolt.scale * 0.5).setY((y + n.cover.y) / 2 + 6); n.shield(); }
      this.tweens.add({ targets: bolt, alpha: 0, delay: 130, duration: 220, onComplete: () => bolt.destroy() });
      this.burst(x, n.cover ? n.cover.y - 20 : n.baseY, true, 0xfff0a0);
      this.audio.thunder();
      n.bounce();
      if (n.cover) { if (n === this.current) this.popup(n.x, n.baseY - 210, 'SAFE!', '#c8f0a8', 36); continue; }
      if (n === this.current && (this.state === 'idle' || this.state === 'charging')) {
        this.cameras.main.flash(120, 255, 250, 220);
        this.grabbed('ZAP!', 'bolt');
      }
    }
  }

  // landed under a cloud: there is always time for one throw
  shelter(n) { if (n.storm) n.storm.at = Math.max(n.storm.at, this.clock + BOLT_MERCY); }

  // Darkness with a hole of light that goes with the egg. Murk makes it; every hit on him lights things up again.
  updateDark(dt) {
    const l = this.rules;
    if (!l?.dark) { if (this.dark?.alpha) this.dark.setAlpha(Math.max(0, this.dark.alpha - dt)).setPosition(this.egg.x, this.egg.y - 20); return; }
    if (!this.dark) this.dark = this.add.image(this.egg.x, this.egg.y, 'dark_hole').setDepth(7.45).setScale(11).setAlpha(0);
    const lit = this.state === 'won' || this.landed < (l.darkFrom ?? 0) ? 1 : l.boss ? this.hits / l.boss.hits : 0;
    const want = l.dark * (1 - lit) * (this.villain?.near ? 1.12 : 1), k = 1 - Math.exp(-2.5 * dt);
    this.dark.setAlpha(this.dark.alpha + (Math.min(1, want) - this.dark.alpha) * k).setPosition(this.egg.x, this.egg.y - 20);
  }

  // A sand whirl round the nest you throw from: the gold spot drifts along the ring, also while you hold.
  setSwirl(h) {
    const old = this.swirl;
    if (old) this.tweens.add({ targets: old.pic, alpha: 0, duration: 250, onComplete: () => old.pic.destroy() });
    this.swirl = null;
    if (!h.swirl) return;
    const { baseX, baseY, scaleVal } = this.current;
    const pic = this.add.image(baseX, baseY + 96 * scaleVal, 'sand_whirl').setDepth(4.6);
    pic.setScale((230 * scaleVal) / pic.height);
    this.swirl = { mid: h.sweet, speed: h.swirl, phase: this.landed * 2.1, pic, size: pic.scale };
  }

  sweetAt(t) { const s = this.swirl; return s ? s.mid + Math.sin(t * s.speed + s.phase) * SWIRL : this.sweet; }

  // The hop to come. A boss level goes round its course until the thief is beaten, and only then leads home.
  hopAt(i) {
    const { nests, boss } = this.level;
    if (!boss) return nests[i];
    const last = nests.length - 1, home = nests[last];
    if (this.hits >= boss.hits) {
      const { baseX, baseY, scaleVal } = this.current;
      const to = { ...home, x: baseX + (baseX < GAME_W / 2 ? 190 : -190), y: baseY - home.gap };
      // beaten early: a feather still missing hangs over the home nest
      return { ...to, again: secondChance({ x: baseX, y: baseY, scale: scaleVal }, to) };
    }
    if (i < last) return nests[i];
    return nests[boss.loop + ((i - last) % (last - boss.loop))];
  }

  // ---- the egg thief of this world, and rising water ----

  // the level played, or what is going on in an endless run: both name a chase, a flood or a boss in the same words
  get rules() { return this.level ?? this.climb?.event ?? null; }

  makeVillain() {
    const l = this.rules;
    if (!l || (!l.chase && !l.boss && !l.flood)) return;
    this.villain?.destroy(); this.flood?.destroy(); // an endless run meets one after another
    this.villain = null; this.flood = null;
    const stolen = this.level ? isStolen(l) : l.boss && !villainOf(this.worldIdx).small; // (the last one steals only light)
    const loot = stolen ? lostTex(this, this.worldIdx, this.level ? secondHalf(l) : true) : null, ease = this.ease ? 0.75 : 1;
    if (l.flood) this.flood = new Flood(this, { ...l.flood, ease, key: this.world.id === 'volcano' ? 'lava' : 'flood' });
    if (l.chase || l.boss || l.flood.rider) {
      this.villain = new Villain(this, villainOf(this.worldIdx), { mode: l.boss ? 'boss' : l.chase ? 'climb' : 'ride', ...(l.chase || {}), ease, loot });
    }
  }

  updateVillain(dt, t) {
    const v = this.villain, f = this.flood, l = this.rules;
    if (!l || !(l.chase || l.boss || l.flood) || (!v && !f) || this.state === 'won' || this.state === 'over') return;
    const beaten = l.boss && this.hits >= l.boss.hits, start = l.chase?.from ?? l.flood?.from ?? 0;
    if (!beaten && f && !f.awake && this.landed >= l.flood.from) f.wake();
    if (!beaten && v && !v.awake && this.landed >= (l.boss ? 0 : start)) {
      v.wake();
      const say = () => { if (this.state !== 'won' && this.state !== 'over') this.banner(this.climb ? NAME_Y : 330, l.boss ? 'BEAT ' + v.who.name + '!' : v.who.after, '#ffb95e', 60); };
      this.time.delayedCall(l.boss && this.level ? 1900 : 0, say); // after the level's name has gone
      this.audio.danger();
    }
    const sitting = this.state === 'idle' || this.state === 'charging' || this.state === 'riding';
    const wet = f?.update(dt, t, sitting), taken = v?.update(dt, t, sitting); // the water first: he may be sitting on it
    if (wet) { this.flood.splash(this.egg.x); this.grabbed(this.world.id === 'volcano' ? 'TOO HOT!' : 'SPLASH!', l.flood.rider ? 'villain' : 'flood'); }
    else if (taken) this.grabbed();
    else if (sitting) {
      if (v?.near || f?.near) this.egg.setMood('scared');
      else if (this.egg.mood === 'scared') this.egg.setMood('idle');
    }
  }

  // His net closes on the egg, or the water reaches it: that costs a miss, or the level.
  grabbed(word = 'GRABBED!', cause = 'villain') {
    this.clean = false;
    this.climb?.fell();
    this.cancelCharge();
    this.popup(this.egg.x, this.egg.y - 104, word, '#ffb95e', 52);
    this.cause = cause;
    if ((this.registry.get('lives') || 0) > 0) {
      this.registry.set('lives', this.registry.get('lives') - 1);
      this.audio.fail();
      this.cameras.main.shake(200, 0.007);
      this.revive();
      return;
    }
    this.villain?.win();
    this.missRatio = null;
    this.gameOver();
  }

  // A golden acorn waits over a nest; a perfect landing there sends it flying at him.
  hangAcorn(n) {
    n.acorn = this.add.image(n.x, n.baseY - 74 * n.scaleVal, 'acorn_gold').setDepth(7.3);
    n.acorn.setScale(62 / n.acorn.height);
    this.tweens.add({ targets: n.acorn, y: '-=10', duration: 520, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  }

  throwAcorn(n, perfect) {
    const a = n.acorn, l = this.rules, v = this.villain;
    if (!a) return;
    n.acorn = null;
    this.tweens.killTweensOf(a);
    if (!perfect || !v.awake || this.hits >= l.boss.hits) {
      this.tweens.add({ targets: a, y: a.y + 260, angle: 200, alpha: 0, duration: 520, ease: 'Quad.easeIn', onComplete: () => a.destroy() });
      return;
    }
    this.hits++; // counted at once: the next nest depends on it
    const world = this.worldIdx, last = this.hits >= l.boss.hits, [x, y] = v.middle, stolen = this.level ? isStolen(l) : v.loot.length > 0;
    if (last && !this.level) l.won = true;
    this.tweens.add({
      targets: a, x, y, angle: 720, duration: 300, ease: 'Quad.easeIn',
      onComplete: () => {
        a.destroy();
        this.burst(x, y, true, 0xffd76a);
        this.popup(x, y - 60, !last ? 'BONK!' : stolen ? 'GOT THE EGG!' : 'LIGHTS ON!', '#ffd76a', 52);
        this.audio.lucky();
        this.cameras.main.shake(140, 0.005);
        this.flood?.shove(170);
        if (!last) { v.knock(1.4); return; }
        if (!this.level) this.climb.won(stolen ? v.dropLoot() : null, world);
        else if (stolen) { // won back: it comes flying over
          this.takeEgg(...v.dropLoot());
          this.passenger.hurry = 2;
        }
        v.fall();
        if (this.level) this.flood?.leave();
      },
    });
  }

  // The thief floats up past the nest with his cage (or bubble): empty the first time he is seen, later with an egg in it.
  passBy(nest, loot = null) {
    const who = villainOf(this.worldIdx), x = nest.x < GAME_W / 2 ? 560 : 160, y = this.camY + view.h + 40;
    const c = this.add.container(x, y).setDepth(32);
    const put = (dy, key, tall) => { const p = this.add.image(0, dy, key); c.add(p.setScale(tall / p.height)); };
    const dy = who.at[1] > 0 ? 190 : -176;
    put(0, who.id + '_win', 250);
    if (loot) put(dy + 8, loot, 62);
    if (!who.small) put(dy, who.holder, 120); // the last one steals only light
    this.tweens.add({ targets: c, y: y - view.h - 420, duration: 2300, ease: 'Sine.easeIn', onComplete: () => c.destroy() });
    this.tweens.add({ targets: c, angle: { from: -4, to: 4 }, duration: 380, yoyo: true, repeat: -1 });
    this.time.delayedCall(700, () => this.audio.danger());
  }

  // ---- the little egg and its family (see utils/Story.js) ----

  get bossAhead() { return LEVELS[lastOf(this.level.world)].boss; }

  startStory() {
    this.passenger = null; this.fallTween = null; this.rescue = null;
    this.family = new Family(this);
    this.egg.setMark(petals());
    if (!this.level) return;
    const { x, baseY } = this.current, l = this.level;
    if (carries(l)) this.takeEgg(x + 44, baseY - 8);
    this.moments = new Moments(this);
    this.moments.start();
    // the world's memory as it is before this level: the level page clears what the level adds (LevelsScene.memory)
    const seen = this.registry.get('memSeen') || {};
    if (!seen[l.world]) this.registry.set('memSeen', { ...seen, [l.world]: memoryPieces(l.world) });
    const first = !Save.levelDone(this.levelIndex) && !Save.failsAt(this.levelIndex);
    // the first time at the start of a world: the egg breaks the thief's cage open (the Meadow's is in the story scene after level 1)
    if (l.step === 0 && l.world > 0 && first && this.passenger) this.family.rescue(this.current, this.passenger);
    if (this.levelIndex === 0 && Save.isNew) { this.fallIn(); return; }
    // he is seen far off: looking for his lost egg in the first half (the Meadow shows him at once), or with the one he took
    const far = !this.villain && !l.wander && ((l.step < halfOf(l.world) && (l.step > 0 || l.world === 0)) || isStolen(l));
    if (this.rescue) { this.time.delayedCall(700, () => this.rescue?.open()); if (far) this.time.delayedCall(4300, () => this.prowl()); return; }
    if (far) this.time.delayedCall(2600, () => this.prowl());
    if (l.wander && first) this.time.delayedCall(600, () => this.moments.wonder(this.current));
    // the first time only: where the new little egg wants to go, or who has it
    if (!meets(l) || !first) return;
    const thought = this.passenger ? [[parentTex(this, this.worldIdx, secondHalf(l)), 96, -22, 8], ['heart', 34, 46, -26]]
      : [[lostTex(this, this.worldIdx, secondHalf(l)), 50, 0, 14], [villainOf(this.worldIdx).holder, 104, 0, 4]];
    this.time.delayedCall(500, () => this.family.think(x + 120, baseY - 190, thought));
    if (l.world === 0 && l.step === 1) this.time.delayedCall(2300, () => this.mission()); // (after the level's name)
  }

  // level 2, right after the story: what it is all about, in words (Pinch comes after them by himself: chase)
  mission() {
    if (this.state === 'won' || this.state === 'over') return;
    if (this.landed < 2) this.banner(330, 'TAKE THE EGG HOME!', '#ffe08a', 60);
  }

  // its shell shows how near its family is; in a friend's half of the world, the friend carries it
  takeEgg(x, y) {
    const args = [lostTex(this, this.worldIdx, secondHalf(this.level)), x, y, nearHome(this.level)];
    this.passenger = withFriend(this.level) ? new Friend(this, friendOf(this.worldIdx), ...args) : new Passenger(this, ...args);
  }

  // In the first half of a world the thief is still looking for the egg he lost: he crosses the sky far behind the
  // nests, and throws nothing. In the second half he has the other egg in his cage.
  prowl() {
    if (this.state === 'won' || this.state === 'over') return;
    const who = villainOf(this.worldIdx), from = this.levelIndex % 2 ? 1 : -1, far = GAME_W / 2 + view.ox + 150;
    const p = this.add.image(GAME_W / 2 + from * far, 280 + hudInset(), who.id + '_fly').setScrollFactor(1, 0).setDepth(3.6).setTint(0xd4dcee);
    p.setScale(150 / p.height).setFlipX(from > 0);
    const parts = [p];
    const stolen = isStolen(this.level);
    if ((this.level.step === 0 || stolen) && this.textures.exists(who.holder) && !who.small) { // his cage: empty, or with the egg he took
      if (stolen) { const e = this.add.image(p.x, p.y + 74, lostTex(this, this.worldIdx, true)).setScrollFactor(1, 0).setDepth(3.58).setTint(0xd4dcee); parts.push(e.setScale(40 / e.height)); }
      const c = this.add.image(p.x, p.y + 70, who.holder).setScrollFactor(1, 0).setDepth(3.59).setTint(0xd4dcee);
      parts.push(c.setScale(70 / c.height));
    }
    this.tweens.add({ targets: parts, x: GAME_W / 2 - from * far, duration: 4600, ease: 'Sine.easeInOut', onComplete: () => parts.forEach((o) => o.destroy()) });
    this.tweens.add({ targets: parts, y: '+=34', duration: 760, yoyo: true, repeat: 5, ease: 'Sine.easeInOut' });
  }

  // The very first thing in the game: the egg drops out of the sky into a nest far too big for it.
  // A press ends it at once, and is already the first throw.
  fallIn() {
    const { x, baseY } = this.current, rest = baseY - 16 * this.current.scaleVal;
    this.state = 'falling';
    this.egg.setPosition(x - 210, rest - 820);
    this.egg.setMood('fly');
    this.trail.start();
    this.fallTween = this.tweens.add({ targets: this.egg, x, y: rest, rotation: Math.PI * 4, duration: 950, ease: 'Quad.easeIn', onComplete: () => this.fallen() });
  }

  fallen() {
    if (this.state !== 'falling') return;
    this.fallTween?.stop(); this.fallTween = null;
    this.state = 'idle';
    this.trail.stop();
    this.egg.settle(this.current);
    this.egg.setMood('fly'); // wide-eyed
    this.current.bounce();
    this.audio.land();
    this.burst(this.current.x, this.current.baseY - 10, true, 0xffe9a8);
    // where is he? he looks about him (until the first press), and there is a light up there
    const calm = () => { if (this.state === 'idle') return; look.stop(); this.egg.rotation = 0; };
    const look = this.tweens.add({ targets: this.egg, rotation: { from: -0.22, to: 0.22 }, duration: 420, yoyo: true, repeat: 2, ease: 'Sine.easeInOut', onUpdate: () => calm(), onComplete: () => { if (this.state === 'idle') { this.egg.rotation = 0; this.egg.setMood('idle'); } } });
    this.moments.wonder(this.current);
    this.time.delayedCall(1700, () => { if (this.landed < 1) this.banner(330, this.hint().toUpperCase(), '#ffe08a', 60); });
  }

  // A gust comes and goes, and turns about each time. It only changes while the egg is still: a throw keeps
  // the wind it was let go in, so what you see at release is what you get.
  updateGust() {
    if (!this.gust || (this.state !== 'idle' && this.state !== 'charging')) return;
    const cycle = this.gustCalm + GUST_BLOWS, t = this.clock - this.gust.t0 + this.gustCalm - 0.5;
    const now = t % cycle < this.gustCalm ? 0 : this.gust.a * (Math.floor(t / cycle) % 2 ? -1 : 1);
    if (now === this.gustNow) return;
    this.gustNow = now;
    this.registry.set('gust', now !== 0); // before the wind: the pill reads both when the wind changes
    this.registry.set('wind', this.wind + now);
    if (now) {
      this.popup(GAME_W / 2, (this.current.baseY + this.targetNest.baseY) / 2, 'GUST!', '#dfeaff', 48);
      this.audio.whoosh();
    }
  }

  // The floating feather: it bobs a little, but it is caught where the level says it hangs. It hangs that
  // far above whichever nest it is thrown from.
  hangFeather({ x, rise, lo, hi, high, prize }) { // prize: over the harder of two nests, for landing in that one
    const y = this.current.baseY + rise;
    // it must not pass for one of the drifting leaves: it shines, and it says what it wants
    const rays = this.add.star(x, y, 10, 44, 84, 0xfff6c8, 0.75).setDepth(5.3);
    const glow = this.add.image(x, y, 'dot').setDepth(5.4).setScale(3.4).setTint(0xffd23f).setAlpha(0.9);
    const pic = this.add.image(x, y, 'feather_gold').setDepth(5.5);
    const tag = this.add.text(x, y - 100, prize ? 'LAND HERE!' : 'CATCH ME!', { fontFamily: FONT, fontSize: '32px', fontStyle: '800', color: '#ffe08a' })
      .setOrigin(0.5).setDepth(8).setStroke('#57703f', 7);
    pic.setScale(104 / Math.max(pic.width, pic.height));
    this.tweens.add({ targets: rays, angle: 360, duration: 9000, repeat: -1 });
    this.tweens.add({ targets: rays, scale: 1.15, duration: 520, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.tweens.add({ targets: tag, y: y - 108, duration: 420, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.tweens.add({ targets: pic, y: y - 6, angle: { from: -8, to: 8 }, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.tweens.add({ targets: glow, alpha: 0.6, scale: 4.2, duration: 700, yoyo: true, repeat: -1 });
    this.feather = { x, y, pic, parts: [rays, glow, pic, tag], lo, hi, high, prize };
  }

  catchFeather() {
    const f = this.feather;
    if (!f || f.prize || this.featherHeld || Math.hypot(this.egg.x - f.x, this.egg.y - EGG_MIDDLE - f.y) >= FEATHER_REACH) return;
    this.featherHeld = true;
    f.parts.forEach((o) => o.setVisible(false));
    this.burst(f.x, f.y, false, 0xffe9a8);
    this.audio.lucky();
  }

  // Caught, but the egg did not make it: the feather goes back to where it hung.
  returnFeather() {
    if (!this.featherHeld) return;
    this.featherHeld = false;
    this.feather?.parts.forEach((o) => o.setVisible(true));
  }

  dropFeather() {
    if (!this.feather) return;
    const { parts } = this.feather;
    this.tweens.killTweensOf(parts);
    this.tweens.add({ targets: parts, alpha: 0, duration: 300, onComplete: () => parts.forEach((o) => o.destroy()) });
    this.feather = null;
  }

  // what the screen around the game shows about this level
  report() {
    this.registry.set('lv', {
      index: this.levelIndex, landed: this.landed, total: this.level.nests.length,
      perfects: this.perfects, wanted: this.level.perfect, feather: this.featherGot, missed: this.featherMissed && !this.featherGot, gift: !this.level.feather,
      boss: this.level.boss?.hits ?? 0, hits: this.hits, won: this.state === 'won',
    });
  }

  // In red, with a sad little tune, and its place at the top of the screen turns red as well.
  missedFeather(text, then) {
    this.featherMissed = true;
    this.alert(310, text, 64);
    this.banner(372, then, '#ffffff', 34);
    this.audio.missed();
  }

  countLevel(n, perfect, golden) {
    if (perfect) this.perfects += golden ? 2 : 1;
    if (n.star) this.perfects++; // the harder nest is worth a perfect of its own
    if (this.featherHeld || (this.feather?.prize && n.star)) {
      this.featherGot = true; this.featherHeld = false;
      this.popup(n.x, n.baseY - 200, 'FEATHER!', '#ffd76a', 40);
      this.audio.golden();
    }
    if (this.feather && !this.featherGot && !n.home) {
      const again = this.level.steal === undefined && this.level.nests.some((h, i) => h.again && (this.level.boss || i >= this.landed));
      this.missedFeather('FEATHER MISSED!', again ? 'WATCH FOR IT: IT WILL COME BACK' : 'PLAY AGAIN TO WIN IT');
    }
    this.dropFeather();
    if (perfect && golden) this.popup(n.x, n.baseY - 90, 'PERFECT ×2', '#ffd76a', 34);
    if (n.star) this.popup(n.x, n.baseY - 120, '★ +1 PERFECT', '#ffd76a', 34);
    this.report();
    return !!n.home;
  }

  // Home: keep what was won at once, celebrate, then show the results.
  finishLevel(hatched, nest) {
    this.state = 'won';
    this.targetNest = nest;
    this.wind = 0; this.registry.set('wind', 0);
    const l = this.level, i = this.levelIndex, flock = isLast(l);
    const mask = 1 | (this.featherGot ? 2 : 0) | (this.perfects >= l.perfect ? 4 : 0) | (this.clean ? 8 : 0);
    this.registry.set('perch', null);
    const first = !Save.levelDone(i), reunion = isReunion(l);
    const story = due('won', i), last = due('end', i); // (asked before it counts as won)
    Save.levelWon(i, mask);
    this.report();
    this.storyKeep = last.flatMap(keysOf); // the very end's pictures wait through the celebration
    if (!this.scene.isActive('Lazy') && !this.scene.get('Lazy')?.load.isLoading()) this.scene.run('Lazy'); // and the next level's scenes are fetched meanwhile (one loading already looks again when done)
    if (flock) Save.reachWorld(l.world); // finishing a world wins its egg
    Save.flush();
    this.registry.set('result', { mask, landed: this.landed, total: l.nests.length, perfects: this.perfects, wanted: l.perfect, feather: (l.feather?.hop ?? 0) + 1, prize: !!l.feather?.prize, gift: !l.feather, clean: this.clean });
    this.skipFrom = Infinity;
    this.villain?.leave();
    this.flood?.leave();
    // the thief beaten for the first time: his scene, then the family's
    this.tellStory(story, () => this.celebrate(nest, hatched, first, reunion, last));
  }

  celebrate(nest, hatched, first, reunion, last) {
    const l = this.level, i = this.levelIndex;
    if (!reunion) this.banner(330, l.wander ? 'YOU MADE IT!' : 'SAFE AND SOUND!', '#ffe08a', 76);
    this.audio.milestone(5);
    this.cameras.main.flash(160, 255, 236, 170);
    [0, 220, 440].forEach((d, k) => this.time.delayedCall(d, () => this.burst(nest.x + (k - 1) * 90, nest.baseY - 60, true, 0xffe9a8)));
    if (hatched >= 0) this.hatch(hatched, nest);
    const ms = isEnding(l) ? this.family.ending(nest) : reunion ? this.family.reunion(nest, this.passenger) : l.wander ? 1500 : 1100;
    if (reunion) this.passenger = null;
    this.skipFrom = this.time.now + 1400; // a press after this goes straight to the results
    // the very end: the family portrait and THE END, then the results
    this.wrapUp = () => { this.wrapUp = null; this.storyKeep = null; this.tellStory(last, () => this.showResults()); };
    this.time.delayedCall(ms, () => this.wrapUp?.());
  }

  showResults() {
    if (this.state === 'won') this.registry.set('state', 'won');
  }

  // the end of a world: the birds you have hatched fly past
  flyFlock(nest) {
    const owned = Save.ownedBirds(), have = owned.length ? owned : [0], birds = Math.max(5, Math.min(12, owned.length));
    for (let k = 0; k < birds; k++) {
      const left = k % 2 === 0, x0 = left ? -view.ox - 80 : GAME_W + view.ox + 80;
      const bird = this.add.image(x0, nest.baseY - 80 - (k % 5) * 90, 'bird' + have[k % have.length]).setDepth(31).setFlipX(!left);
      bird.setDisplaySize(84, 84);
      this.tweens.add({
        targets: bird, x: left ? GAME_W + view.ox + 80 : -view.ox - 80, y: bird.y - 200,
        delay: k * 90, duration: 1400, ease: 'Sine.easeInOut', onComplete: () => bird.destroy(),
      });
    }
  }

  onDown(pointer) {
    this.audio.init();
    const flying = this.state === 'flying';
    // The pause button owns exactly its own rectangle; every other press charges.
    const btn = pauseSpot(!!this.level), px = pointer.x - view.ox; // px: in the play column's coordinates
    if (Math.abs(px - btn.x) <= btn.size / 2 && Math.abs(pointer.y - hudInset() - btn.y) <= btn.size / 2) return;
    if (this.state === 'riding') { this.popBubble(); return; }
    if (this.tooEarly(pointer)) return;
    if (flying) { this.flutter(); return; }
    if (this.state === 'won') { this.skipStory(); return; }
    if (this.choiceNests && this.state === 'idle') {
      const [a, b] = this.choiceNests;
      this.targetNest = Math.abs(px - a.x) < Math.abs(px - b.x) ? a : b;
    }
    this.pressY = pointer.y;
    this.beginCharge(false);
    if (this.state === 'charging' && this.choiceNests?.some((n) => n.fake)) this.twoNests++;
  }

  // Holding: slide toward the other nest to aim at it instead, or slide well down to let go without throwing.
  onSlide(pointer) {
    if (this.state !== 'charging' || !pointer.isDown || this.registry.get('state') !== 'playing') return;
    if (pointer.y - this.pressY > SLIDE_CANCEL) {
      this.cancelCharge();
      this.popup(this.egg.x, this.egg.y - 90, 'NO THROW', '#dfeaff', 38);
      return;
    }
    if (!this.choiceNests) return;
    const px = pointer.x - view.ox, other = this.choiceNests.find((n) => n !== this.targetNest);
    if (Math.abs(px - other.x) < Math.abs(px - this.targetNest.x) - 30) { // a little past half way: a shaky finger does not flip it
      this.targetNest = other;
      this.audio.pop();
    }
  }

  onKeySpace(e) {
    if (e && e.repeat) return;
    this.audio.init();
    if (this.tooEarly('key')) return;
    if (this.state === 'riding') this.popBubble(); else if (this.state === 'flying') this.flutter(); else if (this.state === 'won') this.skipStory(); else this.beginCharge(true);
  }

  // The next press often comes a moment before the egg has settled. Held on, it charges as soon as the egg can be thrown
  // (chargeEarly); let go before that, it was nothing.
  tooEarly(press) {
    if (this.state !== 'settling' && !(this.state === 'flying' && !this.noLand && this.aboutToLand())) return false;
    this.early = press;
    return true;
  }

  chargeEarly() {
    const press = this.early, key = press === 'key';
    this.early = null;
    if (this.choiceNests || (!key && !press.isDown)) return; // which of two nests: that press could not know yet
    if (!key) this.pressY = press.y;
    this.beginCharge(key);
  }

  skipStory() { if (this.registry.get('state') === 'playing' && this.time.now > this.skipFrom) this.wrapUp?.(); }

  pickChoice(dir) {
    if (this.registry.get('state') !== 'playing') return;
    if (!this.choiceNests || (this.state !== 'idle' && this.state !== 'charging')) return;
    const [a, b] = this.choiceNests;
    this.targetNest = dir < 0 ? (a.x < b.x ? a : b) : (a.x > b.x ? a : b);
  }

  // Called when the game pauses: a charge needs a finger/key held down, and that hold does not
  // survive a pause — so drop it rather than resume into a ring that sweeps by itself.
  cancelCharge() {
    this.early = null;
    if (this.state !== 'charging') return;
    this.state = 'idle';
    this.meter.clear();
  }

  beginCharge(byKey = false) {
    if (this.time.now < this.inputLockUntil) return;
    if (this.registry.get('state') !== 'playing') return;
    if (this.state === 'falling') this.fallen();
    if (this.state !== 'idle') return;
    this.state = 'charging';
    this.byKey = byKey;
    this.power = 0.15; this.powerDir = 1;
    this.audio.pop();
  }

  onUp(e) {
    this.early = null;
    this.audio.init(); // phones only let sound start once a finger lifts
    // Guards independently of update() stopping: a queued pointerup/keyup must not
    // be able to launch() if it's delivered while paused or right as resume catches up.
    if (this.registry.get('state') !== 'playing') return;
    if (this.state !== 'charging') return;
    if (e?.wasCanceled) { this.cancelCharge(); return; } // the phone took the touch away (a swipe from the edge, a call): nobody let go
    if (this.current.sticky) { // honey: the first pull only frees the egg; ice takes two
      this.cancelCharge();
      this.current.pullFree();
      const free = !this.current.sticky;
      this.popup(this.current.x, this.current.baseY - 110, free ? 'FREE!' : 'CRACK!', this.current.frost ? '#dff1ff' : '#ffe08a', 40);
      if (this.current.frost) { this.audio.crack(); this.burst(this.current.x, this.current.baseY, free, 0xdff1ff); }
      if (free) this.audio.lucky();
      return;
    }
    if (this.barelyHeld()) {
      this.cancelCharge();
      this.popup(this.egg.x, this.egg.y - 100, 'HOLD LONGER!', '#ffe9a8', 40);
      return;
    }
    this.launch();
  }

  // Only a tap (many try that first, and a trackpad makes them by itself). It would drop the egg, so it is no throw; nor
  // is it in the first levels, where the nests are wide enough to forgive it and nobody would learn to hold.
  barelyHeld() {
    if (this.power >= BARELY || this.powerDir < 0) return false;
    if (this.level?.easy) return true;
    const n = this.targetNest, c = this.current, to = { x: n.xAt(this.clock + this.computeT()), y: n.baseY, scale: n.scaleVal, ice: n.icy };
    return flight({ x: this.egg.x, y: c.baseY, scale: c.scaleVal }, to, this.wind, truePower(this.power, this.sweet)).off === null;
  }

  // A tap in the air: one small hop upward. It saves a throw that falls short and reaches what hangs high, but
  // a landing after it is never perfect.
  flutter() {
    if (!this.flutterOn || this.fluttered || this.sprung || this.dropping || this.noLand || this.registry.get('state') !== 'playing') return;
    if (this.aboutToLand()) return;
    this.fluttered = true;
    this.egg.vy -= FLUTTER;
    this.egg.flap();
    this.audio.flap();
    this.burst(this.egg.x, this.egg.y + 20, false, 0xffffff);
  }

  aboutToLand() {
    const n = this.targetNest;
    let { x, y, vx, vy } = this.egg;
    for (let t = 0; t < TOO_LATE; t += 0.008) {
      vx += this.flightWind * 0.008; vy += GRAVITY * 0.008; x += vx * 0.008; y += vy * 0.008;
      if (vy > 0 && landing(x, y, n.xAt(this.clock + t), n.baseY, n.scaleVal) !== null) return true;
    }
    return false;
  }

  // Up in a bubble, swaying over the next nest. A tap (or waiting too long) lets the egg drop.
  startRide() {
    this.early = null;
    this.state = 'riding';
    this.rides++;
    this.sprung = false; this.fluttered = false; this.dropping = false; this.cause = null;
    this.noLand = null; this.crossed = false; this.missRatio = null;
    this.current.bubble.board(this.egg, this.targetNest);
    this.egg.setMood('happy');
    this.audio.bubble();
  }

  popBubble() {
    const b = this.current.bubble;
    if (this.state !== 'riding' || !b.ready || this.registry.get('state') !== 'playing') return;
    b.pop();
    this.burst(this.egg.x, this.egg.y - 10, false, 0xd8f6ff);
    this.meter.clear();
    this.stopHop();
    this.flightWind = 0; this.dropping = true;
    this.throws++;
    this.egg.launch(0, 0);
    this.state = 'flying';
    this.audio.pop();
  }

  springSoon(ms) {
    this.state = 'settling';
    this.time.delayedCall(ms, () => this.springUp());
  }

  // A mushroom throws the egg on by itself, straight into the next nest.
  springUp() {
    if (this.state !== 'settling') return;
    this.early = null;
    this.stopHop();
    if (this.current.portal) { this.throughPortal(); return; }
    const T = this.computeT(), v = this.aimVelocity(T), m = this.current;
    this.sprung = true; this.fluttered = false; this.dropping = false;
    this.noLand = null; this.crossed = false; this.missRatio = null;
    this.flightWind = this.wind;
    this.egg.launch(v.x, v.y);
    this.state = 'flying';
    m.squash(true);
    this.time.delayedCall(160, () => { if (m.front.active) m.squash(false); });
    this.trail.start();
    this.audio.boing();
    if (m.vent) this.burst(m.x, m.baseY - 20, true, 0xffffff); // a puff of steam
  }

  // Into the wreath, and out of another one above the next nest.
  throughPortal() {
    const { egg, targetNest: to } = this, size = egg.base;
    this.audio.portal();
    this.passenger?.hop();
    this.tweens.add({
      targets: egg, scale: size * 0.1, rotation: Math.PI * 3, duration: 260, ease: 'Quad.easeIn',
      onComplete: () => {
        if (this.state !== 'settling') return;
        const x = to.baseX, y = to.baseY - PORTAL_DROP, out = this.add.image(x, y, 'portal').setDepth(4.9).setScale(0);
        this.tweens.add({ targets: out, scale: 0.8, angle: 160, duration: 260, ease: 'Back.easeOut' });
        this.tweens.add({ targets: out, scale: 0, angle: 360, delay: 900, duration: 260, ease: 'Quad.easeIn', onComplete: () => out.destroy() });
        this.burst(x, y, true, 0x9ff5e0);
        this.sprung = true; this.fluttered = false; this.dropping = true; // straight down, nothing to flutter for
        this.noLand = null; this.crossed = false; this.missRatio = null;
        this.flightWind = 0;
        egg.launch(0, 0);
        egg.setPosition(x, y).setScale(size);
        egg.rotation = 0;
        this.state = 'flying';
        this.trail.start();
      },
    });
  }

  computeT() {
    return flightTime(this.targetNest.x - this.egg.x, this.targetNest.baseY - this.egg.y);
  }

  aimVelocity(T) {
    return aim(this.egg.x, this.egg.y, this.targetNest.xAt(this.clock + T), this.targetNest.baseY, this.wind, T);
  }

  // a lucky hop still in the air must not go on moving the egg once it is thrown
  stopHop() {
    if (!this.hopTween) return;
    this.hopTween.stop(); this.hopTween = null;
    if (this.state !== 'riding') this.egg.y = this.current.baseY - 16 * this.current.scaleVal;
  }

  launch() {
    this.stopHop();
    const T = this.computeT();
    const v = this.aimVelocity(T);
    let power = truePower(this.power, this.sweet);
    if (this.assist && this.throws < ASSIST_THROWS) power = POWER_CENTER + (power - POWER_CENTER) * 0.2;
    this.offBy = power - POWER_CENTER; // let go too soon (below 0) or too late: said after a miss, while learning
    const k = kOf(power);
    this.crumbleT = null; this.noLand = null;
    this.flightWind = this.wind + this.gustNow; // the aim allows for the steady wind, not for a gust
    this.current.back.rotation = 0; this.current.front.rotation = 0;
    if (this.streak >= 3 || this.climb?.perks.trail) this.trail.start();
    this.egg.launch(v.x * k, v.y * k);
    this.throws++;
    this.featherHeld = false;
    this.fluttered = false; this.sprung = false; this.dropping = false; this.cause = null;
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
    if (this.glowEgg && this.glowNest) this.glowEgg.x = this.glowNest.x;
    if (this.early && this.state === 'idle') this.chargeEarly();
    if (this.state === 'idle') this.tryDive();
    if (this.threat) this.threat.update(t);
    this.updateCrumble(dt, t);
    this.updateGust();
    this.updateVillain(dt, t);
    this.updateStorm(t);
    this.updateDark(dt);
    if (this.swirl) {
      const { pic, size } = this.swirl;
      pic.setScale(size * (1 + Math.sin(t * 9) * 0.08), size).setX(this.current.x + Math.sin(t * 5) * 5);
      if (this.state === 'idle' || this.state === 'charging') this.sweet = this.sweetAt(t);
    }

    if (this.state === 'idle' || this.state === 'charging') {
      this.egg.x = this.current.x;
      this.egg.y = this.current.baseY - 16 * this.current.scaleVal;
    } else if (this.state === 'settling') {
      this.egg.x = this.current.x; // keep riding a moving nest while settle tweens play
    }
    if (this.state === 'riding') {
      const b = this.current.bubble;
      b.ride(dt, t, this.egg);
      this.meter.clear();
      b.guide(this.meter, this.egg, t, this.perfectPart);
      if (b.over) this.popBubble();
    }
    if (this.state === 'charging') {
      this.power += this.powerDir * dt / this.sweepSec;
      if (this.power >= 1) { this.power = 1; this.powerDir = -1; }
      if (this.power <= 0.05) { this.power = 0.05; this.powerDir = 1; }
      if (this.waits()) this.power = Math.min(this.power, this.sweet);
      this.drawMeter();
    }
    if (this.state === 'flying') {
      // Fixed 8ms substeps: stable arcs and no tunneling through the rim at low FPS.
      let rem = dt;
      while (rem > 0 && this.state === 'flying') {
        const h = Math.min(0.008, rem);
        rem -= h;
        this.egg.step(h, this.flightWind, GRAVITY);
        if (this.threat && !this.noLand && this.threat.hits(this.egg.x, this.egg.y)) this.bonk();
        if (!this.noLand) this.catchFeather();
        this.checkLanding();
        if (this.state === 'flying' && !this.crossed && this.egg.vy > 0 && this.egg.y > this.targetNest.baseY) {
          this.crossed = true; // first time on the way down below the target's rim: how far off was it?
          this.missRatio = Math.abs(this.egg.x - this.targetNest.x) / this.targetNest.halfWidth;
        }
      }
      if (this.state === 'flying') {
        this.egg.setMood(this.egg.vy > 0 && this.egg.y > this.targetNest.baseY + 50 ? 'scared' : 'fly');
        if (this.flood?.swallows(this.egg)) { this.flood.splash(this.egg.x); this.gameOver(); }
        else if (this.egg.y > this.camY + view.h + 120) this.gameOver();
      }
    }
    if (this.state !== 'charging') this.markPic.setVisible(false);
    this.egg.tick(dt);
    this.passenger?.follow(dt, t, this.egg, this.current, this.state === 'flying' || this.state === 'riding');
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
    if (this.dressed !== this.world && Nest.dressed(this, this.world)) { // its nests were still on their way
      this.dressed = this.world;
      this.nests.forEach((n) => n.setWorld(this.world));
    }
  }

  desiredScroll() {
    let focus = (this.current.baseY + this.targetNest.baseY) / 2;
    if (this.state === 'charging') focus -= 46 * this.power; // anticipation
    if (this.state === 'riding') focus = Math.min(focus, this.egg.y + 130);
    if (this.state === 'flying') focus = Math.min(focus, this.egg.y + 200);
    return focus - (view.h - GAME_H * 0.48); // a taller screen shows more sky above
  }

  // the first throws ever: the ring stops on the gold until the player lets go
  waits() { return this.guided && this.throws < ASSIST_THROWS; }

  drawMeter() {
    const g = this.meter; g.clear();
    const x = this.egg.x, y = this.egg.y, p = this.power, z = this.ringSize, R = 60 * z;
    if (this.choiceNests) {
      const n = this.targetNest;
      g.lineStyle(5, 0xffe9a8, 0.85);
      g.strokeCircle(n.x, n.baseY - 4, 66 * n.scaleVal);
    }
    const turn = (v) => -Math.PI / 2 + v * Math.PI * 2;
    const arc = (radius, from, to, width, colour, alpha) => {
      g.lineStyle(width * z, colour, alpha);
      g.beginPath(); g.arc(x, y, radius * z, from, to); g.strokePath();
    };
    arc(60, turn(0), turn(1), 10, 0xffffff, 0.22);
    const gold = this.sweet;
    arc(60, turn(gold - this.sweetHalf), turn(gold + this.sweetHalf), 10, 0xffdf8a, 0.5); // it is never a guess
    const sweet = Math.abs(p - gold) < this.sweetHalf;
    arc(60, turn(0), turn(p), 10, sweet ? 0xffdf8a : 0xffffff, 0.9);
    // Outside the ring: where to let go for the floating feather, and the gold zone, which the sweeping ring
    // would otherwise paint over.
    const mark = (from, to, colour) => {
      arc(75, turn(from) - 0.02, turn(to) + 0.02, 14, 0x3a2408, 0.55);
      arc(75, turn(from), turn(to), sweet && colour === 0xffdf8a ? 13 : 8, colour, 1);
    };
    mark(gold - this.sweetHalf, gold + this.sweetHalf, 0xffdf8a);
    // the tip of the sweep, easy to follow with the eye
    g.fillStyle(0x3a2408, 0.55).fillCircle(x + Math.cos(turn(p)) * R, y + Math.sin(turn(p)) * R, 11 * z);
    g.fillStyle(sweet ? 0xffdf8a : 0xffffff, 1).fillCircle(x + Math.cos(turn(p)) * R, y + Math.sin(turn(p)) * R, 8 * z);
    const shift = gold - POWER_CENTER;
    const f = this.feather;
    if (f && !this.featherHeld && !f.high && !f.prize) {
      mark(f.lo + shift, f.hi + shift, 0xff8a1f);
      const a = -Math.PI / 2 + ((f.lo + f.hi) / 2 + shift) * Math.PI * 2;
      this.markPic.setPosition(x + Math.cos(a) * 110 * z, y + Math.sin(a) * 110 * z).setVisible(true);
    }
    // A short preview: only the launch direction, the rest stays uncertain. The first levels show the whole jump.
    const T = this.computeT(), v = this.aimVelocity(T), k = kOf(truePower(p, gold));
    let px = x, py = y, vx = v.x * k, vy = v.y * k;
    const st = 0.055, whole = !!(this.level?.path || this.climb?.gifts.path), end = this.targetNest.baseY - 10;
    for (let i = 0; i < (whole ? 40 : 6); i++) {
      vx += (this.wind + this.gustNow) * st; vy += GRAVITY * st;
      px += vx * st; py += vy * st;
      if (whole && vy > 0 && py > end) break; // where it comes down
      if (whole) g.fillStyle(0x3a2408, 0.4).fillCircle(px, py, 9);
      g.fillStyle(whole && sweet ? 0xffdf8a : 0xffffff, whole ? 1 : Math.max(0, 0.55 - i * 0.1));
      g.fillCircle(px, py, whole ? 6 : Math.max(2, 6.5 - i * 0.7));
    }
  }

  checkLanding() {
    if (this.egg.vy <= 0 || this.noLand === 'all') return;
    // a bonked egg can only drop back into the nest it came from
    const cands = this.current.bubble ? [this.targetNest] // it has popped: nothing to fall back into
      : this.noLand === 'target' ? [this.current]
      : this.choiceNests ? [...this.choiceNests, this.current] : [this.targetNest, this.current];
    for (const n of cands) {
      if (n !== this.current && !n.solid(this.clock)) continue; // a moon nest that is away catches nothing
      const off = landing(this.egg.x, this.egg.y, n.x, n.baseY, n.scaleVal);
      if (off === null) continue;
      if (n === this.current) this.onLandBack();
      else if (n.fake) this.tricked(n);
      else if (n.icy && off > n.halfWidth * this.grip) {
        // on ice only the middle holds: still on its way in, it flies on; past the middle, it slips off
        if (this.egg.vx * (this.egg.x - n.x) < 0) continue;
        this.slip(n, off);
      } else this.onLand(n, off);
      return;
    }
  }

  // The wrong one of two nests: it falls apart, and is not there for the next try.
  tricked(n) {
    this.noLand = 'all';
    this.crossed = true; this.missRatio = null;
    this.egg.vx *= 0.15; this.egg.vy = 40;
    this.egg.setMood('scared');
    this.popup(n.x, n.baseY - 70, 'FAKE NEST!', '#ffb95e', 48);
    this.burst(n.x, n.baseY, false, 0xa9713f);
    this.audio.lucky();
    this.targetNest = this.choiceNests.find((c) => c !== n);
    this.choiceNests = null;
    this.nests = this.nests.filter((c) => c !== n);
    n.fadeOut();
  }

  slip(n, off) {
    this.noLand = 'all';
    this.crossed = true; this.missRatio = off / n.halfWidth;
    this.egg.vx = (this.egg.x < n.x ? -1 : 1) * 200;
    this.egg.vy = 60;
    this.egg.setMood('scared');
    this.popup(this.egg.x, this.egg.y - 60, 'SLIPPED!', '#bfeaff', 44);
    n.bounce();
    this.burst(this.egg.x, this.egg.y, false, 0xdff1ff);
    this.audio.lucky();
  }

  onLandBack() {
    this.returnFeather();
    this.state = 'settling';
    this.egg.settle(this.current);
    this.trail.stop();
    if (this.current.crumbly) this.crumbleT = CRUMBLE_SEC;
    this.shelter(this.current);
    this.egg.setMood('idle');
    this.streak = 0;
    this.registry.set('combo', 1);
    this.current.bounce();
    this.audio.land();
    this.burst(this.current.x, this.current.baseY - 10, false, 0xffffff);
    if (this.current.spring) { this.springSoon(220); return; }
    this.time.delayedCall(220, () => { if (this.state === 'settling') this.state = 'idle'; });
  }

  onLand(n, off) {
    const sprung = this.sprung; // a mushroom did the throwing: the streak neither grows nor breaks
    const perfect = !sprung && !this.fluttered && off < n.halfWidth * this.perfectPart;
    const lucky = !sprung && !perfect && off > n.halfWidth * 0.82; // clipped the rim
    this.sprung = false;
    const golden = this.egg.golden;
    this.state = 'settling';
    n.wake();
    this.gust = null; this.gustNow = 0;
    this.egg.settle(n);
    this.egg.setMood('happy');
    this.time.delayedCall(750, () => { if (this.state === 'idle' || this.state === 'settling') this.egg.setMood('idle'); });

    if (perfect) this.streak++; else if (!sprung) this.streak = 0;
    this.heat();
    if (perfect && Save.combo(this.streak) && this.streak >= RECORD_FROM && !this.recordSaid && !(this.climb && (this.landed + 1) % STAGE_NESTS === 0)) { // (not over the name of a new world)
      this.recordSaid = true;
      this.banner(250, 'YOUR LONGEST PERFECT STREAK!', '#ffd76a', 38);
    }
    if (perfect) this.villain?.shove();
    const comboMult = Math.min(5, 1 + this.streak);
    this.trail.stop();
    const dodged = !!this.threat && this.threat.def === this.world.threat;
    if (this.threat) { this.threat.leave(); this.threat = null; }
    this.landed++;
    const hatched = Save.addNest();
    this.registry.set('landed', this.landed);
    this.goalSlot = 0; // several goals can finish on one landing; each gets its own lines
    this.goal('nests', 1, n);
    if (perfect) { this.goal('perfect', 1, n); this.goal('combo', comboMult, n); }
    if (dodged) this.goal('owl', 1, n);
    let newStage = false, home = false;
    if (this.level) { home = this.countLevel(n, perfect, golden); this.glowAfter(n, perfect, sprung); this.reachPerch(n); this.moments?.land(n); }
    else newStage = this.countRun(n, perfect, lucky, golden, comboMult);
    if (this.climb) { this.climb.land(n, perfect, comboMult); this.glowAfter(n, perfect, sprung); }
    this.registry.set('combo', perfect || sprung ? comboMult : 1);
    this.throwAcorn(n, perfect);
    if (this.level) this.report();

    const fx = n.landFx();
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
      this.hopTween = this.tweens.add({ targets: this.egg, y: '-=30', duration: 130, yoyo: true, ease: 'Quad.easeOut' });
      this.cameras.main.shake(90, 0.002);
    }
    if (fx.slippery) {
      this.tweens.add({ targets: this.egg, rotation: { from: -0.16, to: 0.16 }, duration: 110, yoyo: true, repeat: 2, onComplete: () => { this.egg.rotation = 0; } });
    }
    n.bounce();
    this.passenger?.hop();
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
    this.cleanupNests();
    if (home) { this.finishLevel(hatched, n); return; }
    this.diff.set(this.climb ? this.climb.height : this.landed);
    this.climb?.step(n, newStage);
    if (newStage) this.enterWorld(); // before the next nest is made, so it belongs to the new world
    if (n.crumbly) this.crumbleT = CRUMBLE_SEC;
    this.shelter(n);
    this.targetNest = this.spawnNext();
    if (this.level?.chain && perfect && this.targetNest.moon) this.lightNext();
    if (this.glowPending) this.glowTarget();
    if (this.level?.glowTrail) this.leaveLight(n);
    this.sign();
    this.egg.setGolden(this.nextGolden);
    if (newStage) this.stageBanner(this.landed / STAGE_NESTS + 1);
    if (hatched >= 0) this.hatch(hatched, n);
    this.moveBuddy();
    if (n.spring) { this.springSoon(150); return; }
    if (n.bubble) { this.startRide(); return; }
    if (n.sticky) this.popup(n.x, n.baseY - 60, n.frost ? 'FROZEN!' : 'STICKY!', n.frost ? '#dff1ff' : '#ffe08a', 34);
    this.time.delayedCall(220, () => { if (this.state === 'settling') this.state = 'idle'; });
  }

  // the longer the run of perfects, the hotter the trail behind the egg
  heat() { this.trail.setParticleTint((HOT.find(([from]) => this.streak >= from) || [0, this.climb?.perks.trail ? 0xffd23f : this.world.trail])[1]); }

  // a perfect landing lights the lantern of the next nest: that one stays
  lightNext() {
    const n = this.targetNest;
    n.wake();
    n.glow?.setVisible(true).setTint(0xffe08a);
    this.popup(n.x, n.baseY - 120, 'LIT!', '#ffe9a8', 40);
    this.burst(n.x, n.baseY - 20, true, 0xffe08a);
    this.audio.golden();
  }

  // a nest landed in keeps a light of its own in the dark
  leaveLight(n) {
    const o = this.add.image(n.baseX, n.baseY, 'dot').setDepth(7.46).setTint(0xffdf9a).setAlpha(0).setBlendMode(Phaser.BlendModes.ADD).setScale(10, 7);
    this.tweens.add({ targets: o, alpha: 0.34, duration: 500 });
  }

  // Endless and daily: points, records and the stage counter. Returns true when a new stage begins.
  countRun(n, perfect, lucky, golden, comboMult) {
    Save.worldLanding(this.worldIdx, ((this.landed - 1) % STAGE_NESTS) + 1);
    const newStage = this.landed % STAGE_NESTS === 0;
    const pts = n.bonus * (golden ? 3 : 1) * (perfect ? comboMult : 1) + (lucky ? 2 : 0) + (newStage ? STAGE_BONUS : 0);
    const got = pts * (this.climb?.gifts.double ? 2 : 1);
    this.addScore(got, n);
    this.goal('stage', Math.floor(this.landed / STAGE_NESTS) + 1, n);
    this.popup(n.x, n.baseY - 90, '+' + got, golden ? '#ffd76a' : '#ffffff');
    return newStage;
  }

  // points, for a nest or for something won on the way
  addScore(pts, n) {
    this.score += pts;
    this.goal('score', this.score, n);
    this.climb?.tally('score', this.score, n);
    this.registry.set('score', this.score);
    // Every run feeds the all-time best (and so the egg colours); a daily run also tracks today's best.
    const wasLoaded = Save.loaded;
    const newAll = Save.submit(this.score);
    const newDay = this.daily && Save.submitDaily(this.score, this.today);
    if (this.daily ? newDay : newAll) {
      this.registry.set('best', this.daily ? Save.dailyBestOn(this.today) : Save.best);
      // Don't announce a "new best" against a record that hasn't loaded yet (slow cloud load).
      if (wasLoaded) this.registry.set('newBest', true);
    }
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
    if (this.climb) this.climb.arrive(); else this.banner(330, this.world.name, '#ffe08a', 76);
    const news = STAGE_NEWS[stage] || (stage >= 3 ? this.world.threat.hint : '');
    if (news && !this.climb) this.banner(410, news, '#ffffff', 34);
    this.audio.milestone(5);
    this.cameras.main.flash(160, 255, 236, 170);
  }

  // A new banner takes the place of one still standing at that height.
  banner(y, text, color, size, edge = '#57703f', stay = 1500) {
    if (this.logo?.active) { // the game's name makes room
      this.tweens.killTweensOf(this.logo);
      this.tweens.add({ targets: this.logo, alpha: 0, duration: 160, onComplete: (tw, [o]) => o.destroy() });
      this.logo = null;
    }
    this.banners = this.banners.filter((b) => b.active && (b.slot !== y || b.destroy()));
    const t = this.add.text(GAME_W / 2, y + hudInset(), text, { fontFamily: FONT, fontSize: size + 'px', fontStyle: '800', color })
      .setOrigin(0.5).setScrollFactor(1, 0).setDepth(40).setStroke(edge, 8);
    const fit = Math.min(1, (GAME_W - 40) / t.width);
    t.setScale(0.4 * fit).slot = y;
    this.banners.push(t);
    this.tweens.add({ targets: t, scale: fit, duration: 240, ease: 'Back.easeOut' });
    this.tweens.add({ targets: t, alpha: 0, y: '-=40', delay: stay, duration: 450, onComplete: () => t.destroy() });
    return t;
  }

  // Bad news: a banner in red on white that jolts from side to side and stays a little longer.
  alert(y, text, size) {
    const t = this.banner(y, text, ALERT, size, '#ffffff', 2100);
    if (!CALM) this.tweens.add({ targets: t, x: { from: GAME_W / 2 - 9, to: GAME_W / 2 + 9 }, delay: 200, duration: 55, yoyo: true, repeat: 4, onComplete: () => t.active && t.setX(GAME_W / 2) });
  }

  // The companion chosen on the birds screen perches by whichever nest you sit in.
  makeBuddy() {
    const i = withFriend(this.level) ? -1 : Save.companion; // a friend on the way takes its place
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
    if (!this.buddy || this.buddyHop > 0 || this.current.bubble) return; // nothing to perch on beside a bubble
    const [x, y] = this.buddySpot();
    this.buddy.setPosition(x, y + Math.sin(t * 3) * 3).setFlipX(this.buddySide > 0);
  }

  // hops over to the nest just landed in, following it if it moves
  moveBuddy() {
    const bird = this.buddy;
    if (!bird || this.current.bubble) return;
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
    this.banner(this.climb ? 984 : 930, 'NEW BIRD: ' + BIRDS[i].name + '!', '#c8f0a8', 46);
    this.audio.golden();
  }

  // A creature knocked the egg out of the air: it can no longer reach the next nest.
  bonk() {
    this.noLand = 'target';
    this.crossed = true; this.missRatio = null; // a bonk is not a near miss
    this.egg.vx *= -0.35;
    this.egg.vy = Math.max(120, this.egg.vy * 0.2);
    this.egg.setMood('scared');
    this.popup(this.egg.x, this.egg.y - 40, this.threat.def.word ?? 'BONK!', '#ffb95e', 44);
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
    t.x = Phaser.Math.Clamp(x, t.width / 2 + 10, GAME_W - t.width / 2 - 10); // never cut off at the side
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
    this.clean = false;
    this.climb?.fell();
    if (this.level) this.missAt[this.landed] = (this.missAt[this.landed] || 0) + 1;
    // Free extra life: first miss puts you back on your last nest automatically.
    // while learning: what went wrong with the throw (a bump, a slip or a gust is something else,
    // and so is a drop from a bubble or a mushroom's fling)
    const plainMiss = (this.level?.easy || this.coach) && !this.noLand && !this.cause && !this.gust && !this.dropping && !this.sprung;
    if (plainMiss && Math.abs(this.offBy) > 0.06) {
      this.banner(300, this.offBy < 0 ? 'TOO SOON! HOLD A LITTLE LONGER' : 'TOO LATE! LET GO A LITTLE SOONER', '#ffe9a8', 38);
    }
    const lives = this.registry.get('lives') || 0;
    // the first time through the first level a fall costs nothing, and a jump that keeps going wrong gets a wider nest
    const free = this.guided;
    if (free && [2, 3, 4].includes(this.missAt[this.landed]) && this.targetNest && !this.targetNest.spring) this.targetNest.grow(1.18);
    if (lives > 0 || free) {
      if (!free) this.registry.set('lives', lives - 1);
      this.audio.fail();
      this.cameras.main.shake(150, 0.004);
      this.popup(this.current.x, this.current.baseY - 120, 'SAVED!', '#c8f0a8', 40);
      this.revive();
      return;
    }
    if (this.robinCatch()) return;
    this.state = 'over';
    // "So close": the egg was within about 2.5 nest half-widths (roughly 30 ms of timing) of the target when it fell past it.
    this.registry.set('near', this.missRatio !== null && this.missRatio < 2.5);
    if (this.daily && this.score > 0) Save.finishDaily(this.today);
    const caught = this.passenger?.bird && this.passenger.egg ? this.passenger : null;
    if (caught) this.family.caught(caught);
    if (this.level) {
      Save.levelFailed(this.levelIndex);
      this.registry.set('result', { caught: caught?.name,
        mask: 0, landed: this.landed, total: this.level.nests.length, perfects: this.perfects, wanted: this.level.perfect, cause: this.cause, boss: this.level.boss?.hits ?? 0, hits: this.hits });
    }
    this.registry.set('state', 'over');
    Save.flush(true); // save, then report that same saved best (sendScore must equal the saved best)
    this.audio.fail();
    this.cameras.main.shake(200, 0.006);
  }

  // Leaving an endless or daily run from the pause menu: the score is already counted at each landing,
  // so this only closes today's run (as a fall would) and saves.
  quitRun() {
    if (this.level || this.state === 'over') return;
    if (this.daily && this.score > 0) Save.finishDaily(this.today);
    Save.flush(true);
  }

  // Rewarded-ad second chance: back on the last safe nest, score kept, combo reset.
  revive() {
    if (this.passenger?.held) this.family.uncage(this.passenger); // a second chance frees the friend again
    this.state = 'idle';
    this.registry.set('state', 'playing');
    this.egg.vx = 0; this.egg.vy = 0;
    this.egg.rotation = 0; this.egg.setScale(this.egg.base).setAlpha(1);
    this.noLand = null; this.crumbleT = null;
    this.returnFeather();
    this.villain?.knock();
    this.flood?.knock();
    this.sprung = false; this.dropping = false; this.cause = null;
    this.trail.stop();
    this.current.restore();
    this.shelter(this.current); // the lightning has gone on counting meanwhile
    this.early = null;
    this.egg.setMood('idle');
    this.streak = 0;
    this.registry.set('combo', 1);
    this.inputLockUntil = this.time.now + 450;
    this.burst(this.current.x, this.current.baseY - 10, true, 0xffe9a8);
    this.audio.golden();
    if (this.current.spring) this.springSoon(500); // you never throw from a mushroom yourself
    if (this.current.bubble) { // a new bubble where the old one was
      this.egg.settle(this.current);
      this.startRide();
    }
  }

  // ---- the glow: three perfects in a row, and the egg lights up (FLEDGE-CAMPAIGN-PLAN.md) ----
  // The nest it throws to next is wider, with a lost egg asleep in it that wakes when ours lands there. Landing
  // there is a help, so it does not count toward the next glow; a perfect still counts as one.
  glowAfter(n, perfect, sprung) {
    if (this.level?.wander) return; // no eggs to wake yet
    if (this.glowNest) {
      const woke = n === this.glowNest;
      this.glowNest = null; this.egg.setGlowing(false);
      if (woke) { this.wakeEgg(n); return; }
      this.glowEgg?.destroy(); this.glowEgg = null; // the other one of two nests
    }
    if (perfect) this.glowRun++; else if (!sprung) this.glowRun = 0;
    if (this.glowRun < 3 || n.home) return;
    this.glowRun = 0; this.glowPending = true;
    this.egg.setGlowing(true);
    this.popup(n.x, n.baseY - 190, 'GLOWING!', '#fff3a8', 46);
    this.audio.golden();
  }

  glowTarget() {
    this.glowPending = false;
    const n = this.targetNest;
    if (!n || n.home || n.spring || n.bubble || n.portal) { this.egg.setGlowing(false); return; }
    (this.choiceNests || [n]).forEach((c) => c.grow(1.3)); // both of two, so the glow gives no trick away
    this.glowNest = n;
    const tall = 46 * n.scaleVal, l = this.level, sleep = WORLDS[this.worldIdx].id + '_sleep';
    const key = this.textures.exists('lost_' + sleep) ? 'lost_' + sleep : lostTex(this, this.worldIdx, secondHalf(l));
    const e = this.glowEgg = this.add.image(n.x + 34 * n.scaleVal, n.baseY - 8, key).setDepth(6.5).setAlpha(0);
    e.setScale(tall / e.height);
    if (key === lostTex(this, this.worldIdx, secondHalf(l))) e.setTint(0xb8b8c8); // no sleeping picture yet: dimmed
    this.tweens.add({ targets: e, alpha: 1, duration: 300 });
    this.tweens.add({ targets: e, scaleY: e.scaleY * 0.94, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' }); // breathing
  }

  // ours lands beside it: it opens its eyes
  wakeEgg(n) {
    const e = this.glowEgg;
    this.glowEgg = null;
    if (!e) return;
    this.tweens.killTweensOf(e);
    e.clearTint().setTexture(lostTex(this, this.worldIdx, secondHalf(this.level)));
    e.setScale((46 * n.scaleVal) / e.height);
    this.burst(e.x, e.y - 10, true, 0xfff3a8);
    this.popup(e.x, e.y - 90, 'AWAKE!', '#fff3a8', 36);
    this.climb?.woke(n);
    this.audio.golden();
    this.tweens.add({ targets: e, y: e.y - 26, duration: 220, yoyo: true, repeat: 1, ease: 'Quad.easeOut' });
    this.tweens.add({ targets: e, alpha: 0, y: e.y - 160, delay: 1300, duration: 900, ease: 'Sine.easeIn', onComplete: () => e.destroy() });
  }

  // the retry perch: landing on it keeps this place for the next try
  reachPerch(n) {
    if (this.landed !== this.perchHop + 1 || this.perch) return;
    this.registry.set('perch', { index: this.levelIndex, landed: this.landed, x: n.baseX, y: n.baseY, scale: n.scaleVal, perfects: this.perfects, feather: this.featherGot });
    this.time.delayedCall(500, () => { if (this.state !== 'over' && this.state !== 'won') this.popup(n.x, n.baseY - 170, 'HALFWAY! A NEW TRY STARTS HERE', '#c8f0a8', 30); });
    const flag = this.add.image(n.x - 70 * n.scaleVal, n.baseY - 20, 'feather_full').setDepth(7.2).setAngle(-20);
    flag.setScale(48 / flag.height);
    this.tweens.add({ targets: flag, angle: -8, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  }

  // ---- the Kingfisher's practice dive: in its half of the Waterfall, before a throw past a fish or into a bubble, it
  // flies the throw first, at a moment the way is clear, so the player sees the gap. At most three times a level.
  tryDive() {
    const f = this.passenger;
    if (!this.level || !f?.bird || f.bird.id !== 'kingfisher' || f.diving || this.dives >= 3 || this.dived[this.landed]) return;
    const n = this.targetNest;
    if (!n || (!this.threat && !n.bubble) || this.time.now < this.inputLockUntil + 600) return;
    const path = this.clearPath();
    if (!path) return;
    this.dived[this.landed] = true; this.dives++;
    f.dive(path.points, path.T * 1000);
    this.popup(this.current.x, this.current.baseY - 150, 'WATCH ME!', '#bff2ff', 30);
  }

  // where a gold-spot throw let go now would go, if nothing is in its way and its nest is there: { points, T } or null
  clearPath() {
    const n = this.targetNest, T = this.computeT();
    if (!n.solid(this.clock + T - 0.05) || !n.solid(this.clock + T + 0.2) || this.gustNow) return null;
    const v = this.aimVelocity(T), th = this.threat, points = [];
    let x = this.egg.x, y = this.egg.y, vx = v.x, vy = v.y, hit = false;
    for (let t = 0, k = 0; t < T; t += 0.008, k++) {
      vx += this.wind * 0.008; vy += GRAVITY * 0.008; x += vx * 0.008; y += vy * 0.008;
      if (k % 4 === 0) points.push({ x, y });
      if (th) { th.update(this.clock + t); if (th.hits(x, y)) { hit = true; break; } }
    }
    th?.update(this.clock);
    return hit ? null : { points: [...points, { x: n.xAt(this.clock + T), y: n.baseY - 20 }], T };
  }

  // ---- Robin's catch: the second miss at the same nest, once a level, the friend carries the egg back (in an endless run
  // from the rank that earns it, once, when no free miss is left) ----
  robinCatch() {
    const f = friendOf(0), n = this.current;
    if (this.caught || !f || this.cause === 'villain' || !n) return false;
    if (this.level ? !Save.hasBird(f.i) || (this.missAt[this.landed] || 0) < 2 : !this.climb?.perks.robin) return false;
    this.caught = true;
    this.state = 'caught';
    this.cancelCharge();
    const side = this.egg.x < GAME_W / 2 ? -1 : 1, low = this.camY + view.h - 90;
    this.egg.vx = 0; this.egg.vy = 0; this.egg.rotation = 0;
    this.egg.setPosition(Phaser.Math.Clamp(this.egg.x, 120, GAME_W - 120), low + 260).setMood('scared');
    const bird = this.add.image(GAME_W / 2 + side * 480, this.camY + view.h * 0.35, friendTex(this, f, 'fly')).setDepth(8);
    bird.setScale(150 / bird.height).setFlipX(side > 0);
    this.banner(300, 'ROBIN TO THE RESCUE!', '#c8f0a8', 46);
    this.audio.golden();
    // down to the egg as it pops up from below, then up with it to the nest, and away
    this.tweens.add({ targets: this.egg, y: low + 40, duration: 300, delay: 300, ease: 'Back.easeOut' });
    this.tweens.add({ targets: bird, x: this.egg.x, y: low - 30, duration: 600, ease: 'Sine.easeIn', onComplete: () => {
      this.tweens.add({ targets: bird, x: n.x, y: n.baseY - 150, duration: 950, ease: 'Sine.easeInOut', onUpdate: () => this.egg.setPosition(bird.x, bird.y + 70), onComplete: () => {
        this.revive();
        this.popup(n.x, n.baseY - 130, 'CAUGHT!', '#c8f0a8', 40);
        this.tweens.add({ targets: bird, x: GAME_W / 2 - side * 520, y: n.baseY - 420, duration: 800, ease: 'Sine.easeIn', onComplete: () => bird.destroy() });
      } });
    } });
    return true;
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
      const t = this.logo = this.textures.exists('logo')
        ? this.add.image(GAME_W / 2, 330 + hudInset(), 'logo')
        : this.add.text(GAME_W / 2, 330 + hudInset(), 'FLEDGE', { fontFamily: FONT, fontSize: '112px', fontStyle: '800', color: '#fffdf2' })
          .setOrigin(0.5).setStroke('#5d7a43', 14);
      t.setScrollFactor(1, 0).setDepth(40);
      this.tweens.add({ targets: t, alpha: 0, delay: 2200, duration: 700, onComplete: () => t.destroy() });
    }
  }

  updateCoach() {
    let msg = '';
    if (this.state === 'riding') {
      if (this.rides <= 2) msg = words('TAP when you are\nover the nest!', 'Click or SPACE when\nyou are over the nest!');
    } else if (this.lesson() && this.throws < 2 && !this.feather && (this.state === 'idle' || this.state === 'charging')) {
      msg = this.hint();
    } else if (this.feather?.high && !this.featherHeld && this.state !== 'settling' && !this.fluttered) {
      msg = words('Let go on gold, then TAP\nin the air to reach it!', 'Let go on gold, then click\nor SPACE in the air!');
    } else if (this.feather && !this.feather.high && !this.featherHeld && (this.state === 'idle' || this.state === 'charging')) {
      msg = this.feather.prize ? words('The \u2605 nest has the feather!\nTap near it to pick it', 'The \u2605 nest has the feather!\nArrow keys pick it') : 'Let go on the orange\nto catch the feather!';
    } else if (this.state === 'charging' && this.twoNests && this.twoNests <= 3 && this.choiceNests?.some((n) => n.fake)) {
      msg = words('Wrong nest? SLIDE to\nthe other, or DOWN to stop', 'Wrong nest? LEFT / RIGHT,\nor DOWN to stop');
    } else if (this.level?.newSpot === this.landed && (this.state === 'idle' || this.state === 'charging')) {
      msg = 'The gold spot has moved!\nLet go when the ring gets there';
    } else if (this.coach && this.throws < 3) {
      if (this.state === 'charging' && this.waits()) msg = this.power >= this.sweet - this.sweetHalf ? 'NOW LET GO!' : 'Keep holding...';
      else if (this.state === 'charging') msg = this.level?.path ? 'Let go on gold!\nThe dots show your jump' : 'RELEASE when the ring\nglows gold!';
      else if (this.state === 'idle') msg = this.throws === 0 ? words('HOLD anywhere to charge', 'HOLD click or SPACE\nto charge') : 'HOLD again';
    }
    if (msg !== this._coachMsg) {
      this._coachMsg = msg;
      this.coachTxt.setText(msg).setVisible(!!msg);
      if (msg) this.climb?.hush(); // both stand at the same place
    }
  }

  // ---- worlds & ambience ----

  // The nest design you chose, as a texture suffix ('' = each world's own nest).
  nestDesign() {
    const d = NEST_DESIGNS[Save.nestPick - 1];
    return d ? '_d_' + d.id : '';
  }

  // The little egg on the nest trail: [its picture, its tint]. The shell the player chose; else the cream one, which is
  // easy to see where a world's own shell has the colours of its trail and sky.
  eggLook() {
    const key = Save.eggPick === 0 ? 'egg' : pickTex(this.textures, this.eggShell()[0], 'egg');
    return [key, key === 'egg' ? SKINS[Save.skin].tint : 0xffffff];
  }

  // Which shell the egg wears here: [texture prefix, glow colour].
  eggShell() {
    const pick = Save.eggPick;
    if (pick >= DESIGN_EGG) {
      const d = EGG_DESIGNS[pick - DESIGN_EGG];
      return ['egg_' + d.id, d.halo ?? null];
    }
    const w = pick === 0 ? this.world : WORLDS[Math.max(0, worldOfUid(pick - 1))]; // 1 + the world's uid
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
    this.heat();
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

  // The pictures of what drifts here. While they are on their way: `late`, a drawn one that is always there, at
  // `lateSize` of the size.
  ambientArt() {
    const a = this.world.ambient, texs = [a.tex].flat();
    this.ambientLate = !texs.every((k) => this.textures.exists(k));
    return this.ambientLate ? { texs: [a.late || 'dot'], size: a.lateSize || 1 } : { texs, size: 1 };
  }

  // Drifting leaves, spray, sand, snow or embers, depending on the world: the nearest ones (more of the snow and the
  // leaves fall behind the nests, see objects/SkyFx.js).
  makeAmbient() {
    this.leaves.forEach((s) => s.destroy());
    const a = this.world.ambient, F = Phaser.Math.FloatBetween;
    this.leaves = [];
    const count = Math.round(a.count * Math.min(3, (view.w * view.h) / (GAME_W * GAME_H)));
    const { texs, size } = this.ambientArt();
    for (let i = 0; i < count; i++) {
      const s = this.add.image(Math.random() * view.w, Math.random() * view.h, texs[i % texs.length])
        .setScrollFactor(0).setDepth(15).setAlpha(a.alpha)
        .setTint(a.tints[i % a.tints.length]);
      s.vx = F(a.vx[0], a.vx[1]);
      s.vy = F(a.vy[0], a.vy[1]);
      s.spin = F(-a.spin, a.spin);
      s.sway = Math.random() * Math.PI * 2;
      s.full = F(a.scale[0], a.scale[1]);
      s.size = s.full * size;
      s.setScale(s.size);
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
    if (this.level || this.landed >= STAGE_NESTS * 2 || this.worldIdx === 0 || d.kind === 'drop' || !this.textures.exists(d.key)) return;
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
    if (this.ambientLate) { // here they are: each changes where it is
      const { texs } = this.ambientArt();
      if (!this.ambientLate) this.leaves.forEach((s, i) => { s.size = s.full; s.setTexture(texs[i % texs.length]).setScale(s.size); });
    }
    for (const s of this.leaves) {
      s.sway += dt * 2;
      s.x += (s.vx + this.wind * 0.35 + this.gustNow * 1.4 + Math.sin(s.sway) * this.world.ambient.sway) * dt;
      s.y += s.vy * dt;
      s.angle += s.spin * dt;
      if (this.world.ambient.turns) s.scaleY = s.size * Math.cos(s.sway * 0.8); // a leaf turns over as it falls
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
