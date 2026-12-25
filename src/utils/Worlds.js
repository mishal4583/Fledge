// Every world is one record: its pictures, colours, sounds and creature. A run walks through them in
// this order, one per stage; the daily run starts at a different one each day.
// `art` is the texture-key suffix for nests and perches ('' = the shared wicker ones).
// `look` only matters while painted skies are missing (it tints the drawn background).
const look = (overlay, oa, f1, f2, sunA) => ({ overlay, oa, f1, f2, sunA });
const LOOK_DAY = look(0xffffff, 0, 0xffffff, 0xffffff, 1);
const LOOK_WARM = look(0xffb45e, 0.1, 0xe8b878, 0xf4d0a0, 1);
const LOOK_GREY = look(0x6a8698, 0.18, 0x9cb4a4, 0xaec4b4, 0.25);
const LOOK_NIGHT = look(0x2c3c60, 0.3, 0x7890b8, 0x8aa0c4, 0.35);

// vine: its colour on the progress line of the Journey (objects/NestTrail.js)
// uid: the world's number in saves (its egg, its bit in the worlds reached, its levels' ids). Never change or reuse
// one: a new world takes the next free number wherever it goes in the order.
// types: cumulative odds of a [flower, bee, slippery] nest
export const WORLDS = [
  {
    id: 'meadow', uid: 0, name: 'MEADOW', egg: 'egg', art: '', vine: 0x6fa03c, look: LOOK_DAY, windy: 0, types: [0.15, 0.27, 0.27],
    stump: 0xa87a4e, shade: 0xffffff,
    ambient: { tex: 'leaf', turns: true, tints: [0xffffff], count: 12, vx: [-20, 20], vy: [25, 60], spin: 60, sway: 18, scale: [0.6, 1.3], alpha: 0.8 },
    burst: { tex: 'feather', tint: 0xffffff, dust: 0xffffff }, trail: 0xffc45e, halo: null,
    threat: { key: 'owl', kind: 'patrol', rx: 46, ry: 46, flap: true, hint: 'Wait for the owl to pass!' },
    sound: { from: 300, to: 150, wave: 'triangle', pitch: 1, cutoff: 420, gain: 0.018, chirps: true },
  },
  {
    id: 'waterfall', uid: 1, name: 'WATERFALL', egg: 'egg_waterfall', art: 'waterfall', vine: 0x35b4c8, look: LOOK_DAY, windy: 0, types: [0.2, 0.2, 0.2],
    stump: 0x718f68, shade: 0xffffff,
    ambient: { tex: 'dot', tints: [0xffffff, 0xbff2ff], count: 26, vx: [-10, 10], vy: [110, 200], spin: 0, sway: 4, scale: [0.12, 0.3], alpha: 0.85 },
    burst: { tex: 'dot', tint: 0x7fdcff, dust: 0xe8fbff }, trail: 0x6fe0ff, halo: null,
    threat: { key: 'threat_waterfall', kind: 'leap', rx: 38, ry: 48, dive: true, mark: 0xbff2ff, hint: 'Throw between the leaping fish!' },
    sound: { from: 1400, to: 400, wave: 'sine', pitch: 1, cutoff: 1500, gain: 0.03, chirps: true },
  },
  {
    id: 'desert', uid: 2, name: 'DESERT', egg: 'egg_desert', art: 'desert', vine: 0xd9a03a, look: LOOK_WARM, windy: 0.15, types: [0, 0, 0],
    stump: 0xd28d60, shade: 0xffffff,
    ambient: { tex: 'dot', tints: [0xfff0c0, 0xd9a860], count: 34, vx: [90, 220], vy: [-14, 22], spin: 0, sway: 10, scale: [0.12, 0.3], alpha: 0.8 },
    burst: { tex: 'dot', tint: 0xe2ae62, dust: 0xffe0a0 }, trail: 0xffd27a, halo: null,
    threat: { key: 'threat_desert', kind: 'patrol', rx: 54, ry: 36, flap: true, hint: 'Wait for the vulture to pass!' },
    sound: { from: 2200, to: 700, wave: 'triangle', pitch: 0.75, cutoff: 700, gain: 0.022, chirps: false },
  },
  {
    id: 'ice', uid: 3, name: 'ICE LAND', egg: 'egg_ice', art: 'ice', vine: 0x5fb0ea, look: LOOK_GREY, windy: 0.2, types: [0, 0, 0.45],
    stump: 0xa9d3f2, shade: 0xffffff,
    ambient: { tex: 'fx_flake', late: 'dot', lateSize: 0.4, tints: [0xffffff, 0xeaf6ff], count: 12, vx: [-14, 14], vy: [48, 78], spin: 34, sway: 30, scale: [0.7, 1.05], alpha: 0.9 },
    burst: { tex: 'shard', tint: 0xbfeaff, dust: 0xffffff }, trail: 0xbfeaff, halo: null,
    threat: { key: 'threat_ice', kind: 'drop', rx: 28, ry: 58, hint: 'Icicles! Throw after it falls.' },
    sound: { from: 3200, to: 2200, wave: 'sine', pitch: 2, cutoff: 900, gain: 0.016, chirps: false },
  },
  {
    id: 'volcano', uid: 4, name: 'VOLCANO', egg: 'egg_volcano', art: 'volcano', vine: 0xf0652a, look: LOOK_WARM, windy: 0, types: [0, 0, 0],
    stump: 0x5c4752, shade: 0xffffff,
    ambient: { tex: 'dot', tints: [0xff8a2a, 0xffc24a, 0xff5a1f], count: 30, vx: [-20, 20], vy: [-110, -40], spin: 0, sway: 16, scale: [0.12, 0.34], alpha: 0.95 },
    burst: { tex: 'dot', tint: 0xff6a1f, dust: 0xffc24a }, trail: 0xff6a1f, halo: 0xff7a2a,
    threat: { key: 'threat_volcano', kind: 'leap', rx: 42, ry: 42, mark: 0xff8a2a, hint: 'Fire sprites leap from below!' },
    sound: { from: 180, to: 70, wave: 'triangle', pitch: 0.5, cutoff: 190, gain: 0.05, chirps: false },
  },
  {
    id: 'autumn', uid: 5, name: 'AUTUMN', egg: 'egg_autumn', art: 'autumn', vine: 0xe8862a, look: LOOK_WARM, windy: 0.12, types: [0.15, 0.27, 0.27],
    stump: 0x9a6038, shade: 0xffffff,
    ambient: { tex: ['fx_leaf0', 'fx_leaf1', 'fx_leaf2'], late: 'leaf_pale', turns: true, tints: [0xff9a3c, 0xe8562c, 0xffc24a, 0xd8402a], count: 8, vx: [-26, 26], vy: [44, 72], spin: 70, sway: 44, scale: [0.95, 1.4], alpha: 0.95 },
    burst: { tex: 'leaf_pale', tint: 0xff8a2c, dust: 0xffd27a }, trail: 0xff9a3c, halo: null,
    threat: { key: 'threat_autumn', kind: 'patrol', rx: 46, ry: 40, flap: true, hint: 'Wait for the crow to pass!' },
    sound: { from: 1100, to: 500, wave: 'triangle', pitch: 0.9, cutoff: 600, gain: 0.022, chirps: true },
  },
  {
    id: 'rain', uid: 6, name: 'STORM', egg: 'egg_rain', art: 'rain', vine: 0x8a7cd6, look: LOOK_GREY, windy: 0.18, rain: true, types: [0, 0, 0],
    stump: 0x78827c, shade: 0xffffff,
    ambient: { tex: 'leaf_pale', turns: true, tints: [0x9cc090], count: 5, vx: [-60, -20], vy: [60, 110], spin: 160, sway: 30, scale: [0.6, 1], alpha: 0.8 },
    burst: { tex: 'dot', tint: 0x9cc8ee, dust: 0xdfeaff }, trail: 0xfff06a, halo: 0xe8f0ff,
    threat: { key: 'threat_rain', kind: 'patrol', rx: 50, ry: 36, hint: 'Let the storm cloud drift by!' },
    sound: { from: 900, to: 1600, wave: 'sine', pitch: 1, cutoff: 2400, gain: 0.035, chirps: false },
  },
  {
    id: 'night', uid: 7, name: 'MAGIC FOREST', egg: 'egg_night', art: 'night', vine: 0xb084f2, look: LOOK_NIGHT, windy: 0, fireflies: true, types: [0, 0, 0],
    stump: 0x4d568c, shade: 0xffffff,
    ambient: { tex: 'dot', tints: [0x9ff5e0, 0xffc4f0, 0xffe9a8, 0xbfd0ff], count: 34, vx: [-12, 12], vy: [-46, -14], spin: 0, sway: 22, scale: [0.12, 0.34], alpha: 0.9 },
    burst: { tex: 'star', tint: 0xffe9a8, dust: 0xcbb8ff }, trail: 0xc8a8ff, halo: 0xbfa8ff,
    threat: { key: 'threat_night', kind: 'patrol', rx: 52, ry: 34, flap: true, hint: 'Wait for the bat to pass!' },
    sound: { from: 300, to: 150, wave: 'sine', pitch: 1.5, cutoff: 320, gain: 0.014, chirps: false },
  },
];

// the world (its index in WORLDS) with this uid, or -1
export const worldOfUid = (uid) => WORLDS.findIndex((w) => w.uid === uid);
export const worldIndexAt = (start, stage) => (start + stage) % WORLDS.length;
export const dailyStartWorld = (day) => day % WORLDS.length;
// Art is optional: fall back to the meadow picture (or the drawn stand-in) until a file exists.
// An egg shown large: its big picture once that has arrived. tall: the height of the egg's small picture on screen.
export function bigEgg(scene, x, y, key, tall) {
  const t = scene.textures, k = t.exists(key) ? key : 'egg', img = scene.add.image(x, y, t.exists(k + '_big') ? k + '_big' : k);
  return img.setScale(tall / img.height);
}
export const pickTex = (textures, key, fallback) => (textures.exists(key) ? key : fallback);
