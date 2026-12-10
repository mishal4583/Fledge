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
// localStorage is not guaranteed in the Playables sandbox — always go through these.
export const storageGet = (k) => { try { return window.localStorage ? window.localStorage.getItem(k) : null; } catch (e) { return null; } };
export const storageSet = (k, v) => { try { if (window.localStorage) window.localStorage.setItem(k, v); } catch (e) {} };
