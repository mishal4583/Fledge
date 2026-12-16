export const GAME_W = 720;
export const GAME_H = 1280;
export const GRAVITY = 1500;
export const FONT = '"Baloo 2", "Trebuchet MS", sans-serif';
// Dev-preview fallback key only (cloud save is the sole save mechanism inside Playables).
// Name kept as-is so existing preview saves keep working.
export const STORAGE_KEY = 'nesthop_best_v1';
// Pause button hit area, shared by UIScene (the button) and GameScene (ignores presses on it).
export const PAUSE_BTN = { x: GAME_W - 66, y: 168, size: 100 };
export const REWARD_SECOND_CHANCE = 'fledge-second-chance-v1';
// Cosmetic egg colours, unlocked by reaching a best score (no currency, nothing to buy).
export const SKINS = [
  { name: 'CREAM', tint: 0xffffff, at: 0 },
  { name: 'PEACH', tint: 0xffc9b0, at: 15 },
  { name: 'MINT', tint: 0xb6ecc8, at: 30 },
  { name: 'SKY', tint: 0xb4d8ff, at: 50 },
  { name: 'LILAC', tint: 0xd6c2ff, at: 80 },
  { name: 'ROSE', tint: 0xffb3cf, at: 120 },
];
// A run is split into stages of this many landed nests; each stage change brings something new.
export const STAGE_NESTS = 8;
export const STAGE_BONUS = 5;
// The bird collection: nests landed across ALL runs hatch these, so even a short run is progress.
export const BIRDS = [
  { name: 'ROBIN', at: 5, body: '#8a6a55', belly: '#e8825a', crest: 0 },
  { name: 'BLUEBIRD', at: 15, body: '#5b8fd6', belly: '#f3d7b0', crest: 0 },
  { name: 'CANARY', at: 30, body: '#f2cd3c', belly: '#fff0a8', crest: 1 },
  { name: 'SPARROW', at: 50, body: '#a3825a', belly: '#e9dcc4', crest: 0 },
  { name: 'CARDINAL', at: 75, body: '#d6453d', belly: '#ec7a66', crest: 2 },
  { name: 'FINCH', at: 105, body: '#7fae4c', belly: '#dcea9c', crest: 1 },
  { name: 'PUFFIN', at: 140, body: '#2f3440', belly: '#f4f2ec', crest: 0 },
  { name: 'KINGFISHER', at: 180, body: '#1f97a8', belly: '#f0a04a', crest: 2 },
  { name: 'FLAMINGO', at: 230, body: '#f08aae', belly: '#ffc6d8', crest: 1 },
  { name: 'JAY', at: 290, body: '#4667c4', belly: '#dfe6f7', crest: 2 },
  { name: 'PEACOCK', at: 360, body: '#2a7f8f', belly: '#55b77a', crest: 3 },
  { name: 'PHOENIX', at: 450, body: '#f0662c', belly: '#ffd25a', crest: 3 },
];
// Small deterministic RNG so the daily run is the same course for everyone.
export const mulberry32 = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
// localStorage is not guaranteed in the Playables sandbox — always go through these.
export const storageGet = (k) => { try { return window.localStorage ? window.localStorage.getItem(k) : null; } catch (e) { return null; } };
export const storageSet = (k, v) => { try { if (window.localStorage) window.localStorage.setItem(k, v); } catch (e) {} };
