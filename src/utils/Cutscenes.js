// The story scenes: short, wordless, first time only and always skippable (see CINEMATIC-PLAN.md). Each is a list
// of shots for StoryScene: a painted backdrop the camera glides across, cut-out characters moved on top of it, a
// few effects, a thought bubble and a title.
//
// A shot:
//   bg     the backdrop: the first of these that has loaded (none: the shot is left out); bgWide: on a wide screen
//          (only the middle third of a 2048 wide backdrop shows on a phone: the action stays inside x 0.38 - 0.62)
//   ms     how long it lasts
//   cam    [from, to], each [x, y, zoom]: the middle of what is seen, as parts of the backdrop (0..1)
//   cast   who is in it (positions and sizes as parts of the backdrop, sizes of its height), drawn in this order:
//            { k: [keys], x, y, h, flip, at: shown from, to: [x, y, ms, ease, delay] (or a list of those), swap: [ms, keys], fade: [ms, alpha],
//              act, loot, glow: ms, trail, tint, alpha }
//          act: bob, hop, sob, shake, laugh, tumble, peek, sway, spin
//          loot: the stolen egg (and friend) in his cage, drawn while he has his carrying picture; inside: in this cage, by itself
//   fx     world weather and effects: rain, snow, embers, leaves, dust, mist, fireflies, motes, wind, speed, dark,
//          light, vignette, eyes (opening for the first time)
//   flash, shake  at these ms;   sound  [[ms, name], ...] (AudioManager)
//   think  { x, y, icons: [[keys, tall, dx, dy]], at, ms }   title  words of the title
//   say    a line of narration (at most nine words), only where the pictures cannot say it (story v2)
import { WORLDS } from './Worlds.js';
import { villainOf } from './Villains.js';
import { LEVELS, firstOf, lastOf, halfOf } from './Levels.js';
import { Save } from './SaveStore.js';
import { friendOf, friendsFreed } from './Story.js';

const LAST = WORLDS.length - 1;
const first = (w) => firstOf(w);

// Every scene, in story order. `n` is where it is kept in the save: never renumber.
//   before: plays when this level is started, the first time    won: when it is won, before the family scene
//   end: after the celebration at its last nest, before the results. The game begins with play, not with story: who
//        the egg is, and the first theft, are told at the end of the very first level
export const SCENES = [{ id: 'open', n: 0, world: 0, end: 0, title: 'FLEDGE' }];
// (n comes from the world's uid, so a world added later never takes another's numbers: new worlds take n from 42 on)
const nOf = (i, k) => (WORLDS[i].uid < 8 ? WORLDS[i].uid * 5 + k : 42 + (WORLDS[i].uid - 8) * 5 + k - 1);
WORLDS.forEach((w, i) => {
  if (i > 0) SCENES.push({ id: 'way' + (i - 1), n: nOf(i - 1, 5), world: i - 1, before: first(i), title: 'THE WAY AHEAD' });
  SCENES.push({ id: 'thief' + i, n: nOf(i, 1), world: i, [i ? 'before' : 'end']: first(i), title: i === LAST ? 'THE DARK' : 'THE THIEF' });
  SCENES.push({ id: 'other' + i, n: nOf(i, 2), world: i, before: first(i) + halfOf(i), title: i === LAST ? 'STOLEN LIGHT' : 'THE OTHER EGG' });
  SCENES.push({ id: 'showdown' + i, n: nOf(i, 3), world: i, before: lastOf(i), title: 'SHOWDOWN' });
  SCENES.push({ id: 'beaten' + i, n: nOf(i, 4), world: i, won: lastOf(i), title: i === LAST ? 'THE MASK FALLS' : 'BEATEN!' });
});
SCENES.push({ id: 'end', n: 41, world: LAST, end: lastOf(LAST), title: 'THE END' });
// (the scenes of a world, for the storybook: its way ahead is its last)
export const scenesOf = (w) => SCENES.filter((s) => s.world === w);
export const sceneById = (id) => SCENES.find((s) => s.id === id);

// The level the scene comes at: once that is won, the scene counts as seen, so the storybook has it too.
const levelOf = (s) => s.before ?? s.won ?? s.end;
export const unlocked = (s) => Save.sceneSeen(s.n) || Save.levelDone(levelOf(s));
// The scenes to play at level i now: `kind` is before, won or end. Ask before the level is saved as won.
// (The beginning of the story comes at the end of level 1: a player who left just then is told it before level 2.)
export const due = (kind, i) => SCENES.filter((s) => (s[kind] === i || (kind === 'before' && i === 1 && s.end === 0))
  && !Save.sceneSeen(s.n) && !Save.levelDone(i)).map((s) => s.id);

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
      bg: nestBg(w), ms: last ? 3400 : 2300, cam: [[0.5, 0.48, 1.25], [0.5, 0.5, 1.1]], fx: [sky], title: last ? 'THE DARK' : 'THE THIEF',
      say: last ? 'The Magic Forest, dark since the night he fell.' : null,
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

// The first theft of all, told in words too: whose egg it is, who is in the cage with it, and how our egg
// sets them free. Level 2 goes straight on from here, with Robin and the egg beside it (in later worlds the cage is
// broken open in the level itself: Family.rescue).
function firstTheft() {
  const w = 0, f = friendOf(w), sky = WEATHER[at(w)], cage = [0.595, 0.29]; // (where the cage in his hand is)
  const family = [
    { k: cry(w), x: 0.42, y: 0.49, h: 0.17, act: 'sob' },
    { k: cry(w), x: 0.59, y: 0.49, h: 0.155, flip: true, act: 'sob' },
  ];
  return [
    { // he swoops in and takes the egg out of the nest
      bg: nestBg(w), ms: 2800, cam: [[0.5, 0.45, 1.15], [0.5, 0.45, 1.05]], fx: [sky], shake: [800], flash: [800], title: 'THE THIEF',
      sound: [[300, 'whoosh'], [800, 'danger']], say: 'Pinch the thief stole a baby egg!',
      cast: [
        { k: parent(w), x: 0.42, y: 0.49, h: 0.17, act: 'bob', fade: [800, 0] },
        { k: parent(w), x: 0.59, y: 0.49, h: 0.155, flip: true, act: 'bob', fade: [800, 0] },
        ...family.map((c) => ({ ...c, at: 800 })),
        { k: lost(w), x: 0.505, y: 0.515, h: 0.075, to: [0.56, 0.36, 300, 'Quad.easeIn', 750], fade: [1000, 0] },
        { k: pose(w, 'lunge'), x: 0.8, y: -0.25, h: 0.42, to: [0.54, 0.36, 800, 'Quad.easeOut'], swap: [1100, pose(w, 'carry')], loot: loot(w, false), act: 'laugh' },
      ],
    },
    { // Robin flies at him to get it back, and is shut in with it
      bg: nestBg(w), ms: 4000, cam: [[0.5, 0.48, 1.0], [0.56, 0.36, 1.3]], fx: [sky, 'dark'], shake: [1250], flash: [1250],
      sound: [[300, 'whoosh'], [1250, 'crack'], [1700, 'danger']], say: 'Brave little Robin tried to save it, and got caught.',
      cast: [
        ...family,
        { k: pose(w, 'carry'), x: 0.54, y: 0.36, h: 0.42, loot: loot(w, false), act: 'laugh', fade: [1250, 0] },
        { k: [f.id + '_fly', 'bird' + f.i], x: 0.62, y: 0.74, h: 0.15, to: [...cage, 950, 'Quad.easeIn', 300], fade: [1150, 0] },
        { k: pose(w, 'carry'), x: 0.54, y: 0.36, h: 0.42, at: 1250, to: [0.7, -0.35, 1100, 'Quad.easeIn', 2700], loot: loot(w, false, f), act: 'laugh' },
        { k: egg('gasp'), x: 0.37, y: 0.7, h: 0.13, act: 'peek', swap: [1900, egg('brave')] },
      ],
    },
    { // the thief asleep: our egg jumps on the cage, and it breaks open; that wakes him
      bg: lairBg(w), ms: 5000, cam: [[0.5, 0.52, 1.0], [0.51, 0.58, 1.12]], fx: [sky, 'vignette'], shake: [1900, 3900], flash: [1900],
      sound: [[1350, 'whoosh'], [1900, 'crack'], [2200, 'golden'], [3900, 'danger']], say: 'While Pinch slept, the egg broke the cage open!',
      cast: [
        { k: pose(w, 'sleep'), x: 0.42, y: 0.45, h: 0.38, act: 'bob', swap: [3900, pose(w, 'lunge')] },
        { k: [villainOf(w).holder], x: 0.58, y: 0.68, h: 0.3, swap: [1900, ['cage_open', 'cage']], loot: { egg: lost(w), friend: [f.id + '_sad', 'bird' + f.i], inside: true } },
        { k: lost(w), x: 0.555, y: 0.73, h: 0.08, at: 1900, to: [0.52, 0.86, 600, 'Bounce.easeOut', 2150], act: 'hop' },
        { k: [f.id + '_fly', 'bird' + f.i], x: 0.6, y: 0.71, h: 0.16, at: 1900, to: [0.6, 0.47, 800, 'Back.easeOut', 2100], act: 'bob' },
        { k: egg('brave'), x: 0.3, y: 0.85, h: 0.14, swap: [2100, ['eggHappy', 'egg']],
          to: [[0.44, 0.85, 600, 'Back.easeOut', 500], [0.56, 0.4, 350, 'Quad.easeOut', 1350], [0.58, 0.53, 180, 'Quad.easeIn', 1720], [0.44, 0.85, 600, 'Bounce.easeOut', 2000]] },
        ...[[0.48, 2500], [0.54, 2750], [0.51, 3050]].map(([x, t]) => ({ k: [HEART], x, y: 0.76, h: 0.05, at: t, to: [x, 0.6, 1100, 'Sine.easeOut', t], fade: [t + 800, 0] })),
      ],
    },
    { // away, all three of them, and he comes after them
      bg: ['bg_' + at(w), 'bgw_' + at(w)], bgWide: ['bgw_' + at(w), 'bg_' + at(w)], ms: 3200, cam: [[0.5, 0.6, 1.1], [0.5, 0.45, 1.0]], fx: [sky], sound: [[200, 'whoosh'], [1500, 'golden']],
      say: 'Now to take the baby egg home!',
      cast: [
        { k: pose(w, 'lunge'), x: 0.2, y: 1.2, h: 0.26, to: [0.27, 0.76, 2300, 'Sine.easeOut', 300], act: 'shake' },
        { k: lost(w), x: 0.24, y: 0.955, h: 0.05, to: [0.6, 0.595, 2300, 'Sine.easeOut'], act: 'bob' },
        { k: [f.id + '_fly', 'bird' + f.i], x: 0.24, y: 0.9, h: 0.11, to: [0.6, 0.54, 2300, 'Sine.easeOut'], act: 'bob' },
        { k: egg('brave'), x: 0.1, y: 0.95, h: 0.1, to: [0.32, 0.58, 2400, 'Sine.easeOut'], act: 'spin', trail: true },
      ],
      think: { x: 0.66, y: 0.38, at: 1300, ms: 1700, icons: [[parent(w), 96, -22, 8], [[HEART], 34, 46, -26]] },
    },
  ];
}

// ---- story v2 (FLEDGE-CAMPAIGN-PLAN.md section 3): what each world tells about who the egg is ----
// He has no memories. Each world adds a clue; the last shows who he is.
const WATERFALL = 1, DESERT = 2, ICE = 3, VOLCANO = 4, AUTUMN = 5, STORM = 6;
const sleeping = (w, second) => [lost(w, second)[0] + '_sleep', ...lost(w, second)];

// Gulp's lair: a picture of a glowing egg on the wall
const wanted = (w) => ({
  bg: lairBg(w), ms: 3200, cam: [[0.5, 0.42, 1.45], [0.5, 0.46, 1.2]], fx: [WEATHER[at(w)], 'vignette'], sound: [[1400, 'golden']],
  say: 'Someone was searching for an egg that glows.',
  cast: [
    { k: ['wanted_egg'], x: 0.5, y: 0.43, h: 0.27, act: 'sway' },
    { k: egg('gasp'), x: 0.41, y: 0.68, h: 0.13, act: 'peek', glow: 1400 },
  ],
});
// the Volcano: Sizzle holds the picture up beside him, and it matches
const caught = (w) => ({
  bg: lairBg(w), ms: 3300, cam: [[0.5, 0.5, 1.15], [0.48, 0.5, 1.3]], fx: [WEATHER[at(w)], 'vignette'], shake: [300], sound: [[300, 'danger'], [1500, 'golden']],
  say: 'It was not eggs they wanted. It was him.',
  cast: [
    { k: pose(w, 'lunge'), x: 0.57, y: 0.46, h: 0.44, act: 'laugh' },
    { k: ['wanted_egg'], x: 0.47, y: 0.43, h: 0.2, at: 600, act: 'sway' },
    { k: egg('gasp'), x: 0.44, y: 0.76, h: 0.14, act: 'peek', glow: 1500 },
  ],
});
// the Desert: the thief gone, a dark feather drifts down from where a shadow was waiting
const darkFeather = (w) => ({
  bg: lairBg(w), ms: 3200, cam: [[0.5, 0.45, 1.15], [0.5, 0.56, 1.3]], fx: [WEATHER[at(w)], 'dark'], sound: [[200, 'whoosh']],
  say: 'The thieves were not working alone.',
  cast: [
    { k: ['dark_feather'], x: 0.56, y: 0.02, h: 0.2, to: [0.5, 0.6, 2600, 'Sine.easeOut'], act: 'sway' },
    { k: egg('gasp'), x: 0.42, y: 0.8, h: 0.14, act: 'peek' },
  ],
});
// the Ice Land: in the ice, the mark on his shell; and Grumble gives the frozen egg back himself
const mark = (w) => ({
  bg: nestBg(w), ms: 3300, cam: [[0.5, 0.6, 1.55], [0.5, 0.6, 1.8]], fx: [WEATHER[at(w)], 'vignette'], sound: [[1000, 'golden']],
  say: 'In the ice: a mark he had never seen.',
  cast: [
    { k: egg('brave'), x: 0.5, y: 0.6, h: 0.2 },
    { k: ['crown_mark'], x: 0.5, y: 0.6, h: 0.045, at: 1000, alpha: 0.8, glow: 1000 },
  ],
});
const kind = (w) => ({
  bg: lairBg(w), ms: 3400, cam: [[0.5, 0.5, 1.1], [0.5, 0.52, 1.2]], fx: [WEATHER[at(w)], 'light'], sound: [[300, 'golden']],
  say: 'Not every big beast is a bad one.',
  cast: [
    { k: ['grumble_help', ...pose(w, 'fly')], x: 0.54, y: 0.5, h: 0.44, act: 'bob' },
    { k: egg('brave'), x: 0.4, y: 0.8, h: 0.14, swap: [1600, ['eggHappy', 'egg']], act: 'hop' },
  ],
});
// Autumn: Snatch dressed up as a royal parent, by two little eggs that will not wake
const trick = (w) => ({
  bg: nestBg(w), ms: 3600, cam: [[0.5, 0.5, 1.15], [0.5, 0.52, 1.3]], fx: [WEATHER[at(w)]], sound: [[2000, 'fail']],
  say: 'They looked like family... but the eggs slept on.',
  cast: [
    { k: ['snatch_disguise', ...pose(w, 'fly')], x: 0.57, y: 0.47, h: 0.36, act: 'bob' },
    { k: sleeping(w), x: 0.46, y: 0.56, h: 0.07 },
    { k: sleeping(w, true), x: 0.505, y: 0.565, h: 0.07 },
    { k: egg('brave'), x: 0.37, y: 0.78, h: 0.13, to: [0.41, 0.63, 800, 'Back.easeOut', 600], swap: [2000, egg('gasp')] },
  ],
});
// the Storm: the night he was taken, and the one who took him
const murk = () => ({
  bg: ['cin_open2'], ms: 3300, cam: [[0.5, 0.42, 1.1], [0.5, 0.5, 1.0]], fx: ['rain', 'dark', 'vignette'], flash: [900], shake: [900], sound: [[900, 'thunder']],
  say: 'The one who took him that stormy night.',
  cast: [{ k: pose(LAST, 'fly'), x: 0.7, y: 0.16, h: 0.32, tint: 0x0a0816, alpha: 0.9, to: [0.3, 0.12, 3200, 'Sine.easeInOut'], act: 'bob' }], // over their heads
});
//  ... and how he came to the Meadow: the fall, past every land he has crossed since
const fall = () => ({
  bg: ['cin_open3'], ms: 3600, cam: [[0.5, 0.12, 1.0], [0.5, 0.95, 1.0]], fx: ['speed'], sound: [[100, 'whoosh'], [1700, 'whoosh']],
  say: 'But he slipped away, and fell through the sky.',
});
// before the Magic Forest: whose light he has followed since the first level, and whose tears those were
const lanterns = () => ({
  bg: ['mem_rain'], ms: 3800, cam: [[0.5, 0.5, 1.0], [0.48, 0.52, 1.25]], fx: ['rain', 'vignette'], sound: [[900, 'golden']],
  say: 'Far away, two lanterns were still looking for him.',
});
// the Magic Forest: every egg he woke comes to stand by him
const helpers = (w) => ({
  bg: nestBg(w), ms: 3600, cam: [[0.5, 0.52, 1.0], [0.5, 0.56, 1.15]], fx: ['fireflies', 'motes'], sound: [[300, 'golden'], [1400, 'lucky']],
  say: 'Every egg he had woken came to help.',
  cast: [
    ...WORLDS.slice(0, LAST).map((x, k) => ({ // round him in the nest, the far ones first
      k: lost(k), x: k % 2 ? 1.0 : 0.0, y: 0.2 + (k % 3) * 0.2, h: 0.075, act: 'hop',
      to: [0.4 + (k * 0.2) / (LAST - 1), 0.55 + (k % 2) * 0.03, 1200, 'Back.easeOut', 200 + k * 160],
    })),
    { k: egg('brave'), x: 0.5, y: 0.6, h: 0.14, glow: 1600 },
  ],
});

// the friends round our egg on the nest; when there are many, the far ones sit higher, behind the others
function company(friends, poses, act) {
  const back = friends.length > 5 ? friends.filter((f, k) => k % 2) : [], front = friends.filter((f) => !back.includes(f));
  const row = (list, y, h, wide) => list.map((f, k) => ({
    k: [...poses.map((p) => f.id + p), 'bird' + f.i], x: 0.5 + (k / Math.max(1, list.length - 1) - 0.5) * wide, y: y + (k % 2) * (back.length ? 0.015 : 0.05), h, flip: k >= list.length / 2, act,
  }));
  return [...row(back, 0.435, 0.085, 0.15), ...row(front, 0.5, 0.1, 0.2)];
}

function other(w) {
  const v = villainOf(w), sky = WEATHER[at(w)];
  if (w === LAST) { // the friends sit round the last lights, and he swallows them
    const friends = friendsFreed();
    return [
      {
        bg: nestBg(w), ms: 2400, cam: [[0.5, 0.5, 1.05], [0.5, 0.5, 1.15]], fx: ['motes', 'fireflies'], title: 'STOLEN LIGHT',
        cast: [
          ...company(friends, ['_sit'], 'bob'),
          { k: egg('brave'), x: 0.5, y: 0.53, h: 0.12 },
        ],
      },
      {
        bg: nestBg(w), ms: 3200, cam: [[0.5, 0.4, 1.0], [0.5, 0.45, 1.1]], fx: ['dark', 'vignette'], shake: [900], sound: [[300, 'whoosh'], [900, 'thunder']],
        say: 'Murk wanted all the light for himself.',
        cast: [
          ...company(friends, ['_sad', '_sit'], 'shake'),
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
    ...(w === ICE ? [mark(w)] : []),
  ];
}

function showdown(w) {
  const v = villainOf(w), sky = WEATHER[at(w)];
  const hung = w === LAST ? [] : [{ k: [v.holder], x: 0.62, y: 0.24, h: 0.15, act: 'sway', loot: { egg: lost(w, true), inside: true } }];
  return [
    ...(w === WATERFALL ? [wanted(w)] : w === AUTUMN ? [trick(w)] : w === LAST ? [helpers(w)] : []),
    {
      bg: lairBg(w), ms: 1900, cam: [[0.5, 0.5, 1.0], [0.52, 0.48, 1.08]], fx: [sky, 'vignette'], sound: [[300, 'danger']],
      cast: [...hung, { k: pose(w, 'fly'), x: 0.47, y: 0.5, h: 0.44, act: 'bob' }],
    },
    {
      bg: lairBg(w), ms: 1300, cam: [[0.46, 0.58, 1.15], [0.45, 0.6, 1.22]], fx: [sky, 'vignette'],
      cast: [...hung, { k: pose(w, 'fly'), x: 0.49, y: 0.47, h: 0.44, act: 'bob' }, { k: egg('brave'), x: 0.3, y: 0.8, h: 0.15, to: [0.41, 0.8, 500, 'Back.easeOut'] }],
    },
    ...(w === VOLCANO ? [caught(w)] : []),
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
      { bg: ['cin_end1', 'cin_lair_night', 'bg_night'], ms: 3800, cam: [[0.5, 0.5, 1.15], [0.47, 0.55, 1.3]], fx: ['motes', 'vignette'], title: 'THE MASK FALLS', sound: [[400, 'fail']],
        say: 'Murk was only lonely, and afraid of the dark.' },
      { bg: ['cin_end2', 'cin_nest_night', 'bg_night'], ms: 3000, cam: [[0.3, 0.5, 1.0], [0.7, 0.5, 1.0]], fx: ['light', 'motes', 'fireflies'], sound: [[200, 'golden'], [1500, 'golden']],
        say: 'And the light flew home.' },
      { // the reveal: the King and Queen on their glowing nest, looking down at him
        bg: ['cin_royal'], ms: 4200, cam: [[0.5, 0.58, 1.25], [0.5, 0.5, 1.0]], fx: ['light', 'motes', 'fireflies'], sound: [[300, 'golden'], [1800, 'lucky']],
        say: 'The King and Queen. His mother and father.',
        cast: [{ k: egg('gasp'), x: 0.5, y: 0.6, h: 0.13, glow: 900, swap: [2000, ['eggHappy', 'egg']], act: 'hop' }] }, // in the glowing nest they look down at
      { bg: ['cin_end3', 'cin_open1'], ms: 3200, cam: [[0.5, 0.55, 1.25], [0.5, 0.5, 1.05]], fx: ['motes'], sound: [[600, 'golden']],
        say: 'They had never stopped looking for him.',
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
    w === ICE ? kind(w) : { // and away he goes; the cage drops and opens (Grumble gives it back himself)
      bg: lairBg(w), ms: w === AUTUMN ? 3000 : 2400, cam: [[0.5, 0.5, 1.05], [0.5, 0.52, 1.0]], fx: [sky], sound: [[100, 'whoosh'], [900, 'crack'], [1100, 'golden']],
      say: w === AUTUMN ? 'Not his family. Not yet.' : null,
      cast: [
        { k: pose(w, 'beaten'), x: 0.47, y: 0.5, h: 0.44, to: [0.05, 0.1, 1600, 'Quad.easeIn'], act: 'tumble' },
        { k: [v.holder], x: 0.62, y: 0.24, h: 0.15, to: [0.59, 0.74, 700, 'Bounce.easeOut', 300], swap: [1000, [v.holder === 'cage' ? 'cage_open' : v.holder]], fade: v.holder === 'bubble' ? [1000, 0] : null },
        { k: lost(w, true), x: 0.59, y: 0.75, h: 0.07, at: 1000, to: [0.53, 0.78, 500, 'Back.easeOut', 1000], act: 'hop' },
        { k: egg('brave'), x: 0.41, y: 0.8, h: 0.14, swap: [1100, ['eggHappy', 'egg']], act: 'hop' },
      ],
    },
    ...(w === DESERT ? [darkFeather(w)] : w === STORM ? [murk(), fall()] : []),
  ];
}

// From one world to the next: the second family shows the way and the egg flies after them. Each crossing leaves the
// question that the next world is about (by the world left behind).
const WONDER = {
  meadow: 'Maybe somewhere, someone was missing him too.',
  waterfall: 'Who was looking for him? And why?',
  desert: 'Whose dark feather was it? He flew on.',
  ice: 'A mark like a crown. What did it mean?',
  volcano: 'If they all wanted him, then who was he?',
  autumn: 'His real family had to be somewhere.',
  rain: 'It was the light he had followed all along.',
};
function way(w) {
  const to = at(w + 1);
  return [...(w === STORM ? [lanterns()] : []), {
    bg: ['bg_' + to, 'bgw_' + to, 'cin_nest_' + to], bgWide: ['bgw_' + to, 'bg_' + to, 'cin_nest_' + to], ms: 4200, say: WONDER[at(w)], cam: [[0.5, 0.75, 1.15], [0.5, 0.4, 1.0]], fx: [WEATHER[to], 'light'], title: WORLDS[w + 1].name,
    sound: [[200, 'whoosh'], [2400, 'golden']],
    cast: [
      { k: fly(w, true), x: 0.25, y: 1.05, h: 0.12, to: [0.72, 0.18, 3200, 'Sine.easeInOut'], act: 'bob' },
      { k: fly(w, true), x: 0.15, y: 1.12, h: 0.11, to: [0.62, 0.24, 3300, 'Sine.easeInOut'], act: 'bob' },
      { k: egg('brave'), x: 0.3, y: 1.2, h: 0.12, to: [0.55, 0.36, 3400, 'Sine.easeInOut'], act: 'spin', trail: true },
    ],
  }];
}

const SHOTS = {
  // Story v2: no parents, no past. He is alone in a Meadow nest with a golden feather. (After level 1: see SCENES.)
  // (The old opening's pictures are kept for later: the storm for the Storm, the royal family for the very end.)
  open: () => [
    { bg: ['cin_open4'], ms: 3400, cam: [[0.5, 0.42, 1.25], [0.5, 0.45, 1.05]], fx: ['fireflies'], title: 'FLEDGE', logo: true, sound: [[2300, 'golden']],
      say: 'He fell from the sky, alone. Who was he?',
      cast: [{ k: ['feather_gold'], x: 0.6, y: 0.12, h: 0.07, to: [0.57, 0.62, 1700, 'Sine.easeOut', 600], act: 'sway' }],
      think: { x: 0.6, y: 0.4, at: 1500, ms: 1600, icons: [[['st_ask'], 86, 0, 0]] } },
  ],
  thief0: firstTheft,
  end: () => [
    { bg: ['cin_end4', 'cin_end3'], ms: 4200, cam: [[0.25, 0.5, 1.0], [0.75, 0.5, 1.0]], fx: ['motes', 'fireflies'], sound: [[200, 'golden']],
      say: 'The light was home. And so was he.' },
    { bg: ['cin_end4', 'cin_end3'], ms: 3400, cam: [[0.8, 0.6, 1.2], [0.9, 0.7, 1.5]], fx: ['motes', 'fireflies'], sound: [[300, 'golden']], // the smallest one, at the end of the row
      say: 'Even Murk had a place by the nest.' },
    { // he fell; now he flies, and his friends with him
      bg: ['bg_night', 'bgw_night'], bgWide: ['bgw_night', 'bg_night'], ms: 4400, cam: [[0.5, 0.6, 1.1], [0.5, 0.45, 1.0]], fx: ['motes', 'fireflies'], sound: [[200, 'whoosh'], [1200, 'lucky']],
      say: 'The egg who fell from the sky could fly.',
      cast: [
        ...friendsFreed().slice(0, 4).map((f, k) => ({ k: [f.id + '_fly', 'bird' + f.i], x: 0.18 + k * 0.03, y: 1.1 + k * 0.05, h: 0.1, act: 'bob',
          to: [[0.27, 0.73, 0.3, 0.71][k], [0.3, 0.27, 0.58, 0.55][k], 3300, 'Sine.easeOut', 350 + k * 150] })),
        { k: ['hero_crown', 'hero_bird', 'bird11'], x: 0.2, y: 1.12, h: 0.16, to: [0.5, 0.42, 3000, 'Sine.easeOut'], act: 'bob', trail: true, glow: 2600 },
      ] },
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

// Pictures only a story scene shows. Decoded they are big (all of them together: some 250 MB), so they are
// fetched for the scenes about to play and let go after: the next level's scenes are kept, and fetched ahead.
export const storyOnly = (key) => /^(cin_|act_|cry_|mem_)|_(carry|beaten)$/.test(key); // (memories: fetched by the level page)
export const keysAhead = () => keysFor(Save.nextLevel(LEVELS.length));
// (never one a running screen is showing: the level page's memory picture can be one of these)
const shown = (scene) => {
  const all = (list) => list.flatMap((o) => [o, ...(o.list ? all(o.list) : [])]);
  return scene.scene.manager.getScenes(false).filter((sc) => sc.sys.isActive() || sc.sys.isPaused()).flatMap((sc) => all(sc.children.list)).map((o) => o.texture?.key).filter(Boolean);
};
export function freeStory(scene, keep = []) {
  const k = new Set([...keysAhead(), ...keep, ...shown(scene)]);
  scene.textures.getTextureKeys().filter((t) => storyOnly(t) && !k.has(t)).forEach((t) => scene.textures.remove(t));
}
// fetch what is not here yet (and not on its way already in the background loader)
// Pictures asked for and not arrived yet, with when: a scene left in the middle of loading still finishes its files
// (its loader's lists are emptied, its downloads are not), so a second ask would add the same picture twice.
const asked = new Map();
let watching = false;
export const loadingKeys = (scene) => {
  if (!watching) { watching = true; scene.textures.on('addtexture', (k) => asked.delete(k)); }
  const now = Date.now();
  return new Set([...asked].filter(([k, t]) => now - t < 30000 && !scene.textures.exists(k)).map(([k]) => k)); // (one lost on the way is asked again later)
};
export const markAsked = (keys) => { const now = Date.now(); keys.forEach((k) => asked.set(k, now)); };
export function fetchStory(scene, keys) {
  const coming = loadingKeys(scene);
  const files = new Map((scene.registry.get('lazyArt') || []).map((f) => [f.key, f.file]));
  const want = keys.filter((k) => !scene.textures.exists(k) && !coming.has(k) && files.has(k));
  markAsked(want);
  want.forEach((k) => scene.load.image(k, 'assets/' + files.get(k)));
  scene.load.start();
}
// the credits at the very end
export const ROLL = WORLDS.map((w, i) => w.name + '  ·  ' + villainOf(i).name);
