import { STORAGE_KEY, STAGE_NESTS, SKINS, BIRDS, storageGet, storageSet } from './Constants.js';
import { goalsFor, GOAL_NEST_REWARD } from './Goals.js';
import { EGG_DESIGNS, NEST_DESIGNS, DESIGN_EGG, MYSTERY_DAYS, met } from './Designs.js';
import { YT } from './YTSdk.js';
import { LEVELS, oldStepOf, reunionOf } from './Levels.js';
import { WORLDS, worldOfUid } from './Worlds.js';
import { rankOf, perksOf, tipBit } from './Climb.js';

// Single owner of the player's progress and its persistence: best score, today's daily-run best, the
// daily streak and the chosen egg colour. All of it is one small JSON record.
//
// Playables rules this enforces:
//  - saveData is never called before loadData has completed successfully (otherwise the SDK rejects it,
//    and a blind overwrite could destroy a better saved score). Boot only waits a short soft cap for the
//    load; if it lands late it is merged (max / newer-wins) into the live values and then saved if we are ahead.
//  - the best score sent with sendScore always equals the best that was actually saved (endless mode only).
//  - any earlier save format loads without error (bare number, {best}, garbage -> 0).
//  - outside YouTube (dev preview) localStorage stands in; inside it is never touched.
const SAVE_VERSION = 3;
const SAVE_DEBOUNCE_MS = 1500;
const RETRY_DELAYS = [0, 2000, 5000, 10000, 20000, 30000];
const DAY_MS = 86400000;

const SCENE_MASK = (1 << 30) - 1;
const clean = (n) => { n = Math.floor(Number(n)); return Number.isFinite(n) && n > 0 ? Math.min(n, Number.MAX_SAFE_INTEGER) : 0; };
// Days since the epoch in UTC, so every player gets the same "today" (and the same daily course).
export const dayNumber = (ms = Date.now()) => Math.floor(ms / DAY_MS);

const parseRaw = (raw) => {
  if (raw === null || raw === undefined || raw === '') return null;
  try { return typeof raw === 'string' ? JSON.parse(raw) : raw; } catch (e) { return null; }
};
export const parseBest = (raw) => {
  const o = parseRaw(raw);
  return typeof o === 'object' && o !== null ? clean(o.best) : clean(o);
};
const cleanMap = (o) => {
  const out = {};
  if (typeof o === 'object' && o !== null) Object.keys(o).forEach((k) => { out[k] = clean(o[k]); });
  return out;
};
// Every field is optional: older saves (bare number, {v:1,best}) simply have no extras.
export const parseSave = (raw) => {
  const o = parseRaw(raw);
  const obj = typeof o === 'object' && o !== null ? o : {};
  const d = typeof obj.daily === 'object' && obj.daily !== null ? obj.daily : {};
  const s = typeof obj.streak === 'object' && obj.streak !== null ? obj.streak : {};
  return {
    best: parseBest(raw),
    dailyDay: clean(d.d), dailyBest: clean(d.b),
    streakLast: clean(s.l), streakN: clean(s.n),
    skin: clean(obj.skin),
    worlds: clean(obj.worlds),
    // 0 = the egg follows the world, 1 = the cream egg (with its colour), 1+w = world w's egg,
    // DESIGN_EGG+d = patterned egg d.
    // Saves from before worlds that had picked a colour keep showing it.
    egg: obj.egg === undefined ? (clean(obj.skin) > 0 ? 1 : 0) : clean(obj.egg),
    nests: clean(obj.nests),
    goalDay: clean(obj.goals && obj.goals.d),
    goalProg: cleanMap(obj.goals && obj.goals.p),
    bird: clean(obj.bird),                  // companion: 0 = none, 1+i = bird i
    // Friends kept from when every bird still hatched by nest count (bit i = bird i): a save from before keeps them.
    keptFriends: obj.kf === undefined
      ? BIRDS.reduce((m, b, i) => (b.was !== undefined && b.was <= clean(obj.nests) ? m | (1 << i) : m), 0) : clean(obj.kf),
    nest: clean(obj.nest),                  // the nest you sit in: 0 = the world's, 1+d = nest design d
    seenBirds: clean(obj.seen && obj.seen.b), seenEggs: clean(obj.seen && obj.seen.e), seenNests: clean(obj.seen && obj.seen.n),
    worldNests: Array.isArray(obj.wn) ? obj.wn.slice(0, 16).map(clean) : [],
    goalsDone: clean(obj.gd), streakBest: clean(obj.sb), comboBest: clean(obj.cb),
    // Journey: one number per level id, the feathers won there (jl); saves from before kept it by place (jm, see moveJourney)
    ...(() => {
      const old = masks(obj.jm, 256), moved = !Array.isArray(obj.jl);
      const journey = moved ? moveJourney(old) : masks(obj.jl, 256);
      return {
        journey, oldJourney: old,
        // the most feathers ever held: what designs unlock from, so a shorter campaign takes none back
        featherBest: Math.max(clean(obj.fb), old.reduce((n, m) => n + bits(m), 0)),
        // the failed tries in a row at one level (by id); a moved save starts them again
        failLevel: moved ? 0 : clean(obj.jx && obj.jx[0]), fails: moved ? 0 : clean(obj.jx && obj.jx[1]),
        movedFriends: moved ? oldFriends(old) : 0,
        moved: moved && old.some(Boolean), // written back at once in the new form
      };
    })(),
    // The mystery egg: [the last day flown, the days flown before it (bit k = k days earlier), how many eggs opened].
    // A save from before it starts with the days of its streak, short of a whole egg.
    mystery: Array.isArray(obj.my) ? [clean(obj.my[0]), clean(obj.my[1]) & 127, clean(obj.my[2])]
      : [clean(s.l), (1 << Math.min(MYSTERY_DAYS - 1, clean(s.n))) - 1, 0],
    // Endless: the rank and its missions so far, the most nests in one run, eggs saved, the uid of the world to start in,
    // and which special nests have been explained
    climb: (() => { const c = typeof obj.cl === 'object' && obj.cl !== null ? obj.cl : {}; return { r: clean(c.r), p: cleanMap(c.p), n: clean(c.n), e: clean(c.e), w: clean(c.w), t: clean(c.t) }; })(),
    scenes: Array.isArray(obj.sc) ? obj.sc.slice(0, 8).map((n) => clean(n) & SCENE_MASK) : [], // story scenes seen, 30 a number
  };
};
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
const masks = (list, n) => (Array.isArray(list) ? list.slice(0, n).map((m) => clean(m) & 15) : []); // (8: won once without a fall)
const days = (m) => { let n = 0; for (; m; m >>= 1) n += m & 1; return n; };
// a mystery egg's days as seen on day d: those within the seven days up to it
const since = ([last, m], d) => (d - last > 6 ? 0 : (m << Math.max(0, d - last)) & 127);
export const MYSTERY_NESTS = 15;
const bits = (m) => (m & 1) + ((m >> 1) & 1) + ((m >> 2) & 1);

// Level progress is kept by level id (Levels.js), so adding a world never moves anyone's progress. Saves from before
// (version 2 and older) kept it by place, eight levels to every world: each level takes over the progress of the old
// level the same part of the way through its world (oldStepOf), never one further on, so the move gives nothing away,
// and a finished world stays finished. It is worked out again from the untouched old list on every load until a new
// save is written, so an interrupted move simply happens again. The old list is kept as it was, for older builds.
export function moveJourney(old) {
  const out = [];
  LEVELS.forEach((l) => {
    const uid = WORLDS[l.world].uid;
    if (uid < 8) out[l.id] = old[uid * 8 + oldStepOf(l.size, l.step)] || 0;
  });
  return out;
}
// The friends whose egg was home under the old layout (at old step 3 of their world): theirs whatever the move does.
const oldFriends = (old) => BIRDS.reduce((m, b, i) => (b.friend !== undefined && ((old[b.friend * 8 + 3] || 0) & 1) ? m | (1 << i) : m), 0);

export const Save = {
  best: 0,
  dailyDay: 0, dailyBestRaw: 0,   // best daily-run score, valid only for dailyDay
  streakLast: 0, streakN: 0,      // last day a daily run was finished, and the run of consecutive days
  skinIdx: 0,
  worldMask: 0,                   // bit i set = world i has been travelled to
  eggIdx: 0,                      // chosen egg (see parseSave)
  nests: 0,                       // nests landed across all runs (drives the bird collection)
  goalDay: 0, goalProg: {},       // today's goal progress, valid only for goalDay
  birdPick: 0,                    // companion bird (see parseSave)
  keptFriends: 0,                 // friends owned from before they had to be freed (see parseSave)
  nestIdx: 0,                     // chosen nest design (see parseSave)
  seenBirds: 0, seenEggs: 0, seenNests: 0, // how many the player has looked at, for the "new" dots
  worldNests: [],                 // most nests landed in each world in one visit
  goalsDone: 0, streakBest: 0,    // lifetime counts that later designs unlock from
  mystery: [0, 0, 0],             // the mystery egg's days (see parseSave)
  comboBest: 0,                   // the most perfect landings in a row, anywhere
  journey: [],                    // per level id, feathers won: 1 reached home, 2 the floating one, 4 perfects
  oldJourney: [],                 // the version 2 list, kept untouched for older builds (see moveJourney)
  featherBest: 0,                 // the most feathers ever held
  failLevel: 0, fails: 0,         // failed tries in a row at one level id (the game eases off after a few)
  climb: { r: 0, p: {}, n: 0, e: 0, w: 0, t: 0 }, // what Endless keeps (see parseSave)
  scenes: [],                     // story scenes seen: bit n % 30 of number n / 30 (see Cutscenes.js)
  loaded: false,      // true once the stored value has been read (cloud: loadData succeeded)
  _dirty: false,      // something is ahead of what is stored
  _touched: false,    // an extra (daily / streak / skin) changed before the load landed
  _saved: 0,          // best value known to be stored
  _sent: 0,           // best value already reported with sendScore
  _saving: false,
  _wantScore: false,  // a score report is owed once everything is stored
  _failures: 0,
  _timer: null,
  _initP: null,
  _listeners: [],

  onChange(cb) { this._listeners.push(cb); },
  _notify() { this._listeners.slice().forEach((cb) => { try { cb(this.best); } catch (e) {} }); },

  // ---- derived values ----
  get dailyBest() { return this.dailyBestOn(dayNumber()); },
  dailyBestOn(day) { return this.dailyDay === day ? this.dailyBestRaw : 0; },
  // Days in a row, still "alive" if the last finished daily run was today or yesterday.
  get streak() {
    const t = dayNumber();
    return this.streakLast === t || this.streakLast === t - 1 ? this.streakN : 0;
  },
  get doneToday() { return this.streakLast === dayNumber(); },
  get skin() { return this.skinIdx < SKINS.length && SKINS[this.skinIdx].at <= this.best ? this.skinIdx : 0; },
  // Brand-new player: nothing has ever been played (so the game can open straight into a run).
  get isNew() { return this.best === 0 && this.nests === 0 && this.streakN === 0 && this.dailyBestRaw === 0 && !this.journey.some(Boolean); },

  // ---- the mystery egg: a daily run on any five days of seven opens one ----
  get mysteryN() { return this.mystery[2]; },
  get mysteryDays() { return days(since(this.mystery, dayNumber())); },
  // Today is flown (d), or a stored save has come in: open the egg if its days are complete.
  // The first two hold an egg to wear; after those there are nests toward the next bird in it.
  _openMystery(d = 0) {
    if (d) this.mystery = [d, since(this.mystery, d) | 1, this.mystery[2]];
    if (days(this.mystery[1]) < MYSTERY_DAYS) return;
    this.mystery = [this.mystery[0], 0, this.mystery[2] + 1];
    if (this.mystery[2] > 2) for (let k = 0; k < MYSTERY_NESTS; k++) this.addNest();
  },

  // ---- journey ---- (i: the level's place in LEVELS; what is kept is by its id)
  feathers(i) { return LEVELS[i] ? this.journey[LEVELS[i].id] || 0 : 0; },
  levelDone(i) { return (this.feathers(i) & 1) !== 0; },
  cleanRun(i) { return (this.feathers(i) & 8) !== 0; }, // won once from the first nest to the last without a fall
  // open once the one before is done; a level done stays open, so a world added before where you are never blocks you
  levelOpen(i) { return i === 0 || this.levelDone(i - 1) || this.levelDone(i); },
  // the first level not yet finished (count = how many levels there are)
  nextLevel(count) { let i = 0; while (i < count - 1 && this.levelDone(i)) i++; return i; },
  get featherTotal() { return LEVELS.reduce((n, l) => n + bits(this.journey[l.id] || 0), 0); },
  get feathersEver() { return Math.max(this.featherTotal, this.featherBest); },
  failsAt(i) { return LEVELS[i] && this.failLevel === LEVELS[i].id ? this.fails : 0; },
  levelFailed(i) {
    this.fails = this.failsAt(i) + 1;
    this.failLevel = LEVELS[i].id;
    this._markExtra();
  },
  // A level finished with these feathers; earlier ones are kept.
  levelWon(i, mask) {
    this.journey[LEVELS[i].id] = this.feathers(i) | mask;
    if (this.failLevel === LEVELS[i].id) this.fails = 0;
    this.featherBest = Math.max(this.featherBest, this.featherTotal);
    this._markExtra();
  },
  // Bird i is yours: hatched by the nests landed, or, a friend, freed (its stolen egg brought home).
  hasBird(i) {
    const b = BIRDS[i];
    if (!b) return false;
    return b.friend === undefined ? b.at <= this.nests : ((this.keptFriends >> i) & 1) === 1 || this.levelDone(reunionOf(b.friend));
  },
  ownedBirds() { return BIRDS.map((b, i) => i).filter((i) => this.hasBird(i)); },
  get birds() { return this.ownedBirds().length; },
  // the next bird that hatches by nests, and the count the one before it needed
  get nextBird() { return BIRDS.find((b) => b.at > this.nests) || null; },
  get lastBirdAt() { return BIRDS.reduce((m, b) => (b.at <= this.nests ? Math.max(m, b.at) : m), 0); },
  // The chosen companion's bird number, or -1.
  get companion() { return this.birdPick > 0 && this.hasBird(this.birdPick - 1) ? this.birdPick - 1 : -1; },

  // worlds are kept by uid (Worlds.js); i is the world's place in WORLDS
  hasWorld(i) { return i === 0 || (WORLDS[i] && (this.worldMask & (1 << WORLDS[i].uid)) !== 0); },
  bestNests(i) { return WORLDS[i] ? this.worldNests[WORLDS[i].uid] || 0 : 0; },
  get eggPick() {
    if (this.eggIdx >= DESIGN_EGG) {
      const d = EGG_DESIGNS[this.eggIdx - DESIGN_EGG];
      return d && met(d, this) ? this.eggIdx : 0;
    }
    return this.eggIdx <= 1 || this.hasWorld(worldOfUid(this.eggIdx - 1)) ? this.eggIdx : 0;
  },
  get nestPick() {
    const d = NEST_DESIGNS[this.nestIdx - 1];
    return d && met(d, this) ? this.nestIdx : 0;
  },

  // Resolves when the save is loaded OR after softCapMs (so a slow SDK can't hold up the menu).
  init(softCapMs = 1500) {
    if (this._initP) return this._initP;
    if (!YT.inEnv) {
      this._merge(parseSave(storageGet(STORAGE_KEY)));
      return (this._initP = Promise.resolve());
    }
    return (this._initP = Promise.race([this._loadWithRetry(), sleep(softCapMs)]));
  },

  async _loadWithRetry() {
    for (const d of RETRY_DELAYS) {
      if (d) await sleep(d);
      const r = await YT.loadData();
      if (r.ok) { this._merge(parseSave(r.data)); return; }
    }
  },

  _merge(st) {
    this.loaded = true;
    this._saved = st.best; // _sent stays 0: the first game over re-reports the stored best, keeping it in sync
    if (st.best > this.best) { this.best = st.best; this._notify(); }
    this.worldMask |= st.worlds;
    if (!this._touched || this.eggIdx === 0) this.eggIdx = st.egg;
    if (!this._touched || this.birdPick === 0) this.birdPick = st.bird;
    this.keptFriends |= st.keptFriends;
    if (!this._touched || this.nestIdx === 0) this.nestIdx = st.nest;
    this.seenBirds = Math.max(this.seenBirds, st.seenBirds);
    this.seenEggs = Math.max(this.seenEggs, st.seenEggs);
    this.seenNests = Math.max(this.seenNests, st.seenNests);
    st.worldNests.forEach((n, i) => { this.worldNests[i] = Math.max(this.worldNests[i] || 0, n); });
    this.goalsDone += st.goalsDone; // like nests: added to what was counted before the load
    st.journey.forEach((m, i) => { this.journey[i] = (this.journey[i] || 0) | m; });
    st.oldJourney.forEach((m, i) => { this.oldJourney[i] = (this.oldJourney[i] || 0) | m; });
    this.keptFriends |= st.movedFriends;
    this.featherBest = Math.max(this.featherBest, st.featherBest, this.featherTotal);
    st.scenes.forEach((m, i) => { this.scenes[i] = (this.scenes[i] || 0) | m; });
    if (st.fails && (!this.fails || (st.failLevel === this.failLevel && st.fails > this.fails))) {
      this.failLevel = st.failLevel; this.fails = st.fails;
    }
    { // Endless: the higher rank with its missions; of the same rank, the further of each
      const a = this.climb, b = st.climb;
      if (b.r > a.r) { a.r = b.r; a.p = { ...b.p }; }
      else if (b.r === a.r) Object.keys(b.p).forEach((k) => { a.p[k] = Math.max(a.p[k] || 0, b.p[k]); });
      a.n = Math.max(a.n, b.n); a.e += b.e; a.t |= b.t;
      if (!this._touched || !a.w) a.w = b.w;
    }
    this.streakBest = Math.max(this.streakBest, st.streakBest, st.streakN); // saves from before it was kept
    this.comboBest = Math.max(this.comboBest, st.comboBest);
    this.nests += st.nests; // anything counted before the load landed is added on top of the stored total
    { // the days of the save that has opened more eggs; the days of both when they are level
      const a = this.mystery, b = st.mystery, d = Math.max(a[0], b[0]);
      this.mystery = a[2] === b[2] ? [d, since(a, d) | since(b, d), a[2]] : a[2] > b[2] ? a : b;
      this._openMystery();
    }
    if (st.goalDay > this.goalDay) { this.goalDay = st.goalDay; this.goalProg = st.goalProg; }
    else if (st.goalDay === this.goalDay) {
      Object.keys(st.goalProg).forEach((k) => { this.goalProg[k] = Math.max(this.goalProg[k] || 0, st.goalProg[k]); });
    }
    if (!this._touched) {
      Object.assign(this, { dailyDay: st.dailyDay, dailyBestRaw: st.dailyBest, streakLast: st.streakLast, streakN: st.streakN, skinIdx: st.skin });
    } else {
      // The player already did something before a slow load landed: keep the newer of each pair.
      if (this.skinIdx === 0) this.skinIdx = st.skin;
      if (st.dailyDay === this.dailyDay) this.dailyBestRaw = Math.max(this.dailyBestRaw, st.dailyBest);
      else if (st.dailyDay > this.dailyDay) { this.dailyDay = st.dailyDay; this.dailyBestRaw = st.dailyBest; }
      if (st.streakLast > this.streakLast) { this.streakLast = st.streakLast; this.streakN = st.streakN; }
      else if (st.streakLast === this.streakLast) this.streakN = Math.max(this.streakN, st.streakN);
      else if (this.streakLast === st.streakLast + 1 && this.streakN === 1) this.streakN = st.streakN + 1; // our run continues the stored streak
    }
    // A write is owed only if we hold something the store doesn't.
    this._dirty = this.best > st.best || this._touched || st.moved;
    if (this._dirty) this._schedule(0);
  },

  // Returns true when `score` is a new personal best.
  submit(score) {
    score = clean(score);
    if (score <= this.best) return false;
    this.best = score;
    this._markDirty();
    this._notify();
    return true;
  },

  // Daily run: returns true when `score` beats that day's best. t: the day the run began, which it belongs to also when
  // it goes on past midnight.
  submitDaily(score, t = dayNumber()) {
    score = clean(score);
    if (this.dailyDay === t + 1) return false; // (the next day's best is kept)
    if (this.dailyDay !== t) { this.dailyDay = t; this.dailyBestRaw = 0; }
    if (score <= this.dailyBestRaw) return false;
    this.dailyBestRaw = score;
    this._markExtra();
    return true;
  },

  // Call once when a daily run ends with a score: extends (or restarts) the streak. t: the day the run began.
  finishDaily(t = dayNumber()) {
    if (this.streakLast === t || this.streakLast === t + 1) return; // (the next day is flown already)
    this.streakN = this.streakLast === t - 1 ? this.streakN + 1 : 1;
    this.streakLast = t;
    this.streakBest = Math.max(this.streakBest, this.streakN);
    this._openMystery(t);
    this._markExtra();
  },

  // One nest landed. Returns the index of the bird that just hatched, or -1. Ordinary nests are not
  // written one by one: they go out with the next save (new best, game over, pause); a hatch saves soon.
  addNest() {
    this.nests++;
    this._touched = this._touched || !this.loaded;
    this._dirty = true;
    const i = BIRDS.findIndex((b) => b.at === this.nests);
    if (i >= 0) this._schedule(YT.inEnv ? SAVE_DEBOUNCE_MS : 0);
    // Until the stored total has arrived this count is short, and the bird may already be owned.
    return this.loaded ? i : -1;
  },

  // Today's three goals with their progress.
  goals() {
    const t = dayNumber();
    const prog = this.goalDay === t ? this.goalProg : {};
    return goalsFor(t).map((g) => ({ ...g, have: Math.min(g.need, prog[g.id] || 0), done: (prog[g.id] || 0) >= g.need }));
  },

  // Report progress. Returns the goal if this call completed it (its reward is added by the caller).
  goalProgress(id, value) {
    const t = dayNumber();
    if (this.goalDay !== t) { this.goalDay = t; this.goalProg = {}; }
    const g = goalsFor(t).find((x) => x.id === id);
    if (!g) return null;
    const before = this.goalProg[id] || 0;
    if (before >= g.need) return null;
    const after = g.kind === 'sum' ? before + value : Math.max(before, value);
    if (after === before) return null;
    this.goalProg[id] = after;
    this._touched = this._touched || !this.loaded;
    this._dirty = true;
    if (after < g.need) return null;
    this.goalsDone++;
    this._schedule(YT.inEnv ? SAVE_DEBOUNCE_MS : 0);
    return g;
  },

  // The reward for a finished goal: a few nests toward the next bird. Returns hatched bird indexes.
  claimGoal() {
    const hatched = [];
    for (let k = 0; k < GOAL_NEST_REWARD; k++) { const i = this.addNest(); if (i >= 0) hatched.push(i); }
    return hatched;
  },

  // ---- Endless: ranks, the highest climb, eggs saved (utils/Climb.js) ----
  get rank() { return rankOf(this.climb.r); },
  get perks() { return perksOf(this.climb.r); },
  missions() { return this.rank.missions.map((m) => ({ ...m, have: Math.min(m.need, this.climb.p[m.id] || 0), done: (this.climb.p[m.id] || 0) >= m.need })); },
  // Has an endless run come as high as this world? (The levels do not count, or the first nest of a run would be a record.)
  climbReached(i) { return i === 0 || (this.hasWorld(i) && this.climb.n >= i * STAGE_NESTS); },
  // the world (its place in WORLDS) an endless run sets out from
  get climbStart() { const i = worldOfUid(this.climb.w); return i > 0 && this.perks.anywhere && this.climbReached(i) ? i : 0; },
  setClimbStart(i) {
    if (!WORLDS[i] || this.climb.w === WORLDS[i].uid) return;
    this.climb.w = WORLDS[i].uid;
    this._markExtra();
  },
  // Something a mission may ask for. Returns null, or { done: the mission just finished, rank: the rank just won or null, hatched }.
  climbProgress(id, value) {
    const c = this.climb, m = this.rank.missions.find((x) => x.id === id), before = c.p[id] || 0;
    if (!m || before >= m.need) return null;
    const after = m.sum ? before + value : Math.max(before, value);
    if (after === before) return null;
    c.p[id] = Math.min(m.need, after);
    this._later();
    if (after < m.need) return null;
    const out = { done: m, rank: null, hatched: [] };
    if (this.rank.missions.every((x) => (c.p[x.id] || 0) >= x.need)) {
      c.r++; c.p = {};
      out.rank = this.rank;
      for (let k = 0; k < out.rank.nests; k++) { const i = this.addNest(); if (i >= 0) out.hatched.push(i); }
    }
    this._schedule(YT.inEnv ? SAVE_DEBOUNCE_MS : 0);
    return out;
  },
  climbHeight(n) { if (n > this.climb.n) { this.climb.n = n; this._later(); } },
  climbEggs(k) { this.climb.e += k; this._later(); },
  climbTold(id) { return (this.climb.t & tipBit(id)) !== 0; },
  climbTell(id) { this.climb.t |= tipBit(id); this._later(); },
  // goes out with the next save
  _later() { this._touched = this._touched || !this.loaded; this._dirty = true; },

  setSkin(i) {
    if (i === this.skinIdx) return;
    this.skinIdx = i;
    this._markExtra();
  },

  setEgg(i) {
    if (i === this.eggIdx) return;
    this.eggIdx = i;
    this._markExtra();
  },

  setBird(n) {
    if (n === this.birdPick) return;
    this.birdPick = n;
    this._markExtra();
  },

  setNest(n) {
    if (n === this.nestIdx) return;
    this.nestIdx = n;
    this._markExtra();
  },

  sceneSeen(n) { return (((this.scenes[Math.floor(n / 30)] || 0) >> (n % 30)) & 1) === 1; },
  seeScene(n) {
    if (this.sceneSeen(n)) return;
    const i = Math.floor(n / 30);
    this.scenes[i] = (this.scenes[i] || 0) | (1 << (n % 30));
    this._markExtra();
  },

  markSeen(birds, eggs, nests) {
    const b = Math.max(this.seenBirds, birds || 0), e = Math.max(this.seenEggs, eggs || 0), n = Math.max(this.seenNests, nests || 0);
    if (b === this.seenBirds && e === this.seenEggs && n === this.seenNests) return;
    this.seenBirds = b; this.seenEggs = e; this.seenNests = n;
    this._markExtra();
  },

  // Nests landed in world i on this visit; goes out with the next save.
  worldLanding(i, n) {
    if (n <= this.bestNests(i)) return;
    this.worldNests[WORLDS[i].uid] = n;
    this._touched = this._touched || !this.loaded;
    this._dirty = true;
  },

  // The player travelled into world i: its egg is theirs from now on.
  reachWorld(i) {
    if (this.hasWorld(i) || !WORLDS[i]) return;
    this.worldMask |= 1 << WORLDS[i].uid;
    this._markExtra();
  },

  // n perfect landings in a row: true when that has never been done before
  combo(n) {
    if (n <= this.comboBest) return false;
    this.comboBest = n;
    this._markExtra();
    return true;
  },
  _markExtra() { this._touched = !this.loaded; this._markDirty(); },
  _markDirty() {
    this._dirty = true;
    this._schedule(YT.inEnv ? SAVE_DEBOUNCE_MS : 0);
  },

  _schedule(ms) {
    if (!this.loaded) return; // flushed by _merge once the load lands
    clearTimeout(this._timer);
    this._timer = setTimeout(() => this.flush(), ms);
  },

  _record() {
    return {
      v: SAVE_VERSION, best: this.best,
      daily: { d: this.dailyDay, b: this.dailyBestRaw },
      streak: { l: this.streakLast, n: this.streakN },
      skin: this.skinIdx,
      worlds: this.worldMask,
      egg: this.eggIdx,
      nests: this.nests,
      goals: { d: this.goalDay, p: this.goalProg },
      bird: this.birdPick, kf: this.keptFriends,
      nest: this.nestIdx,
      seen: { b: this.seenBirds, e: this.seenEggs, n: this.seenNests },
      wn: Array.from(this.worldNests, (n) => n || 0),
      gd: this.goalsDone, sb: this.streakBest, cb: this.comboBest, my: this.mystery,
      jl: Array.from(this.journey, (m) => m || 0),
      jm: Array.from(this.oldJourney, (m) => m || 0),
      fb: this.featherBest,
      jx: [this.failLevel, this.fails],
      cl: this.climb,
      sc: Array.from(this.scenes, (m) => m || 0),
    };
  },

  // Persist now (game over, onPause). withScore: also report to YouTube once the save is confirmed.
  async flush(withScore = false) {
    clearTimeout(this._timer);
    if (withScore) this._wantScore = true;
    if (!this.loaded) return false;
    if (this._dirty && !this._saving) {
      this._saving = true;
      this._dirty = false;                   // anything changed while the write is in flight re-marks it
      const rec = this._record();
      let ok = true;
      if (YT.inEnv) ok = await YT.saveData(rec);
      else storageSet(STORAGE_KEY, JSON.stringify(rec));
      this._saving = false;
      if (ok) {
        this._failures = 0;
        this._saved = Math.max(this._saved, rec.best);
        if (this._dirty) this._schedule(0);  // changed during the write
      } else {
        this._dirty = true;
        this._failures++;
        this._schedule(Math.min(60000, 5000 * this._failures));
      }
    }
    // Asked for while a write was still in flight? Whichever flush finds everything stored reports it.
    if (this._wantScore && !this._dirty && !this._saving) {
      this._wantScore = false;
      const best = this._saved;
      if (YT.inEnv && best > this._sent && await YT.sendScore(best)) this._sent = best;
    }
    return !this._dirty;
  },
};
