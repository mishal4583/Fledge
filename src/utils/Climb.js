// The endless run ("the climb"): what comes next. It goes round the eight worlds, STAGE_NESTS nests each, wilder every
// round. The first throw of a world offers two gifts; then come the world's own special nests, and in most worlds an
// event with a reward. No Phaser in here, so tools/check-climb.mjs can play thousands of runs of it.
//
// A hop is told in the words of the levels (see utils/Levels.js), and the game builds both the same way. Besides those:
//   gifts: [{ id, x }] two wide nests, each with a gift      type: the look of a plain nest      bonus: +3 on the harder nest
import { STAGE_NESTS } from './Constants.js';
import { WORLDS } from './Worlds.js';

// What the special nests are called for, the first time one is met here ([touch, keys] where the words differ).
export const TRICKS = {
  spring: 'A mushroom throws you higher!',
  hive: 'Beehive! Throw when it swings away',
  bubble: 'Jump into the bubble!',
  swirl: 'A sand whirl! The gold spot drifts',
  frost: 'Frozen in! Let go twice to break the ice',
  snow: 'Snowballs! Wait until one has rolled by',
  ice: 'Icy nest! Land near the middle',
  honey: 'Honey is sticky! Let go once to pull free',
  crumble: 'Cracked nests crumble. Be quick!',
  fake: ['One nest is a trick! Tap near the real one', 'One nest is a trick! Arrow keys pick'],
  bolt: 'Lightning! When the cloud glows, be gone',
  gust: 'Gusts! Throw when the wind drops',
  cover: 'A big leaf keeps the lightning off',
  fade: 'Moon nests come and go. Land when you see it',
  portal: 'Jump into the wreath!',
  sweet: 'The gold spot moves now. Watch the ring!',
  gift: ['Two gifts! Tap near the one you want', 'Two gifts! Arrow keys pick one'],
};
const KEYS = Object.keys(TRICKS);
export const tipBit = (id) => 1 << KEYS.indexOf(id);

// each world's own special nests, in the order of WORLDS
const OWN = [
  ['spring', 'hive'], ['bubble', 'bubble', 'spring'], ['swirl', 'swirl', 'spring'], ['frost', 'snow', 'ice'],
  ['honey', 'spring', 'honey'], ['fake', 'fake', 'hive'], ['bolt', 'gust', 'cover'], ['fade', 'fade', 'portal'],
];
const WILD = ['spring', 'hive', 'bubble', 'swirl', 'frost', 'honey', 'fake', 'bolt', 'fade', 'portal'];

export const GIFTS = {
  life: { tag: 'EXTRA LIFE', got: 'ONE MORE LIFE!' },
  big: { tag: 'BIG NESTS', got: 'BIG NESTS!', hud: 'BIG NESTS' },
  slow: { tag: 'SLOW RING', got: 'SLOW RING!', hud: 'SLOW RING' },
  double: { tag: 'POINTS ×2', got: 'DOUBLE POINTS!', hud: 'POINTS ×2' },
  path: { tag: 'SEE THE PATH', got: 'SEE THE PATH!', hud: 'SEE THE PATH' },
};
export const GIFT_BIG = 1.25, GIFT_SLOW = 1.35, MAX_LIVES = 2;

// reward: points for making it (feathers: for each one, and `all` for every one)
export const EVENTS = {
  feathers: { name: 'FEATHER TRAIL!', say: 'Let go on the orange mark to catch them', reward: 3, all: 10 },
  gold: { name: 'GOLD RUSH!', say: 'Every egg is golden: ×3 points', reward: 0 },
  chase: { reward: 15 },
  flood: { name: 'IT IS RISING!', reward: 15 },
  duel: { reward: 25 },
};
const SHRINK = 0.16;
const LAST = STAGE_NESTS - 1;   // the throw that leads into the next world
const WATERFALL = 1, VOLCANO = 4, NIGHT = WORLDS.length - 1;
const FIRST = ['free', 'kind', 'hard', 'free', 'hard', 'kind', 'hard', 'free']; // the first time round, world by world
const LATER_ON = ['free', 'hard', 'kind', 'hard'];
const LEFT = 110, RIGHT = 610, APART = 140;

export default class Climb {
  // skip: how many worlds higher than the meadow it sets out. rnd: 0..1
  constructor({ skip = 0, rnd = Math.random } = {}) {
    this.skip = skip; this.rnd = rnd;
    this.prev = null;        // the hop that led to the nest the egg sits in
    this.stage = -1; this.todo = [];
    this.lastHard = null; this.lastKind = null; this.lastLife = -9;
    this.event = null;       // what this world has in store: a key of EVENTS, or null
  }

  round(stage) { return Math.floor(stage / WORLDS.length); }
  between(a, b) { return Math.floor(a + this.rnd() * (b - a + 1)); }
  pick(list) { return list[Math.floor(this.rnd() * list.length)]; }

  // A new world begins: which event it has, and which special nests.
  enter(stage) {
    this.stage = stage;
    const w = stage % WORLDS.length, lap = this.round(stage), own = OWN[w];
    this.event = this.eventFor(stage, w, lap);
    const calm = ['feathers', 'gold', 'duel'].includes(this.event);
    const many = calm ? 0 : stage === 0 ? 1 : this.event ? Math.min(2, 1 + lap) : Math.min(4, 2 + lap);
    this.todo = [];
    for (let k = 0; k < many; k++) {
      const t = lap > 0 && this.rnd() < 0.35 ? this.pick(WILD) : own[(k + (stage === 0 ? this.between(0, 1) : 0)) % own.length];
      if (!(this.event === 'flood' && t === 'crumble')) this.todo.push(t);
    }
    if (stage > 0 && this.rnd() < 0.5) this.todo.reverse();
  }

  // The beat of a round: free (null: only special nests and creatures), kind, hard, free, hard ... The hard ones change about.
  eventFor(stage, w, lap) {
    const beat = lap === 0 ? FIRST[w] : LATER_ON[(stage + lap) % 4];
    if (beat === 'free') return null;
    if (beat === 'kind') return (this.lastKind = this.lastKind ? (this.lastKind === 'gold' ? 'feathers' : 'gold') : this.pick(['feathers', 'gold']));
    const can = [w === WATERFALL || w === VOLCANO ? 'flood' : 'chase', ...(stage >= 4 ? ['duel'] : [])];
    const fresh = can.filter((e) => e !== this.lastHard);
    return (this.lastHard = this.pick(fresh.length ? fresh : can));
  }

  // the numbers of a chase, a flood or a duel, in the words of a level
  rules(stage, landed) {
    const w = stage % WORLDS.length, lap = this.round(stage);
    if (this.event === 'chase') return { chase: { speed: Math.min(165, 112 + stage * 4), push: 90, from: landed, dash: w === 2 } };
    if (this.event === 'flood') return { flood: { speed: Math.min(150, 98 + stage * 4), from: landed, rider: true } };
    if (this.event === 'duel') return { boss: { hits: lap ? 3 : 2 }, ...(w === NIGHT && { dark: 0.6 }) };
    return null;
  }

  // An x in the column, not nearly above any of `from`.
  x(from, lo = LEFT, hi = RIGHT) {
    let x;
    do { x = this.between(lo, hi); } while (Math.abs(x - from) < APART);
    return x;
  }

  // two places side by side, both well away from straight above
  two(from) {
    const pairs = [[170, 550], [350, 590], [130, 370]], off = ([a, b]) => Math.min(Math.abs(a - from), Math.abs(b - from));
    return pairs.reduce((m, p) => (off(p) > off(m) ? p : m));
  }

  gifts(from, lives) {
    const all = ['big', 'slow', 'double', 'path'], out = [];
    if (lives < MAX_LIVES && this.stage - this.lastLife > (this.round(this.stage) ? 3 : lives ? 2 : 1)) { out.push('life'); this.lastLife = this.stage; }
    while (out.length < 2) { const g = this.pick(all); if (!out.includes(g)) out.push(g); }
    if (this.rnd() < 0.5) out.reverse();
    return this.two(from).map((x, k) => ({ id: out[k], x }));
  }

  // The hop to throw next. landed: nests landed in this run; from: x of the nest the egg sits in; p: DifficultyManager.params;
  // firstGift: a run that begins with one; won: the duel is over already
  next({ landed, from, p, lives = 1, firstGift = false, won = false }) {
    const stage = this.skip + Math.floor(landed / STAGE_NESTS), at = landed % STAGE_NESTS;
    if (stage !== this.stage) this.enter(stage);
    const prev = this.prev || {}, h = this.make(stage, at, from, p, { lives, firstGift, won }, prev);
    // from the second round on the nests go on shrinking, a little with every one
    const late = Math.min(1, Math.max(0, stage * STAGE_NESTS + at - WORLDS.length * STAGE_NESTS) / 100);
    if (!h.gifts && !h.feather && !h.spring && !prev.spring && !prev.bubble) h.scale *= 1 - SHRINK * late;
    return (this.prev = h);
  }

  make(stage, at, from, p, { lives, firstGift, won }, prev) {
    const lap = this.round(stage), w = stage % WORLDS.length, plain = { gap: this.between(255, 290), scale: Math.max(0.95, p.nestScale) };
    if (at === 0) { // into a new world: an easy one, with two gifts
      if (stage === this.skip && !firstGift) return { ...plain, x: this.x(from), gap: this.between(p.gapMin, Math.min(p.gapMax, 340)), scale: 1 };
      const gifts = this.gifts(from, lives);
      return { x: gifts[0].x, gap: 270, scale: Math.max(1.15, p.nestScale), gifts };
    }
    if (prev.spring) return { ...plain, x: this.x(from, 150, 570), gap: 440 };
    if (prev.bubble) return { ...plain, x: this.x(from, 150, 570), gap: 290, scale: 1 };
    const event = won ? null : this.event;
    if (event === 'feathers') { // short, sideways and wide: that is where a feather can hang
      const by = this.between(180, 215), x = from + by > RIGHT - 30 ? from - by : from - by < LEFT + 30 ? from + by : from + (this.rnd() < 0.5 ? by : -by);
      return { x, gap: this.between(250, 262), scale: 1.3, feather: true };
    }
    if (event === 'gold') { const x = this.x(from); return { ...plain, x, gap: this.between(250, 300), scale: Math.max(1.05, p.nestScale), gold: true, ...this.harder(0.35, x, from) }; }
    if (event === 'duel') { // an acorn over every nest; he throws across every other jump
      const by = this.between(200, 270), x = from + by > 540 ? from - by : from - by < 180 ? from + by : from + (this.rnd() < 0.5 ? by : -by);
      const thrown = at % 2 ? {} : { [w === 0 ? 'net' : w === WATERFALL ? 'tongue' : 'shot']: Math.min(1.25, 0.85 + 0.05 * lap + 0.02 * stage) };
      return { x: Math.max(LEFT, Math.min(RIGHT, x)), gap: this.between(262, 282), scale: Math.max(1.02 - 0.06 * lap, 0.9), acorn: true, ...thrown };
    }
    const trick = this.trick(at, prev);
    if (trick) return this.special(trick, stage, from, p);
    return this.ordinary(stage, at, from, p, prev, event);
  }

  // The next special nest that may come here, or null. They keep to the fairness rules of the levels.
  trick(at, prev) {
    if (!this.todo.length || (this.stage === 0 && at < 2)) return null;
    if (this.rnd() > (this.todo.length / Math.max(1, LAST - at)) * 0.9 + 0.1) return null; // spread over the world
    const open = prev.bolt && !prev.cover;
    const fits = (t) => {
      switch (t) {
        case 'spring': case 'portal': case 'bubble': return at < LAST;     // the hop after it belongs to it
        case 'swirl': return !prev.move && !prev.crumble && !open;
        case 'fake': return !prev.crumble;
        case 'hive': case 'snow': case 'gust': return !prev.crumble && !open;
        case 'fade': return !prev.crumble && !open && !prev.honey && !prev.frost;
        case 'bolt': case 'crumble': return at < LAST;                    // two gifts to choose from need a quiet nest
        default: return true;
      }
    };
    const i = this.todo.findIndex(fits);
    return i < 0 ? null : this.todo.splice(i, 1)[0];
  }

  special(t, stage, from, p) {
    const quick = Math.min(1, stage / 16), scale = Math.max(0.9, p.nestScale), h = { trick: t, x: this.x(from, 140, 580), gap: this.between(265, 300), scale };
    switch (t) {
      case 'spring': return { ...h, spring: true, gap: 270, scale: Math.max(1, scale) };
      case 'portal': return { ...h, spring: true, portal: true, gap: 270, scale: Math.max(1, scale) };
      case 'bubble': return { ...h, bubble: 2 + 0.4 * quick, gap: 270, scale: 1 };
      case 'hive': return { ...h, hive: 1.4 + 0.8 * quick };
      case 'swirl': return { ...h, swirl: 1.5 + 0.6 * quick, sweet: 0.6 };
      case 'frost': return { ...h, frost: true };
      case 'honey': return { ...h, honey: true };
      case 'snow': return { ...h, snow: 1 + 0.15 * quick };
      case 'ice': return { ...h, ice: true, scale: Math.max(1.12, scale) };
      case 'crumble': return { ...h, crumble: true };
      case 'fake': { const [a, b] = this.two(from), flip = this.rnd() < 0.5; return { ...h, x: flip ? b : a, fake: flip ? a : b }; }
      case 'bolt': return { ...h, bolt: 4.6 - 0.8 * quick };
      case 'cover': return { ...h, bolt: 4.4 - 0.6 * quick, cover: true };
      case 'gust': return { ...h, gust: (this.rnd() < 0.5 ? -1 : 1) * this.between(390, 420), gap: this.between(270, 300) };
      default: return { ...h, fade: true };
    }
  }

  // sometimes a harder nest beside it, higher and smaller, for three more points
  harder(chance, x, from) {
    if (this.rnd() >= chance) return null;
    const all = [];
    for (let b = LEFT; b <= RIGHT; b += 10) if (Math.abs(b - x) >= 220 && Math.abs(b - from) >= 60) all.push(b);
    return all.length ? { choice: this.pick(all), bonus: 3 } : null;
  }

  // a nest of the old kind: plain, moving, windy or cracked, with the world's creature, or with a harder one beside it
  ordinary(stage, at, from, p, prev, event) {
    const { rnd } = this, world = WORLDS[stage % WORLDS.length], hunted = !!event, open = prev.bolt && !prev.cover;
    const x = this.x(from), h = { x, gap: this.between(p.gapMin, Math.max(p.gapMin, hunted ? Math.min(p.gapMax, 400) : p.gapMax)), scale: p.nestScale };
    const r = rnd(), [flower, bee, slippery] = world.types;
    if (stage > 0 || at > 3) h.type = r < flower ? 'flower' : r < bee ? 'bee' : r < slippery ? 'frozen' : 'normal';
    if (rnd() < p.moveChance) h.move = [Math.max(0, Math.min(p.moveAmp, x - 80, 640 - x)), p.moveSpeed, rnd() * Math.PI * 2];
    const two = this.harder(p.choiceChance * (hunted ? 0.7 : 1.4), x, from);
    if (two) return { ...h, move: undefined, ...two };
    if (rnd() < p.windChance + (stage >= 3 ? world.windy : 0)) h.wind = this.between(60, p.windMax) * (rnd() < 0.5 ? -1 : 1);
    if (rnd() < p.goldenChance) h.gold = true;
    const still = prev.crumble || open;
    if (!still && rnd() < p.threatChance * (hunted ? 0.5 : 1)) h.creature = 1.5 + Math.min(0.8, (stage * STAGE_NESTS + at) * 0.012);
    else if (at < LAST && this.event !== 'flood' && rnd() < p.crumbleChance) h.crumble = true;
    return h;
  }
}

// ---- ranks: what Endless keeps from run to run ----
// Three missions to a rank; all three done, and the next rank is yours with its reward. sum: adds up over the runs;
// otherwise it has to be done in one run.
const worldName = (n) => WORLDS[(n - 1) % WORLDS.length].name;
export const theWorld = (name) => (name === 'AUTUMN' ? name : 'the ' + name); // in a sentence
const KINDS = {
  nests: { sum: true, text: (n) => `Land in ${n} nests` },
  perfect: { sum: true, text: (n) => `Land ${n} perfect throws` },
  gift: { sum: true, text: (n) => `Pick up ${n} gifts` },
  feather: { sum: true, text: (n) => `Catch ${n} floating feathers` },
  escape: { sum: true, text: (n) => (n === 1 ? 'Get away from a chase' : `Get away ${n} times`) },
  duel: { sum: true, text: (n) => (n === 1 ? 'Beat a thief in a duel' : `Beat ${n} thieves in duels`) },
  egg: { sum: true, text: (n) => `Save ${n} sleeping or stolen eggs` },
  hard: { sum: true, text: (n) => `Land in ${n} nests marked +3` },
  stage: { text: (n) => (n > WORLDS.length ? `Reach world ${n}` : `Reach ${theWorld(worldName(n))}`) },
  score: { text: (n) => `Score ${n} in one run` },
  combo: { text: (n) => `Get a ×${n} combo` },
  clean: { text: (n) => `${n} nests without a fall` },
};
const RANKS = [
  { name: 'EGGLING', missions: { nests: 15, perfect: 5, stage: 2 } },
  { name: 'NESTLING', reward: 'FLUTTER: tap in the air for a small hop', missions: { gift: 2, stage: 3, feather: 3 } },
  { name: 'FLEDGLING', reward: 'START ANYWHERE: begin in any world you reached', missions: { escape: 1, perfect: 15, score: 60 } },
  { name: 'HOPPER', reward: 'ROBIN catches you once in every run', missions: { stage: 4, egg: 2, hard: 3 } },
  { name: 'GLIDER', reward: '+20 nests toward your next bird', nests: 20, missions: { combo: 5, escape: 3, nests: 120 } },
  { name: 'SOARER', reward: 'LONG GIFTS: they last for two worlds', missions: { stage: 5, duel: 1, feather: 12 } },
  { name: 'WIND RIDER', reward: 'SECOND LIFE: one more free miss', missions: { score: 150, clean: 15, gift: 12 } },
  { name: 'CLOUD DANCER', reward: '+40 nests toward your next bird', nests: 40, missions: { duel: 3, egg: 8, stage: 7 } },
  { name: 'STORM CHASER', reward: 'EARLY GIFT: every run begins with one', missions: { score: 250, escape: 8, clean: 25 } },
  { name: 'SKY LEGEND', reward: 'GOLDEN TRAIL, and +60 nests toward your next bird', nests: 60 },
];
const LATER = [{ nests: 200, duel: 3, feather: 15 }, { perfect: 80, escape: 6, egg: 10 }, { gift: 20, hard: 15, stage: 9 }];
const STAR = { reward: 'A STAR, and +15 nests toward your next bird', nests: 15 };
export const TOP = RANKS.length - 1;

// rank n: 0 is where everybody starts; past the top one each further set is a star
export function rankOf(n) {
  const r = n <= TOP ? RANKS[n] : { ...RANKS[TOP], ...STAR };
  const missions = n < TOP ? r.missions : LATER[(n - TOP) % LATER.length];
  return { n, name: r.name, stars: Math.max(0, n - TOP), reward: r.reward, nests: r.nests || 0,
    missions: Object.entries(missions).map(([id, need]) => ({ id, need, sum: !!KINDS[id].sum, text: KINDS[id].text(need) })) };
}

// what a rank has won for every run
export const perksOf = (n) => ({ flutter: n >= 1, anywhere: n >= 2, robin: n >= 3, long: n >= 5, life: n >= 6, early: n >= 8, trail: n >= 9 });
