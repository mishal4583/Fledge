import { STORAGE_KEY, storageGet, storageSet } from './Constants.js';
import { YT } from './YTSdk.js';

// Single owner of the player's best score and its persistence.
//
// Playables rules this enforces:
//  - saveData is never called before loadData has completed successfully (otherwise the SDK rejects it,
//    and a blind overwrite could destroy a better saved score). Boot only waits a short soft cap for the
//    load; if it lands late it is merged (max) into the live best and then saved if we are ahead.
//  - the best score sent with sendScore always equals the best that was actually saved.
//  - any earlier save format loads without error (bare number, {best}, garbage -> 0).
//  - outside YouTube (dev preview) localStorage stands in; inside it is never touched.
const SAVE_VERSION = 1;
const SAVE_DEBOUNCE_MS = 1500;
const RETRY_DELAYS = [0, 2000, 5000, 10000, 20000, 30000];

const clean = (n) => { n = Math.floor(Number(n)); return Number.isFinite(n) && n > 0 ? Math.min(n, Number.MAX_SAFE_INTEGER) : 0; };
export const parseBest = (raw) => {
  if (raw === null || raw === undefined || raw === '') return 0;
  try {
    const o = typeof raw === 'string' ? JSON.parse(raw) : raw;
    return typeof o === 'object' && o !== null ? clean(o.best) : clean(o);
  } catch (e) { return 0; }
};
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));

export const Save = {
  best: 0,
  loaded: false,      // true once the stored value has been read (cloud: loadData succeeded)
  _dirty: false,      // best is ahead of what is stored
  _saved: 0,          // best value known to be stored
  _sent: 0,           // best value already reported with sendScore
  _saving: false,
  _failures: 0,
  _timer: null,
  _initP: null,
  _listeners: [],

  onChange(cb) { this._listeners.push(cb); },
  _notify() { this._listeners.slice().forEach((cb) => { try { cb(this.best); } catch (e) {} }); },

  // Resolves when the save is loaded OR after softCapMs (so a slow SDK can't hold up the menu).
  init(softCapMs = 1500) {
    if (this._initP) return this._initP;
    if (!YT.inEnv) {
      this._merge(parseBest(storageGet(STORAGE_KEY)));
      return (this._initP = Promise.resolve());
    }
    return (this._initP = Promise.race([this._loadWithRetry(), sleep(softCapMs)]));
  },

  async _loadWithRetry() {
    for (const d of RETRY_DELAYS) {
      if (d) await sleep(d);
      const r = await YT.loadData();
      if (r.ok) { this._merge(parseBest(r.data)); return; }
    }
  },

  _merge(stored) {
    this.loaded = true;
    this._saved = stored; // _sent stays 0: the first game over re-reports the stored best, keeping it in sync
    if (stored > this.best) { this.best = stored; this._notify(); }
    // The player may already have beaten the stored best while the load was in flight — only then is a write owed.
    this._dirty = this.best > stored;
    if (this._dirty) this._schedule(0);
  },

  // Returns true when `score` is a new personal best.
  submit(score) {
    score = clean(score);
    if (score <= this.best) return false;
    this.best = score;
    this._dirty = true;
    this._notify();
    this._schedule(YT.inEnv ? SAVE_DEBOUNCE_MS : 0);
    return true;
  },

  _schedule(ms) {
    if (!this.loaded) return; // flushed by _merge once the load lands
    clearTimeout(this._timer);
    this._timer = setTimeout(() => this.flush(), ms);
  },

  // Persist now (game over, onPause). withScore: also report to YouTube once the save is confirmed.
  async flush(withScore = false) {
    clearTimeout(this._timer);
    if (!this.loaded) return false;
    if (this._dirty && !this._saving) {
      this._saving = true;
      const val = this.best;
      let ok = true;
      if (YT.inEnv) ok = await YT.saveData({ v: SAVE_VERSION, best: val });
      else storageSet(STORAGE_KEY, String(val));
      this._saving = false;
      if (ok) {
        this._failures = 0;
        this._saved = Math.max(this._saved, val);
        if (this.best === val) this._dirty = false; else this._schedule(0);
      } else {
        this._failures++;
        this._schedule(Math.min(60000, 5000 * this._failures));
      }
    }
    if (withScore && YT.inEnv && !this._dirty && this._saved > this._sent) {
      if (await YT.sendScore(this._saved)) this._sent = this._saved;
    }
    return !this._dirty;
  },
};
