// Thin guard around the YouTube Playables SDK (window.ytgame).
// Gated on IN_PLAYABLES_ENV: the api script also loads outside YouTube, but its
// promises never resolve there — so every call must truly no-op in preview.
const env = () => (typeof window !== 'undefined' && window.ytgame && window.ytgame.IN_PLAYABLES_ENV) ? window.ytgame : null;
const withTimeout = (p, ms) => Promise.race([p, new Promise((res) => setTimeout(() => res(null), ms))]);
// IN_PLAYABLES_ENV can read true in embedded non-YouTube hosts where SDK promises
// never settle. `responsive` flips true only after a real SDK round-trip succeeds.
let responsive = false;
export const YT = {
  get inEnv() { return !!env(); },
  firstFrameReady() { try { env()?.game.firstFrameReady(); } catch (e) {} },
  gameReady() { try { env()?.game.gameReady(); } catch (e) {} },
  isAudioEnabled() { try { const e = env(); return e ? e.system.isAudioEnabled() : true; } catch (e) { return true; } },
  onAudioEnabledChange(cb) { try { env()?.system.onAudioEnabledChange(cb); } catch (e) {} },
  onPause(cb) { try { env()?.system.onPause(cb); } catch (e) {} },
  onResume(cb) { try { env()?.system.onResume(cb); } catch (e) {} },
  async saveData(obj) { try { await env()?.game.saveData(JSON.stringify(obj)); } catch (e) {} },
  async loadData() {
    const e = env();
    if (!e) return null;
    try {
      // Never let a slow/hung SDK block boot. A settled call proves the SDK is live.
      const s = await withTimeout(e.game.loadData().then((v) => { responsive = true; return v ?? ''; }), 1500);
      if (s === null) return null;
      return s ? JSON.parse(s) : null;
    } catch (err) { responsive = true; return null; } // a rejection still proves liveness
  },
  sendScore(value) { try { env()?.engagement.sendScore({ value }); } catch (e) {} },
  // Ads — always check adsAvailable first (placements roll out by region/platform).
  get adsAvailable() { const e = env(); return !!(e && e.ads && responsive); },
  async interstitial() {
    const e = env();
    if (!e || !e.ads || !responsive) return false;
    try { return (await withTimeout(e.ads.requestInterstitialAd().then(() => true), 10000)) === true; }
    catch (err) { return false; }
  },
  async rewarded(id) {
    const e = env();
    if (!e || !e.ads || !responsive) return false;
    try { return (await withTimeout(e.ads.requestRewardedAd(id), 10000)) === true; }
    catch (err) { return false; }
  },
};
