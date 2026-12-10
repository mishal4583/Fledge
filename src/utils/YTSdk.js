// Thin guard around the YouTube Playables SDK (window.ytgame).
// Gated on IN_PLAYABLES_ENV: the api script also loads outside YouTube, but its
// promises never resolve there — so every call must truly no-op in preview.
const env = () => (typeof window !== 'undefined' && window.ytgame && window.ytgame.IN_PLAYABLES_ENV) ? window.ytgame : null;
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
const safe = (fn, ...a) => { try { fn(...a); } catch (e) { /* a listener must never break the SDK callback */ } };

// IN_PLAYABLES_ENV can read true in embedded non-YouTube hosts where SDK promises
// never settle. `responsive` flips true only after a real SDK round-trip succeeds.
let responsive = false;
let firstFrameSent = false;
let gameReadySent = false;

// ---- pause / resume --------------------------------------------------------
// The SDK's onPause/onResume are the ONLY pause signals (no Page Visibility API). They are
// registered once here and fanned out, so several modules can listen without clobbering
// one another. `paused` mirrors the SDK state.
let paused = false;
let pauseCount = 0;
const pauseCbs = [];
const resumeCbs = [];
const audioCbs = [];
const hookSdk = () => {
  const e = env();
  if (!e) return;
  try { e.system.onPause(() => { paused = true; pauseCount++; pauseCbs.slice().forEach((cb) => safe(cb)); }); } catch (err) {}
  try { e.system.onResume(() => { paused = false; resumeCbs.slice().forEach((cb) => safe(cb)); }); } catch (err) {}
  try { e.system.onAudioEnabledChange((on) => audioCbs.slice().forEach((cb) => safe(cb, on))); } catch (err) {}
};

// ---- ads -------------------------------------------------------------------
// An ad request resolves only once the ad is over, and a rewarded ad can run 30 s+, so a short
// blanket timeout would hand control back (and un-freeze the game) *during* the ad.
// Instead: give up quickly only if the ad never actually appeared (the SDK never fired
// onPause), and otherwise wait for it to finish, with a generous hard ceiling.
const AD_NEVER_SHOWN_MS = 8000;
const AD_HARD_CEILING_MS = 180000;
const runAd = (request) => new Promise((resolve) => {
  const t0 = Date.now();
  const pausesAtStart = pauseCount;
  let done = false;
  const finish = (v) => { if (done) return; done = true; clearInterval(iv); resolve(v); };
  const iv = setInterval(() => {
    const el = Date.now() - t0;
    const shown = paused || pauseCount !== pausesAtStart;
    if ((!shown && el > AD_NEVER_SHOWN_MS) || el > AD_HARD_CEILING_MS) finish(null);
  }, 500);
  let p;
  try { p = request(); } catch (err) { finish(null); return; }
  Promise.resolve(p).then((v) => { responsive = true; finish(v); }, () => finish(null));
});

let lastLog = 0;

export const YT = {
  get inEnv() { return !!env(); },
  get paused() { return paused; },

  // firstFrameReady: the loading screen is on screen. gameReady: the menu is interactable.
  // gameReady is never allowed to precede firstFrameReady.
  firstFrameReady() {
    if (firstFrameSent) return;
    firstFrameSent = true;
    try { env()?.game.firstFrameReady(); } catch (e) {}
  },
  gameReady() {
    this.firstFrameReady();
    if (gameReadySent) return;
    gameReadySent = true;
    try { env()?.game.gameReady(); } catch (e) {}
  },

  isAudioEnabled() { try { const e = env(); return e ? e.system.isAudioEnabled() : true; } catch (e) { return true; } },
  onAudioEnabledChange(cb) { audioCbs.push(cb); },
  onPause(cb) { pauseCbs.push(cb); },
  onResume(cb) { resumeCbs.push(cb); },

  // Resolves as soon as the SDK reports resume, or false after `ms` if it never does.
  async waitForResume(ms) {
    const t0 = Date.now();
    while (paused && Date.now() - t0 < ms) await sleep(50);
    return !paused;
  },
  // Last-resort for an SDK that never delivers onResume after an ad closed: run the very same
  // resume path the SDK would have. Only ever called after the ad request itself has settled.
  forceResume() {
    if (!paused) return;
    paused = false;
    resumeCbs.slice().forEach((cb) => safe(cb));
  },

  // ---- cloud save: raw transport. Policy (ordering, retries) lives in SaveStore. ----
  // Resolves { ok:true, data:string } once the SDK answers, { ok:false } on rejection/timeout.
  async loadData(timeoutMs = 10000) {
    const e = env();
    if (!e) return { ok: false };
    try {
      const data = await Promise.race([e.game.loadData(), sleep(timeoutMs).then(() => { throw new Error('loadData timeout'); })]);
      responsive = true;
      return { ok: true, data: data ?? '' };
    } catch (err) {
      return { ok: false };
    }
  },
  async saveData(obj) {
    const e = env();
    if (!e) return false;
    try {
      const str = JSON.stringify(obj);
      if (typeof str.isWellFormed === 'function' && !str.isWellFormed()) return false;
      await e.game.saveData(str);
      responsive = true;
      return true;
    } catch (err) { return false; }
  },
  async sendScore(value) {
    const e = env();
    if (!e) return false;
    const v = Math.floor(Number(value));
    if (!Number.isFinite(v) || v < 0 || v > Number.MAX_SAFE_INTEGER) return false;
    try { await e.engagement.sendScore({ value: v }); return true; } catch (err) { return false; }
  },

  // ytgame.health is best-effort and rate-limited by the SDK; keep our own floor as well.
  logError() { const n = Date.now(); if (n - lastLog < 2000) return; lastLog = n; try { env()?.health.logError(); } catch (e) {} },
  logWarning() { const n = Date.now(); if (n - lastLog < 2000) return; lastLog = n; try { env()?.health.logWarning(); } catch (e) {} },

  // Ads — always check adsAvailable first (placements roll out by region/platform).
  get adsAvailable() { const e = env(); return !!(e && e.ads && responsive); },
  // true = request completed, false = failed or never shown.
  async interstitial() {
    const e = env();
    if (!e || !e.ads || !responsive) return false;
    return (await runAd(() => e.ads.requestInterstitialAd().then(() => true))) === true;
  },
  // true only if the viewer earned the reward.
  async rewarded(id) {
    const e = env();
    if (!e || !e.ads || !responsive) return false;
    return (await runAd(() => e.ads.requestRewardedAd(id))) === true;
  },
};

hookSdk();
if (typeof window !== 'undefined') {
  window.addEventListener('error', () => YT.logError());
  window.addEventListener('unhandledrejection', () => YT.logError());
}
