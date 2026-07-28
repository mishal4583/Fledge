export const GAME_W = 720;
export const GAME_H = 1280;
export const GRAVITY = 1500;
export const FONT = '"Baloo 2", "Trebuchet MS", sans-serif';
export const STORAGE_KEY = 'nesthop_best_v1';
// localStorage is not guaranteed in the Playables sandbox — always go through these.
export const storageGet = (k) => { try { return window.localStorage ? window.localStorage.getItem(k) : null; } catch (e) { return null; } };
export const storageSet = (k, v) => { try { if (window.localStorage) window.localStorage.setItem(k, v); } catch (e) {} };
