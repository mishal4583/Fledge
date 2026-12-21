// The story scenes: short, wordless, first time only and always skippable (see CINEMATIC-PLAN.md). Each is a list
// of shots for StoryScene: a painted backdrop the camera glides across, cut-out characters moved on top of it, a
// few effects, a thought bubble and a title.
//
// A shot:
//   bg     the backdrop: the first of these that has loaded (none: the shot is left out); bgWide: on a wide screen
//          (only the middle third of a 2048 wide backdrop shows on a phone: the action stays inside x 0.38 - 0.62)
//   ms     how long it lasts
//   cam    [from, to], each [x, y, zoom]: the middle of what is seen, as parts of the backdrop (0..1)
//   column the backdrop is tall: on a wide screen it is not stretched to the full width
//   cast   who is in it (positions and sizes as parts of the backdrop, sizes of its height), drawn in this order:
//            { k: [keys], x, y, h, flip, at: shown from, to: [x, y, ms, ease, delay], swap: [ms, keys], fade: [ms, alpha],
//              act, loot, glow: ms, trail }
//          act: bob, hop, sob, shake, laugh, tumble, peek, sway, spin
//          loot: the stolen egg (and friend) in his cage, drawn while he has his carrying picture; inside: in this cage
//   fx     world weather and effects: rain, snow, embers, leaves, dust, mist, fireflies, motes, wind, speed, dark,
//          light, vignette
//   flash, shake  at these ms;   sound  [[ms, name], ...] (AudioManager)
//   think  { x, y, icons: [[keys, tall, dx, dy]], at, ms }   title  words of the title (no other words anywhere)
import { WORLDS } from './Worlds.js';
import { villainOf } from './Villains.js';
import { PER_WORLD } from './Levels.js';
import { Save } from './SaveStore.js';
import { friendOf, friendsFreed } from './Story.js';

const LAST = WORLDS.length - 1, HALF = PER_WORLD / 2;
const first = (w) => w * PER_WORLD;

// Every scene, in story order. `n` is where it is kept in the save: never renumber.
//   before: plays when this level is started, the first time    won: when it is won, before the family scene
//   end: after the family scene of the very last level
export const SCENES = [{ id: 'open', n: 0, world: 0, before: 0, title: 'FLEDGE' }];
WORLDS.forEach((w, i) => {
  const b = i * 5;
  if (i > 0) SCENES.push({ id: 'way' + (i - 1), n: 5 + (i - 1) * 5, world: i - 1, before: first(i), title: 'THE WAY AHEAD' });
  SCENES.push({ id: 'thief' + i, n: b + 1, world: i, before: i === 0 ? 1 : first(i), title: i === LAST ? 'THE DARK' : 'THE THIEF' });
  SCENES.push({ id: 'other' + i, n: b + 2, world: i, before: first(i) + HALF, title: i === LAST ? 'STOLEN LIGHT' : 'THE OTHER EGG' });
  SCENES.push({ id: 'showdown' + i, n: b + 3, world: i, before: first(i) + PER_WORLD - 1, title: 'SHOWDOWN' });
  SCENES.push({ id: 'beaten' + i, n: b + 4, world: i, won: first(i) + PER_WORLD - 1, title: i === LAST ? 'THE MASK FALLS' : 'BEATEN!' });
});
SCENES.push({ id: 'end', n: 41, world: LAST, end: first(LAST) + PER_WORLD - 1, title: 'THE END' });
// (the scenes of a world, for the storybook: its way ahead is its last)
export const scenesOf = (w) => SCENES.filter((s) => s.world === w);
export const sceneById = (id) => SCENES.find((s) => s.id === id);

// The level the scene comes at: once that is won, the scene counts as seen, so the storybook has it too.
const levelOf = (s) => s.before ?? s.won ?? s.end;
export const unlocked = (s) => Save.sceneSeen(s.n) || Save.levelDone(levelOf(s));
// The scenes to play at level i now: `kind` is before, won or end. Ask before the level is saved as won.
export const due = (kind, i) => SCENES.filter((s) => s[kind] === i && !Save.sceneSeen(s.n) && !Save.levelDone(i)).map((s) => s.id);

// ---- the shots ----

const at = (w) => WORLDS[w].id;
const WEATHER = { meadow: 'fireflies', waterfall: 'mist', desert: 'dust', ice: 'snow', volcano: 'embers', autumn: 'leaves', rain: 'rain', night: 'motes' };
// a family's pictures: the second family's (*_b) fall back to the first's, the crying parent to the sitting one
const fam = (w, second) => at(w) + (second && w !== LAST ? '_b' : '');
const pics = (kind, w, second, ...more) => [kind + fam(w, second), kind + at(w), ...more];
const parent = (w, second) => pics('parent_', w, second, 'bird5');
const cry = (w, second) => ['cry_' + fam(w, second), 'cry_' + at(w), ...parent(w, second)];
const lost = (w, second) => pics('lost_', w, second, 'lost_meadow', 'egg_big');
const fly = (w, second) => [...pics('fly_', w, second), ...parent(w, second)];
const nestBg = (w) => ['cin_nest_' + at(w), 'bgw_' + at(w), 'bg_' + at(w)];
const lairBg = (w) => ['cin_lair_' + at(w), 'bgw_' + at(w), 'bg_' + at(w)];
const pose = (w, p) => { const id = villainOf(w).id; return [id + '_' + p, id + '_win', id + '_fly']; };
const egg = (mood) => ({ brave: ['act_brave', 'egg'], sad: ['act_sad', 'eggScared', 'egg'], gasp: ['act_gasp', 'eggWow', 'egg'] }[mood]);
const ANGRY = 'st_angry', HEART = 'heart';

// The thief's catch: in his cage (the one in his carrying picture, or one hung under him), with a friend in it too.
function loot(w, second, friend = null) {
  const v = villainOf(w);
  return { egg: lost(w, second), friend: friend ? [friend.id + '_sad', 'bird' + friend.i] : null, holder: v.small ? 'cage' : v.holder };
}

function thief(w) {
  const v = villainOf(w), f = friendOf(w), last = w === LAST, sky = WEATHER[at(w)];
  return [
    { // all is well at the nest
      bg: nestBg(w), ms: 2300, cam: [[0.5, 0.48, 1.25], [0.5, 0.5, 1.1]], fx: [sky], title: last ? 'THE DARK' : 'THE THIEF',
      cast: [
        { k: parent(w), x: 0.43, y: 0.47, h: 0.17, act: 'bob' },
        { k: parent(w), x: 0.58, y: 0.47, h: 0.155, flip: true, act: 'bob' },
        { k: lost(w), x: 0.505, y: 0.515, h: 0.075 },
        { k: egg('gasp'), x: 0.4, y: 0.72, h: 0.11, act: 'peek' },
      ],
    },
    { // he swoops in and takes it
      bg: nestBg(w), ms: 2400, cam: [[0.5, 0.42, 1.15], [0.5, 0.45, 1.0]], fx: [sky, 'dark'], shake: [700], flash: [700],
      sound: [[200, 'whoosh'], [700, 'danger']],
      cast: [
        { k: cry(w), x: 0.41, y: 0.49, h: 0.17, at: 700, act: 'sob' },
        { k: cry(w), x: 0.6, y: 0.49, h: 0.155, flip: true, at: 700, act: 'sob' },
        { k: lost(w), x: 0.505, y: 0.515, h: 0.075, to: [0.56, 0.36, 300, 'Quad.easeIn', 650], fade: [900, 0] },
        { k: pose(w, 'lunge'), x: 0.8, y: -0.25, h: 0.42, to: [0.54, 0.3, 700, 'Quad.easeOut'], swap: [1000, pose(w, 'carry')], loot: loot(w, false, f), act: 'laugh' },
      ],
    },
    { // off he goes, laughing; the parents are left crying; our egg has seen it all
      bg: nestBg(w), ms: 2600, cam: [[0.5, 0.5, 1.0], [0.47, 0.56, 1.12]], fx: [sky, 'dark'], sound: [[300, 'danger']],
      cast: [
        { k: cry(w), x: 0.43, y: 0.47, h: 0.17, act: 'sob' },
        { k: cry(w), x: 0.58, y: 0.47, h: 0.155, flip: true, act: 'sob' },
        { k: pose(w, 'carry'), x: 0.54, y: 0.3, h: 0.42, to: [0.72, -0.35, 2500, 'Sine.easeIn'], loot: loot(w, false, f), act: 'laugh' },
        { k: egg('sad'), x: 0.4, y: 0.8, h: 0.13, swap: [1300, egg('brave')], act: 'peek' },
      ],
      think: { x: 0.47, y: 0.6, at: 1400, ms: 1100, icons: [[['cage'], 96, -16, 0], [[ANGRY], 60, 44, -34]] },
    },
  ];
}

function other(w) {
  const v = villainOf(w), sky = WEATHER[at(w)];
  if (w === LAST) { // the friends sit round the last lights, and he swallows them
    const friends = friendsFreed();
    return [
      {
        bg: nestBg(w), ms: 2400, cam: [[0.5, 0.5, 1.05], [0.5, 0.5, 1.15]], fx: ['motes', 'fireflies'], title: 'STOLEN LIGHT',
        cast: [
          ...friends.map((f, k) => ({ k: [f.id + '_sit', 'bird' + f.i], x: 0.4 + (k * 0.2) / Math.max(1, friends.length - 1), y: 0.5 + (k % 2) * 0.05, h: 0.1, flip: k % 2 === 1, act: 'bob' })),
          { k: egg('brave'), x: 0.5, y: 0.53, h: 0.12 },
        ],
      },
      {
        bg: nestBg(w), ms: 2600, cam: [[0.5, 0.4, 1.0], [0.5, 0.45, 1.1]], fx: ['dark', 'vignette'], shake: [900], sound: [[300, 'whoosh'], [900, 'thunder']],
        cast: [
          ...friends.map((f, k) => ({ k: [f.id + '_sad', f.id + '_sit', 'bird' + f.i], x: 0.4 + (k * 0.2) / Math.max(1, friends.length - 1), y: 0.5 + (k % 2) * 0.05, h: 0.1, flip: k % 2 === 1, act: 'shake' })),
          { k: egg('gasp'), x: 0.5, y: 0.53, h: 0.12, swap: [1600, egg('brave')] },
          { k: pose(w, 'carry'), x: 0.5, y: -0.3, h: 0.5, to: [0.5, 0.22, 900, 'Quad.easeOut'], act: 'laugh' },
        ],
        think: { x: 0.6, y: 0.38, at: 1700, ms: 900, icons: [[[ANGRY], 70, 0, 0]] },
      },
    ];
  }
  return [
    { // the other family comes home to its nest
      bg: nestBg(w), ms: 2200, cam: [[0.5, 0.5, 1.0], [0.5, 0.52, 1.2]], fx: [sky], title: 'THE OTHER EGG',
      cast: [
        { k: fly(w, true), x: 0.1, y: 0.15, h: 0.15, to: [0.43, 0.47, 1500, 'Sine.easeOut'], swap: [1500, parent(w, true)] },
        { k: fly(w, true), x: 0.95, y: 0.1, h: 0.14, flip: true, to: [0.58, 0.47, 1600, 'Sine.easeOut'], swap: [1600, parent(w, true)] },
      ],
    },
    { // and finds it empty
      bg: nestBg(w), ms: 2000, cam: [[0.5, 0.5, 1.25], [0.5, 0.5, 1.3]], fx: [sky, 'dark'], sound: [[400, 'fail']],
      cast: [
        { k: cry(w, true), x: 0.43, y: 0.47, h: 0.17, act: 'sob' },
        { k: cry(w, true), x: 0.58, y: 0.47, h: 0.155, flip: true, act: 'sob' },
      ],
      think: { x: 0.56, y: 0.3, at: 300, ms: 1500, icons: [[lost(w, true), 70, 0, 0], [['st_ask'], 54, 52, -30]] },
    },
    { // he has it, and laughs; our egg's mark gives a flash
      bg: nestBg(w), ms: 2600, cam: [[0.5, 0.45, 1.0], [0.52, 0.42, 1.05]], fx: [sky, 'dark'], flash: [1700], sound: [[200, 'danger'], [1700, 'golden']],
      cast: [
        { k: pose(w, 'carry'), x: 0.53, y: 0.32, h: 0.42, to: [0.7, -0.35, 2500, 'Sine.easeIn'], loot: loot(w, true), act: 'laugh' },
        { k: egg('gasp'), x: 0.42, y: 0.8, h: 0.14, swap: [1500, egg('brave')], act: 'peek', glow: 1700 },
      ],
    },
  ];
}

function showdown(w) {
  const v = villainOf(w), sky = WEATHER[at(w)];
  const hung = w === LAST ? [] : [{ k: [v.holder], x: 0.62, y: 0.24, h: 0.15, act: 'sway', loot: { egg: lost(w, true), inside: true } }];
  return [
    {
      bg: lairBg(w), ms: 1900, cam: [[0.5, 0.5, 1.0], [0.52, 0.48, 1.08]], fx: [sky, 'vignette'], sound: [[300, 'danger']],
      cast: [...hung, { k: pose(w, 'fly'), x: 0.47, y: 0.5, h: 0.44, act: 'bob' }],
    },
    {
      bg: lairBg(w), ms: 1300, cam: [[0.46, 0.58, 1.15], [0.45, 0.6, 1.22]], fx: [sky, 'vignette'],
      cast: [...hung, { k: pose(w, 'fly'), x: 0.49, y: 0.47, h: 0.44, act: 'bob' }, { k: egg('brave'), x: 0.3, y: 0.8, h: 0.15, to: [0.41, 0.8, 500, 'Back.easeOut'] }],
    },
    { // close on his face: he roars
      bg: lairBg(w), ms: 1500, cam: [[0.47, 0.42, 1.6], [0.47, 0.4, 2.0]], fx: [sky, 'vignette'], shake: [150], flash: [150], title: 'SHOWDOWN',
      sound: [[150, 'thunder']],
      cast: [...hung, { k: pose(w, 'lunge'), x: 0.47, y: 0.5, h: 0.44, act: 'shake' }],
    },
  ];
}

function beaten(w) {
  if (w === LAST) {
    return [
      { bg: ['cin_end1', 'cin_lair_night', 'bg_night'], ms: 3200, cam: [[0.5, 0.5, 1.15], [0.47, 0.55, 1.3]], fx: ['motes', 'vignette'], title: 'THE MASK FALLS', sound: [[400, 'fail']] },
      { bg: ['cin_end2', 'cin_nest_night', 'bg_night'], ms: 3000, cam: [[0.3, 0.5, 1.0], [0.7, 0.5, 1.0]], fx: ['light', 'motes', 'fireflies'], sound: [[200, 'golden'], [1500, 'golden']] },
      { bg: ['cin_end3', 'cin_open1'], ms: 3200, cam: [[0.5, 0.55, 1.25], [0.5, 0.5, 1.05]], fx: ['motes'], sound: [[600, 'hatch']],
        think: { x: 0.5, y: 0.2, at: 1200, ms: 1600, icons: [[[HEART], 70, -40, 0], [[HEART], 56, 40, -10]] } },
    ];
  }
  const v = villainOf(w), sky = WEATHER[at(w)];
  return [
    { // bonked, furious
      bg: lairBg(w), ms: 1600, cam: [[0.5, 0.47, 1.3], [0.5, 0.47, 1.2]], fx: [sky], flash: [100], shake: [100], sound: [[100, 'crack']], title: 'BEATEN!',
      cast: [
        { k: [v.holder], x: 0.62, y: 0.24, h: 0.15, act: 'sway', loot: { egg: lost(w, true), inside: true } },
        { k: pose(w, 'hit'), x: 0.47, y: 0.5, h: 0.44, act: 'shake' },
      ],
    },
    { // and away he goes; the cage drops and opens
      bg: lairBg(w), ms: 2400, cam: [[0.5, 0.5, 1.05], [0.5, 0.52, 1.0]], fx: [sky], sound: [[100, 'whoosh'], [900, 'crack'], [1100, 'golden']],
      cast: [
        { k: pose(w, 'beaten'), x: 0.47, y: 0.5, h: 0.44, to: [0.05, 0.1, 1600, 'Quad.easeIn'], act: 'tumble' },
        { k: [v.holder], x: 0.62, y: 0.24, h: 0.15, to: [0.59, 0.74, 700, 'Bounce.easeOut', 300], swap: [1000, [v.holder === 'cage' ? 'cage_open' : v.holder]], fade: v.holder === 'bubble' ? [1000, 0] : null },
        { k: lost(w, true), x: 0.59, y: 0.75, h: 0.07, at: 1000, to: [0.53, 0.78, 500, 'Back.easeOut', 1000], act: 'hop' },
        { k: egg('brave'), x: 0.41, y: 0.8, h: 0.14, swap: [1100, ['eggHappy', 'egg']], act: 'hop' },
      ],
    },
  ];
}

// From one world to the next: the second family shows the way and the egg flies after them.
function way(w) {
  const to = at(w + 1);
  return [{
    bg: ['bg_' + to, 'bgw_' + to, 'cin_nest_' + to], bgWide: ['bgw_' + to, 'bg_' + to, 'cin_nest_' + to], ms: 3800, cam: [[0.5, 0.75, 1.15], [0.5, 0.4, 1.0]], fx: [WEATHER[to], 'light'], title: WORLDS[w + 1].name,
    sound: [[200, 'whoosh'], [2400, 'golden']],
    cast: [
      { k: fly(w, true), x: 0.25, y: 1.05, h: 0.12, to: [0.72, 0.18, 3200, 'Sine.easeInOut'], act: 'bob' },
      { k: fly(w, true), x: 0.15, y: 1.12, h: 0.11, to: [0.62, 0.24, 3300, 'Sine.easeInOut'], act: 'bob' },
      { k: egg('brave'), x: 0.3, y: 1.2, h: 0.12, to: [0.55, 0.36, 3400, 'Sine.easeInOut'], act: 'spin', trail: true },
    ],
  }];
}

const SHOTS = {
  open: () => [
    { bg: ['cin_open1'], ms: 3000, cam: [[0.5, 0.5, 1.0], [0.5, 0.56, 1.15]], fx: ['motes', 'fireflies'], title: 'FLEDGE', logo: true },
    { bg: ['cin_open2'], ms: 2600, cam: [[0.5, 0.42, 1.1], [0.5, 0.5, 1.0]], fx: ['dark', 'wind', 'vignette'], shake: [900], sound: [[200, 'whoosh'], [900, 'thunder']] },
    { bg: ['cin_open3'], ms: 2700, column: true, cam: [[0.5, 0.0, 1.0], [0.5, 1.0, 1.0]], fx: ['speed'], sound: [[100, 'whoosh'], [1300, 'whoosh']] },
    { bg: ['cin_open4'], ms: 2800, cam: [[0.5, 0.58, 1.3], [0.5, 0.5, 1.05]], fx: ['fireflies'], sound: [[100, 'land']],
      think: { x: 0.57, y: 0.27, at: 900, ms: 1700, icons: [[['parent_magic', 'bird11'], 92, -34, 6], [['parent_magic', 'bird11'], 80, 30, 10], [[HEART], 36, 0, -40]] } },
  ],
  end: () => [
    { bg: ['cin_end4', 'cin_end3'], ms: 4200, cam: [[0.25, 0.5, 1.0], [0.75, 0.5, 1.0]], fx: ['motes', 'fireflies'], sound: [[200, 'golden']] },
    { bg: ['cin_end4', 'cin_end3'], ms: 4600, cam: [[0.5, 0.5, 1.0], [0.5, 0.5, 0.94]], fx: ['motes', 'roll'], title: 'THE END', sound: [[200, 'lucky']] },
  ],
};

export function shots(id) {
  const m = /^([a-z]+)(\d*)$/.exec(id), w = Number(m[2]);
  if (SHOTS[id]) return SHOTS[id]();
  return { thief, other, showdown, beaten, way }[m[1]](w);
}

// The pictures a scene would like most (for loading them first).
export function keysOf(id) {
  const out = new Set();
  const add = (k) => { if (Array.isArray(k)) out.add(k[0]); };
  shots(id).forEach((s) => {
    add(s.bg);
    (s.cast || []).forEach((c) => { add(c.k); add(c.swap?.[1]); add(c.loot?.egg); add(c.loot?.friend); });
  });
  return [...out];
}
// for the level the player is going to next
export const keysFor = (i) => ['before', 'won', 'end'].flatMap((kind) => due(kind, i)).flatMap(keysOf);
// the credits at the very end
export const ROLL = WORLDS.map((w, i) => w.name + '  ·  ' + villainOf(i).name);
