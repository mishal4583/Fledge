// Journey mode: hand-made levels, from four in the first world to eight in the last (SIZES below). Every level is the
// same on every attempt.
//
// A level is a chain of hops from the starting nest; the last nest is "home". Each hop is
// hop(x, gap, extras): the nest's centre across the column and how far above the one before it sits.
//   s: nest size (else the level's)     move: [how far, how fast]     wind: sideways pull
//   creature: the world's own, at this speed            gold: golden egg (a perfect landing counts twice)
//   feather: hang the floating feather on this hop (the nest is made wide, to leave room for two throws)
//   ice: a slippery nest, only its middle holds        crumble: gives way a few seconds after you land
//   choice: x of a second nest, higher and smaller; landing there counts as one more perfect
//   gust: a wind that comes and goes and is not allowed for by the aim: throw when it drops
//   fade: a moon nest (with a lantern flower in the Magic Forest), which comes and goes; it holds only while you can see it
//   sweet: where the gold spot sits on the ring (0.4–0.78; from level 5 on it moves by itself if not given)
//   hive: a beehive swinging across, at this speed      honey: sticky, the first release only pulls the egg free
//   spring: a mushroom, which flings the egg on to the next nest by itself (so that one is far and plain)
//   high: (with feather) the feather hangs where only a flutter reaches it
//   bubble: no nest but a bubble, which carries the egg up and sways at this speed; a tap drops it into the next nest
//   swirl: a sand whirl: the gold spot drifts along the ring, at this speed      frost: frozen in, it takes two releases to break free
//   fake: x of a second nest at the same height that is a trick and falls apart
//   bolt: lightning strikes this nest every so many seconds, also while you sit in it
//   cover: (with bolt) a big leaf over the nest keeps the lightning off: a place to wait
//   prize: (with choice) the feather hangs over the harder nest of the two, and landing there wins it
//   portal: (with spring, and like it) a wreath: in at one, out of another above the next nest     snow: a snowball off a ledge, at this speed
//   acorn: boss levels: a perfect here hits the thief     net, tongue, shot: boss levels: what he throws across, at this speed
// And for a whole level: chase { speed, push, from, dash } (dash: he dawdles and races in turns), flood { speed, from, rider } (rising water; rider: the thief sits on it),
// boss { hits, loop }, misses, dark (0–1: how dark it is away from the egg), teach (the hint stays for two throws),
// darkFrom: the landing it gets dark at; chain: a perfect lights the next lantern for good; glowTrail: nests landed in
// keep a light in the dark; signs: { landing: words } to name the parts of a level,
// and the small scripted moments of objects/Moments.js: wake, steal, drip, lick, wander. startScale: the size of the nest it begins in.
// The very first level only teaches the jump: no feather (a level without one gives that feather for coming home), nobody
// to rescue, no thief. The story is told at its end. Who the thief is: utils/Villains.js.
// While learning: easy: [how much slower the ring sweeps, how much wider its gold zone is]     path: the dots show the
// whole jump     newSpot: the hop where the gold spot sits somewhere else for the first time
// The fairness rules (which of these may share a hop or follow one another) are in tools/check-levels.mjs.
//
// Each world is a wave: it shows its new thing, practises it, mixes, has a breather, gets hardest, and ends with
// the thief. The throws a level asks for only ever go up, from 8 at the first to 20 at the last (see fit below).
import { featherSpot, highSpot, POWER_CENTER } from './Throw.js';
import { WORLDS } from './Worlds.js';

// A level's id (uid of its world * ID_STRIDE + its step) is how saves know it: it never changes when a world is
// added before it. No world may have more levels than this.
export const ID_STRIDE = 8;
export const START = { x: 360, y: 600 };
const HOME_SCALE = 1.15;
const FEATHER_SCALE = 1.3;
export const CHOICE_RISE = 130;   // how far above the safe nest the harder one sits
export const CHOICE_SCALE = 0.72; // and how much smaller it is
const F = { feather: true }, GOLD = { gold: true }, CRUMBLE = { crumble: true }, FADE = { fade: true };
const owl = (speed) => ({ creature: speed }), move = (amp, speed) => ({ move: [amp, speed] });
const wind = (w) => ({ wind: w }), gust = (g) => ({ gust: g }), pick = (x) => ({ choice: x });

const hop = (x, gap, extra = {}) => ({ x, gap, ...extra });
// perfect: how many perfect landings the third feather asks for
const level = (perfect, scale, hops, hint = '', more = {}) => ({ perfect, scale, hops, hint, ...more });
const HONEY = { honey: true }, SPRING = { spring: true }, ACORN = { acorn: true };
const at = (sweet) => ({ sweet }), hive = (speed) => ({ hive: speed }), net = (speed) => ({ net: speed });
const bubble = (speed) => ({ bubble: speed }), tongue = (speed) => ({ tongue: speed });
export const FLUTTER_FROM = 5; // level index from which a tap in the air flutters
const SPOT_MOVES_FROM = 4;   // level index from which the gold spot moves about
const SPOTS = [0.51, 0.66, 0.44, 0.74, 0.57, 0.7, 0.42, 0.62, 0.76, 0.48];

// The first update (FLEDGE-CAMPAIGN-PLAN.md section 2): the Meadow is short and wide-open, one new thing a level,
// with Pinch in every one of them; the Waterfall's five follow, and the throws only ever go up.
const MEADOW = [
  // morning: fallen out of the sky into a nest far too big, the egg follows a light from nest to nest: wide nests, then a
  // little less wide, a mushroom, and all of it together. A shadow and falling tears are there to wonder about
  level(2, 1.32, [hop(220, 240, { s: 1.5 }), hop(480, 245, { s: 1.45 }), hop(270, 250, { s: 1.4 }), hop(470, 255), hop(240, 255, { ...SPRING, s: 1.4 }), hop(480, 440, { s: 1.4 }), hop(270, 255),
    hop(480, 260), hop(290, 260)],
    'Follow the light!', { hour: 'morning', startScale: 1.9, wander: { shadow: 3, tears: 6 }, misses: 3, easy: [1.6, 1.6], path: true }),
  // noon: the story has begun. Robin and the baby egg, the first chase, the first feather, and the first family
  level(2, 1.24, [hop(520, 250), hop(270, 255), hop(490, 260, F), hop(230, 260, GOLD), hop(480, 260), hop(240, 260), hop(490, 260, GOLD), hop(320, 260)],
    'Golden egg: a perfect counts twice', { chase: { speed: 112, push: 95, from: 2 }, wake: 5, misses: 2, easy: [1.4, 1.4], path: true }),
  // sunset: beehives, and Pinch snatches the feather: the star nest of the hop after it wins it back
  level(3, 1.2, [hop(200, 260), hop(500, 265, hive(1.3)), hop(240, 270), hop(480, 265, hive(1.4)), hop(300, 260, F), hop(530, 270, { ...GOLD, ...pick(130) }),
    hop(290, 270, hive(1.5)), hop(460, 265)],
    'Beehive! Throw when\nit swings away', { teach: true, hour: 'sunset', steal: 5, misses: 3, easy: [1.35, 1.35], path: true }),
  // night: Pinch fights over his own cage. Four throws to reach him, then perfects throw acorns
  level(4, 1.18, [hop(200, 260), hop(480, 260), hop(250, 260, GOLD), hop(440, 265, F), hop(250, 265, ACORN), hop(480, 270, { ...ACORN, ...net(0.75) }),
    hop(230, 270, { ...ACORN, ...net(0.85) }), hop(460, 260)],
    'Perfect landings throw\nacorns at Pinch!', { teach: true, misses: 3, easy: [1.3, 1.3], hour: 'night', boss: { hits: 3, loop: 5 } }),
];

const swirl = (speed) => ({ swirl: speed }), shot = (speed) => ({ shot: speed }), fake = (x) => ({ fake: x }), FROST = { frost: true };
const bolt = (every) => ({ bolt: every }), snow = (speed) => ({ snow: speed }), cover = (every) => ({ bolt: every, cover: true }), PORTAL = { spring: true, portal: true };
const RISING = (speed, from, rider = true) => ({ flood: { speed, from, rider } });
const WATERFALL = [
  // arrival: bubbles
  level(3, 1.12, [hop(200, 260, at(0.51)), hop(470, 270, { ...bubble(2), ...at(0.51) }), hop(280, 290), hop(500, 260, at(0.6)), hop(300, 260, F), hop(480, 270, bubble(2.2)), hop(250, 290), hop(460, 260)],
    'Jump into the bubble!', { teach: true, misses: 2, easy: [1.15, 1.15], newSpot: 3 }),
  // a bubble ride up, and the flutter
  level(3, 1.02, [hop(200, 260), hop(400, 270, { ...at(0.51), feather: true, high: true }), hop(200, 270, bubble(2.2)), hop(470, 290), hop(240, 270, move(60, 1)),
    hop(500, 270, GOLD), hop(260, 270, bubble(2.4)), hop(470, 290)],
    ['New: tap in the air\nto flutter!', 'New: click or SPACE in\nthe air to flutter!'], { teach: true, misses: 2 }),
  // the first family of the Waterfall
  level(4, 1, [hop(200, 270), hop(490, 280, owl(1.3)), hop(250, 280), hop(480, 270, bubble(2.2)), hop(280, 290, GOLD), hop(510, 280, owl(1.4)), hop(300, 260, F),
    hop(520, 280, move(70, 1.1)), hop(260, 270)],
    'Leaping fish! Throw\nwhen they dive', { teach: true, misses: 2, drip: 3 }),
  // Gulp comes riding up the water
  level(4, 0.98, [hop(200, 260), hop(460, 270), hop(230, 270, move(60, 1.1)), hop(500, 270), hop(290, 260, F), hop(520, 270), hop(270, 270, bubble(2.3)), hop(440, 290),
    hop(220, 270, GOLD)],
    'The water is rising!\nKeep going up', { teach: true, misses: 2, lick: true, ...RISING(108, 2) }),
  // Gulp's tongue
  level(5, 1.05, [hop(200, 260), hop(400, 260, F), hop(230, 270, bubble(2.3)), hop(470, 290, ACORN), hop(240, 270, { ...ACORN, ...tongue(1) }),
    hop(480, 270, { ...ACORN, ...tongue(1) }), hop(250, 270, bubble(2.4)), hop(480, 290, ACORN), hop(270, 260)],
    'Perfect landings throw\nacorns at Gulp!', { teach: true, misses: 2, boss: { hits: 3, loop: 4 }, ...RISING(70, 1, false) }),
];

const DESERT = [
  level(4, 0.9, [hop(200, 260), hop(490, 270, owl(1.4)), hop(260, 270), hop(500, 280, owl(1.5)), hop(320, 260, F), hop(540, 280, owl(1.6)), hop(260, 270, GOLD),
    hop(480, 280, owl(1.6)), hop(220, 280, move(70, 1.2)), hop(500, 280, hive(2.1)), hop(270, 280, owl(1.7)), hop(470, 270)],
    'A vulture! Throw\nwhen it has passed', { misses: 2 }),
  level(4, 0.94, [hop(200, 260), hop(480, 260, swirl(1.5)), hop(240, 270, swirl(1.7)), hop(500, 270), hop(320, 260, F), hop(530, 270, swirl(1.9)), hop(260, 270, { ...GOLD, ...swirl(1.9) }),
    hop(490, 270), hop(230, 270, swirl(2)), hop(470, 280), hop(250, 270, swirl(2.1)), hop(460, 270)],
    'A sand whirl! The gold\nspot drifts: follow it', { teach: true, misses: 2 }),
  level(4, 0.95, [hop(200, 260), hop(470, 270), hop(230, 270, GOLD), hop(500, 270, swirl(1.8)), hop(310, 260, F), hop(530, 270), hop(250, 280, move(70, 1.2)), hop(480, 270, GOLD),
    hop(220, 270, swirl(2)), hop(490, 280), hop(260, 270, move(70, 1.3)), hop(470, 270), hop(220, 270)],
    'Dusty dawdles, then races:\nbe gone before he does!', { teach: true, misses: 2, chase: { speed: 140, push: 90, from: 2, dash: true } }),
  level(4, 0.98, [hop(530, 280, move(80, 1.3)), hop(230, 280, owl(1.6)), hop(480, 270, swirl(1.9)), hop(240, 280, SPRING), hop(500, 450), hop(310, 260, F), hop(530, 280, owl(1.7)),
    hop(260, 280, { ...GOLD, ...swirl(2) }), hop(480, 280, hive(2.2)), hop(220, 280, move(80, 1.4)), hop(490, 280, owl(1.8)), hop(260, 270, swirl(2.1)), hop(470, 270)],
    'Whirls and a vulture', { misses: 2 }),
  level(6, 1.16, [hop(210, 250, GOLD), hop(490, 260, SPRING), hop(240, 440), hop(480, 250, GOLD), hop(300, 250, { ...GOLD, ...F }), hop(520, 260, SPRING), hop(230, 450),
    hop(430, 250, GOLD), hop(200, 260), hop(480, 250, GOLD), hop(260, 250, GOLD), hop(460, 250)],
    'Land on a mushroom:\nit throws you higher!', { teach: true }),
  level(5, 0.96, [hop(540, 290, owl(1.7)), hop(210, 290, swirl(2)), hop(470, 290, move(90, 1.4)), hop(200, 290, owl(1.8)), hop(500, 290, GOLD), hop(310, 260, F), hop(540, 290, swirl(2.2)),
    hop(240, 290, hive(2.3)), hop(480, 290, { ...GOLD, ...swirl(2.2) }), hop(220, 290, owl(1.9)), hop(500, 290, move(90, 1.5)), hop(270, 280), hop(490, 290, owl(1.9)), hop(300, 280)],
    'Long, hot throws', { misses: 2 }),
  level(5, 0.97, [hop(200, 270), hop(480, 280, swirl(2)), hop(230, 280, GOLD), hop(490, 280, owl(1.7)), hop(290, 260, F), hop(520, 280), hop(250, 280, swirl(2.1)), hop(480, 280, GOLD),
    hop(220, 280, SPRING), hop(490, 460), hop(240, 280, owl(1.8)), hop(480, 280, { ...GOLD, ...swirl(2.2) }), hop(290, 280), hop(470, 280, move(70, 1.4)), hop(250, 270)],
    'The deep canyon', { misses: 2, chase: { speed: 158, push: 80, from: 1, dash: true } }),
  level(5, 1.13, [hop(200, 260, ACORN), hop(480, 270, shot(1)), hop(250, 270, { ...ACORN, ...shot(1) }), hop(430, 260, F), hop(200, 270, swirl(1.9)), hop(470, 270, ACORN),
    hop(230, 270, shot(1.1)), hop(490, 270, { ...ACORN, ...shot(1.1) }), hop(260, 270, swirl(2)), hop(480, 270, ACORN), hop(220, 270, shot(1.2)), hop(480, 270, { ...ACORN, ...shot(1.2) }), hop(260, 260)],
    'Perfect landings throw\nacorns at Dusty!', { teach: true, misses: 3, boss: { hits: 4, loop: 4 } }),
];

const ICE = [
  level(4, 1.14, [hop(200, 260), hop(480, 260), hop(250, 270), hop(490, 270), hop(310, 260, F), hop(520, 270), hop(260, 270, GOLD), hop(480, 270, wind(150)),
    hop(230, 270), hop(490, 270, move(60, 1.1)), hop(260, 270, wind(-170)), hop(470, 270)],
    'Icy nests slip!\nLand near the middle', { misses: 2 }),
  level(4, 1.18, [hop(520, 270, wind(170)), hop(240, 270), hop(480, 280, owl(1.1)), hop(230, 270, wind(-190)), hop(420, 260, F), hop(200, 280, owl(1.2)), hop(490, 280, GOLD),
    hop(250, 280, wind(210)), hop(500, 280, move(60, 1.1)), hop(260, 280, owl(1.3)), hop(480, 280, wind(-210)), hop(240, 270), hop(450, 270)],
    'Icicles! Let them\nfall first', { teach: true, misses: 2 }),
  level(4, 1.12, [hop(200, 260), hop(470, 270), hop(240, 270), hop(490, 270, GOLD), hop(310, 260, F), hop(520, 270, wind(160)), hop(260, 270), hop(480, 270, move(50, 1)),
    hop(230, 270, GOLD), hop(480, 270), hop(220, 270, wind(-180)), hop(470, 270), hop(250, 260)],
    'Hurry, but gently!', { misses: 2, chase: { speed: 122, push: 80, from: 2 } }),
  level(4, 1.1, [hop(200, 260, FROST), hop(480, 270), hop(240, 270, FROST), hop(490, 280, owl(1.2)), hop(310, 260, F), hop(530, 270, FROST), hop(260, 280, wind(200)), hop(480, 270, { ...GOLD, ...FROST }),
    hop(220, 280, owl(1.3)), hop(490, 280, move(60, 1.2)), hop(260, 270, FROST), hop(480, 280, owl(1.3)), hop(250, 270)],
    'Frozen in! Let go twice\nto break the ice', { teach: true, misses: 2 }),
  level(6, 1.28, [hop(220, 250, GOLD), hop(490, 260, SPRING), hop(230, 450), hop(470, 250, GOLD), hop(300, 250, { ...GOLD, ...F }), hop(520, 260, bubble(1.9)), hop(260, 290, GOLD),
    hop(480, 260, SPRING), hop(220, 450), hop(460, 250, GOLD), hop(240, 250, GOLD), hop(440, 250)],
    'A sheltered pond'),
  level(5, 1.32, [hop(530, 290, wind(230)), hop(220, 290, snow(1)), hop(480, 280, FROST), hop(240, 290, wind(-250)), hop(490, 290, GOLD), hop(310, 260, F), hop(540, 290, move(80, 1.3)),
    hop(250, 290, owl(1.4)), hop(480, 280, { ...GOLD, ...FROST }), hop(210, 290, wind(260)), hop(490, 290, snow(1.1)), hop(250, 280, FROST), hop(480, 290, wind(-260)), hop(260, 280)],
    'Snowballs! Wait until\none has rolled by', { teach: true, misses: 2 }),
  level(5, 1.25, [hop(200, 270), hop(480, 280, FROST), hop(230, 280, GOLD), hop(490, 280, wind(190)), hop(310, 260, F), hop(530, 280, snow(1.1)), hop(260, 280, FROST), hop(480, 280, GOLD),
    hop(220, 280, move(60, 1.2)), hop(480, 280, wind(-210)), hop(230, 280, FROST), hop(490, 280, GOLD), hop(250, 280), hop(480, 280, wind(220)), hop(260, 270)],
    'The glacier: do not\nstop to rest', { misses: 2, chase: { speed: 136, push: 75, from: 1 } }),
  level(6, 1.28, [hop(200, 260, ACORN), hop(480, 270, shot(1)), hop(250, 270, { ...ACORN, ...shot(1) }), hop(430, 260, F), hop(200, 270, FROST), hop(470, 270, ACORN), hop(230, 270, shot(1.1)),
    hop(490, 270, { ...ACORN, ...shot(1.1) }), hop(260, 270, FROST), hop(480, 270, ACORN), hop(220, 270, shot(1.2)), hop(480, 270, { ...ACORN, ...shot(1.2) }), hop(250, 270), hop(470, 270, ACORN), hop(260, 260)],
    'Two snowballs at a time!\nPerfects hit Grumble', { teach: true, misses: 2, boss: { hits: 4, loop: 4 } }),
];

const VOLCANO = [
  level(4, 0.9, [hop(200, 260), hop(470, 270, CRUMBLE), hop(230, 270), hop(490, 270, CRUMBLE), hop(260, 270, CRUMBLE), hop(480, 270), hop(300, 260, F), hop(530, 270, CRUMBLE), hop(250, 280, GOLD),
    hop(490, 280, move(80, 1.3)), hop(240, 280, CRUMBLE), hop(480, 280), hop(290, 270)],
    'Cracked nests crumble.\nDo not wait too long!', { misses: 2 }),
  level(5, 0.92, [hop(530, 280, CRUMBLE), hop(240, 280, move(80, 1.3)), hop(490, 280, owl(1.3)), hop(230, 280, CRUMBLE), hop(480, 290, GOLD), hop(290, 260, F), hop(530, 290, owl(1.4)), hop(260, 280, CRUMBLE),
    hop(490, 290, move(90, 1.4)), hop(220, 290, GOLD), hop(410, 290), hop(230, 290, owl(1.5)), hop(470, 280, CRUMBLE), hop(250, 270)],
    'Fire sprites leap!\nThrow when they drop', { teach: true, misses: 2 }),
  level(4, 1, [hop(200, 260), hop(470, 270), hop(230, 270, GOLD), hop(490, 280), hop(300, 260, F), hop(530, 280), hop(250, 280, hive(2.1)), hop(480, 280, GOLD), hop(220, 280, move(80, 1.3)),
    hop(490, 280), hop(250, 280, SPRING), hop(490, 460), hop(300, 280), hop(470, 270)],
    'The lava is rising!\nKeep going up', { teach: true, misses: 2, ...RISING(116, 2) }),
  level(5, 0.93, [hop(200, 280, owl(1.4)), hop(490, 290, CRUMBLE), hop(230, 290, move(90, 1.4)), hop(490, 290, owl(1.5)), hop(250, 280, GOLD), hop(430, 260, F), hop(200, 290, CRUMBLE), hop(470, 290, CRUMBLE),
    hop(230, 290, GOLD), hop(490, 290, owl(1.6)), hop(250, 280, CRUMBLE), hop(490, 290, move(90, 1.5)), hop(230, 290, owl(1.6)), hop(420, 270)],
    'The smoking slope', { misses: 2 }),
  level(6, 1.16, [hop(210, 250, GOLD), hop(490, 260, CRUMBLE), hop(250, 250, GOLD), hop(480, 260, SPRING), hop(220, 440), hop(400, 250, { ...GOLD, ...F }), hop(200, 260, GOLD), hop(470, 260, SPRING), hop(220, 450),
    hop(460, 250, GOLD), hop(230, 250, { ...CRUMBLE, ...GOLD }), hop(450, 250)],
    'Warm stones and gold'),
  level(5, 0.99, [hop(540, 300, CRUMBLE), hop(220, 300, move(90, 1.5)), hop(480, 300, owl(1.5)), hop(220, 300, CRUMBLE), hop(490, 300, CRUMBLE), hop(240, 290, GOLD), hop(430, 260, F), hop(200, 300, hive(2.3)),
    hop(490, 300, CRUMBLE), hop(230, 300, move(90, 1.6)), hop(490, 300, { ...owl(1.6), ...GOLD }), hop(240, 290, CRUMBLE), hop(480, 300, CRUMBLE), hop(230, 300), hop(420, 280)],
    'Sparks in the air', { misses: 2 }),
  level(5, 0.94, [hop(200, 270), hop(480, 280, owl(1.4)), hop(230, 280, GOLD), hop(490, 280), hop(290, 260, F), hop(530, 280, HONEY), hop(250, 280), hop(480, 280, { ...owl(1.5), ...GOLD }), hop(220, 280, SPRING),
    hop(490, 460), hop(240, 280, HONEY), hop(480, 280, move(70, 1.4)), hop(220, 280, owl(1.5)), hop(480, 280, GOLD), hop(290, 280), hop(460, 270)],
    'Honey is sticky! Let go\nonce to pull free', { teach: true, misses: 2, ...RISING(122, 1) }),
  level(6, 1.04, [hop(200, 260, ACORN), hop(480, 270, shot(1)), hop(250, 270, { ...ACORN, ...shot(1) }), hop(430, 260, F), hop(200, 270, move(60, 1.2)), hop(470, 270, ACORN), hop(230, 270, shot(1.1)),
    hop(490, 270, { ...ACORN, ...shot(1.1) }), hop(260, 270), hop(480, 270, ACORN), hop(220, 270, shot(1.2)), hop(480, 270, { ...ACORN, ...shot(1.2) }), hop(250, 270, HONEY), hop(470, 270, ACORN), hop(260, 260)],
    'Fireballs from above!\nPerfects hit Sizzle', { teach: true, misses: 3, boss: { hits: 5, loop: 4 }, ...RISING(74, 1, false) }),
];

const AUTUMN = [
  level(5, 0.9, [hop(540, 260, pick(170)), hop(350, 270), hop(530, 270, pick(180)), hop(360, 270), hop(180, 260, F), hop(360, 280, owl(1.5)), hop(540, 270, pick(180)), hop(350, 280),
    hop(180, 280, pick(520)), hop(350, 280, GOLD), hop(540, 280, owl(1.6)), hop(350, 280), hop(540, 270, pick(180)), hop(350, 270)],
    ['Two nests! Tap near\nthe one you want', 'Two nests! Arrow keys\npick one']),
  level(5, 0.88, [hop(540, 270, fake(180)), hop(350, 270), hop(180, 270, fake(530)), hop(360, 280, owl(1.6)), hop(180, 260, F), hop(360, 280), hop(540, 270, fake(180)), hop(350, 280, GOLD),
    hop(170, 280, fake(520)), hop(360, 280, move(80, 1.3)), hop(540, 280, fake(180)), hop(350, 280, hive(2.2)), hop(180, 280, fake(540)), hop(360, 280, GOLD), hop(540, 270)],
    ['One nest is a trick! Tap\nor SLIDE to the real one', 'One nest is a trick!\nArrow keys pick the real one'], { teach: true, misses: 2 }),
  level(5, 0.88, [hop(200, 270), hop(360, 270), hop(540, 280, pick(180)), hop(360, 280), hop(180, 260, F), hop(360, 280, GOLD), hop(180, 280, fake(530)), hop(350, 280), hop(540, 280, GOLD),
    hop(350, 280, move(70, 1.3)), hop(540, 280, fake(170)), hop(350, 280), hop(190, 280, pick(530)), hop(350, 270)],
    'Snatch is quick!\nChoose and go', { chase: { speed: 146, push: 85, from: 2 } }),
  level(5, 0.9, [hop(540, 290, fake(180)), hop(360, 290, CRUMBLE), hop(540, 290, pick(180)), hop(350, 290, owl(1.7)), hop(180, 260, F), hop(360, 290, move(90, 1.4)), hop(180, 290, fake(540)), hop(350, 290, { ...owl(1.7), ...GOLD }),
    hop(540, 290, CRUMBLE), hop(350, 290), hop(180, 290, pick(530)), hop(350, 290, hive(2.3)), hop(540, 290, fake(170)), hop(350, 270)],
    'Tricks and crows', { misses: 2 }),
  level(7, 1.16, [hop(540, 250, pick(180)), hop(360, 250, GOLD), hop(540, 260, SPRING), hop(280, 440), hop(470, 250, { ...GOLD, ...F }), hop(210, 250, GOLD), hop(360, 260, GOLD), hop(180, 260, pick(540)),
    hop(360, 250, GOLD), hop(190, 260, SPRING), hop(460, 450), hop(250, 250, GOLD), hop(440, 250)],
    'Falling leaves'),
  level(6, 0.88, [hop(540, 300, move(90, 1.4)), hop(360, 300, owl(1.8)), hop(180, 300, fake(540)), hop(360, 300, move(100, 1.5)), hop(180, 300, GOLD), hop(380, 260, F), hop(190, 300, hive(2.4)), hop(360, 300, CRUMBLE),
    hop(540, 300, pick(170)), hop(350, 300, { ...owl(1.8), ...GOLD }), hop(180, 300, fake(530)), hop(360, 300, CRUMBLE), hop(190, 300, move(90, 1.5)), hop(360, 300, owl(1.9)), hop(540, 300, fake(180)), hop(350, 280)],
    'The windfall', { misses: 2 }),
  level(6, 0.87, [hop(190, 280), hop(350, 280), hop(540, 290, fake(180)), hop(360, 290, GOLD), hop(180, 260, F), hop(360, 290, owl(1.7)), hop(180, 290, fake(540)), hop(350, 290, HONEY), hop(540, 290, GOLD),
    hop(350, 290, move(70, 1.3)), hop(540, 290, pick(180)), hop(360, 290, owl(1.8)), hop(540, 290, fake(170)), hop(350, 290, GOLD), hop(180, 290, HONEY), hop(350, 280)],
    'The tall oak', { misses: 2, chase: { speed: 152, push: 80, from: 1 } }),
  level(6, 1, [hop(200, 260, ACORN), hop(480, 270, shot(1)), hop(250, 270, { ...ACORN, ...shot(1) }), hop(430, 260, F), hop(200, 270, ACORN), hop(360, 270, shot(1)), hop(540, 270, fake(180)), hop(350, 270, ACORN),
    hop(530, 270, shot(1.1)), hop(260, 270, { ...ACORN, ...shot(1.1) }), hop(480, 270), hop(220, 270, { ...ACORN, ...shot(1.2) }), hop(360, 270), hop(180, 270, fake(530)), hop(360, 270, ACORN), hop(180, 260)],
    'His chestnut comes back!\nPerfects hit Snatch', { teach: true, misses: 3, boss: { hits: 5, loop: 4 } }),
];

const STORM = [
  level(4, 1.05, [hop(200, 260), hop(480, 260, gust(390)), hop(250, 270), hop(500, 270, gust(-400)), hop(310, 260, F), hop(540, 270), hop(260, 270, gust(400)), hop(490, 270, GOLD),
    hop(230, 270), hop(480, 280, gust(-410)), hop(290, 270), hop(480, 280, gust(410)), hop(230, 270)],
    'Gusts! Throw when\nthe wind drops', { misses: 2 }),
  level(4, 0.94, [hop(200, 260), hop(480, 270, bolt(4.6)), hop(240, 270), hop(500, 280, bolt(4.4)), hop(250, 280, GOLD), hop(430, 260, F), hop(200, 280, bolt(4.2)), hop(480, 280),
    hop(230, 280, bolt(4)), hop(490, 280, { ...GOLD, ...bolt(4) }), hop(250, 280), hop(470, 280, bolt(3.8)), hop(230, 280, bolt(3.8)), hop(450, 270)],
    'Lightning! When the\ncloud glows, be gone', { teach: true, misses: 2 }),
  level(4, 0.87, [hop(200, 260), hop(470, 270), hop(230, 280, move(70, 1.3)), hop(490, 280, GOLD), hop(310, 260, F), hop(530, 280, bolt(4.2)), hop(250, 280), hop(480, 280, owl(1.5)),
    hop(220, 280, GOLD), hop(490, 280, bolt(4)), hop(240, 280, move(80, 1.4)), hop(480, 280), hop(220, 280, owl(1.6)), hop(470, 270)],
    'Rumble is close.\nKeep moving!', { misses: 2, chase: { speed: 136, push: 80, from: 2 } }),
  level(5, 0.97, [hop(530, 290, gust(400)), hop(230, 290, bolt(4)), hop(480, 290, move(90, 1.4)), hop(220, 290, gust(-410)), hop(490, 280, GOLD), hop(290, 260, F), hop(530, 290, owl(1.7)),
    hop(250, 290, bolt(3.8)), hop(490, 290, { ...GOLD, ...bolt(3.8) }), hop(220, 290), hop(480, 290, gust(420)), hop(290, 290), hop(490, 290, bolt(3.8)), hop(260, 270)],
    'Wind and lightning', { misses: 2 }),
  level(6, 1.16, [hop(210, 250, GOLD), hop(490, 260, SPRING), hop(230, 450), hop(470, 250, GOLD), hop(300, 250, { ...GOLD, ...F }), hop(520, 260, bubble(1.9)), hop(260, 290, GOLD),
    hop(480, 250, gust(390)), hop(220, 260, SPRING), hop(480, 450), hop(250, 250, GOLD), hop(450, 250)],
    'The eye of the storm'),
  // the storm garden: lightning over nearly every nest, and big leaves here and there that keep it off. Under a leaf
  // there is time to wait for a gust or a cloud to pass; out in the open there is not
  level(5, 0.96, [hop(200, 260), hop(480, 270, cover(4.4)), hop(240, 270, bolt(4.4)), hop(500, 280, cover(4.2)), hop(250, 280, { ...gust(400), ...GOLD }), hop(480, 280, bolt(4.2)),
    hop(230, 280, cover(4)), hop(490, 280, move(80, 1.3)), hop(250, 280, { ...GOLD, ...bolt(4) }), hop(470, 280), hop(230, 280, cover(4)), hop(490, 290, owl(1.6)),
    hop(250, 290, bolt(3.9)), hop(480, 280, cover(3.9)), hop(300, 260, F), hop(530, 290, cover(3.8)), hop(250, 290, gust(-410)), hop(430, 280)],
    'Big leaves keep the\nlightning off you!', { teach: true, misses: 2 }),
  level(5, 0.97, [hop(200, 270), hop(480, 280, bolt(4)), hop(230, 280, GOLD), hop(490, 290, owl(1.7)), hop(290, 260, F), hop(530, 290, bolt(3.9)), hop(250, 290), hop(480, 290, HONEY), hop(220, 290, move(80, 1.4)),
    hop(490, 290, GOLD), hop(230, 290, owl(1.8)), hop(480, 290, bolt(3.8)), hop(220, 290, SPRING), hop(480, 470), hop(290, 290), hop(480, 280)],
    'The downpour:\nhe is right behind you', { misses: 2, chase: { speed: 150, push: 78, from: 1 } }),
  level(6, 1.08, [hop(200, 260, ACORN), hop(470, 270, shot(1)), hop(250, 270, { ...ACORN, ...shot(1) }), hop(430, 260, F), hop(200, 270, bolt(4.2)), hop(460, 270, ACORN), hop(230, 270, shot(1.1)),
    hop(470, 270, { ...ACORN, ...shot(1.1) }), hop(260, 270, bolt(4)), hop(460, 270, ACORN), hop(220, 270, shot(1.2)), hop(460, 270, { ...ACORN, ...shot(1.2) }), hop(250, 270), hop(460, 270, ACORN), hop(260, 260)],
    'Two bolts, one after\nthe other. Hit Rumble!', { teach: true, misses: 3, boss: { hits: 5, loop: 4 } }),
];

const NIGHT = [
  level(4, 0.92, [hop(200, 260), hop(480, 260, FADE), hop(250, 270), hop(500, 270, FADE), hop(310, 260, F), hop(530, 270, FADE), hop(330, 270, GOLD), hop(490, 270, FADE),
    hop(230, 270, move(70, 1.2)), hop(480, 280, FADE), hop(240, 270, FADE), hop(460, 270)],
    'Lantern flowers! A nest is\nthere while its light is on', { misses: 2, dark: 0.35 }),
  level(4, 0.9, [hop(200, 260, PORTAL), hop(480, 440), hop(250, 270, GOLD), hop(490, 270, FADE), hop(310, 260, F), hop(530, 280, PORTAL), hop(240, 460), hop(480, 280, owl(1.6)),
    hop(220, 280, { ...GOLD, ...FADE }), hop(490, 280, PORTAL), hop(230, 470), hop(430, 280), hop(220, 280, move(70, 1.4)), hop(450, 270)],
    'Into the wreath, and out\nof another one!', { teach: true, misses: 2, dark: 0.35 }),
  level(4, 0.95, [hop(200, 260), hop(470, 270), hop(230, 280, GOLD), hop(490, 280, PORTAL), hop(240, 450), hop(430, 260, F), hop(230, 280), hop(480, 280, owl(1.6)), hop(220, 280, GOLD),
    hop(490, 280, move(80, 1.4)), hop(240, 280, PORTAL), hop(490, 460), hop(230, 280, CRUMBLE), hop(470, 270)],
    'Murk brings the dark.\nStay ahead of him!', { teach: true, misses: 2, dark: 0.62, glowTrail: true, chase: { speed: 138, push: 80, from: 2 } }),
  level(5, 0.8, [hop(540, 280, fake(180)), hop(350, 290, FADE), hop(180, 280, pick(520)), hop(350, 290, owl(1.7)), hop(180, 260, F), hop(360, 290, GOLD), hop(540, 290, FADE), hop(350, 290, move(80, 1.4)),
    hop(180, 290, fake(530)), hop(350, 290, { ...GOLD, ...FADE }), hop(540, 290, PORTAL), hop(280, 450), hop(460, 290, FADE), hop(250, 270)],
    'Choose by lantern light', { misses: 2, dark: 0.5 }),
  // the glade of lanterns: a perfect landing lights the next one for good (chain)
  level(7, 1.12, [hop(210, 250, GOLD), hop(490, 260, FADE), hop(250, 260, FADE), hop(470, 250, GOLD), hop(240, 260, FADE), hop(490, 260, PORTAL), hop(240, 440), hop(470, 260, FADE),
    hop(250, 260, FADE), hop(480, 250), hop(230, 250, GOLD), hop(490, 260, FADE), hop(250, 260, { ...FADE, ...GOLD }), hop(480, 260, PORTAL), hop(230, 450), hop(470, 260, FADE),
    hop(290, 250, F), hop(510, 260, FADE), hop(260, 250, GOLD), hop(480, 260, FADE), hop(270, 250)],
    'A perfect landing lights\nthe next lantern!', { teach: true, chain: true, dark: 0.3 }),
  // the last trial: four short tests one after the other, never all at once; it only gets dark for the last
  level(5, 1.01, [hop(200, 260), hop(480, 280, owl(1.6)), hop(240, 280, hive(2.2)), hop(490, 280, move(80, 1.4)), hop(250, 270, GOLD),
    hop(480, 280, { ice: true }), hop(230, 280, FROST), hop(490, 280, { ice: true, ...GOLD }), hop(250, 280, HONEY), hop(470, 270),
    hop(230, 290, gust(400)), hop(490, 290, bolt(4)), hop(250, 290, CRUMBLE), hop(480, 280, GOLD),
    hop(230, 280, FADE), hop(490, 270, PORTAL), hop(240, 450), hop(440, 260, F), hop(200, 280, { ...FADE, ...GOLD }), hop(470, 280)],
    'Four tests: everything\nyou have learned', { misses: 2, dark: 0.45, darkFrom: 14, signs: { 0: '1: TIMING', 5: '2: STEADY HANDS', 10: '3: WILD WEATHER', 14: '4: MAGIC' } }),
  level(6, 0.93, [hop(200, 270), hop(480, 280, owl(1.7)), hop(230, 280, GOLD), hop(490, 290, PORTAL), hop(250, 460), hop(430, 260, F), hop(230, 290), hop(480, 290, bolt(4)), hop(230, 290, GOLD),
    hop(490, 290, owl(1.8)), hop(240, 290, HONEY), hop(480, 290, move(80, 1.5)), hop(220, 290, PORTAL), hop(480, 470), hop(240, 290, GOLD), hop(490, 290, CRUMBLE), hop(260, 280)],
    'The longest night', { misses: 2, dark: 0.7, chase: { speed: 150, push: 76, from: 1 } }),
  level(6, 1.04, [hop(200, 260, ACORN), hop(470, 270, shot(1)), hop(250, 270, { ...ACORN, ...shot(1) }), hop(430, 260, F), hop(200, 270, FADE), hop(460, 270, ACORN), hop(230, 270, shot(1.1)),
    hop(470, 270, { ...ACORN, ...shot(1.1) }), hop(250, 270, FADE), hop(460, 270, ACORN), hop(220, 270, shot(1.15)), hop(460, 270, { ...ACORN, ...shot(1.15) }), hop(230, 270, GOLD), hop(460, 270, ACORN), hop(260, 260)],
    'Murk hides the light.\nEvery hit brings it back!', { teach: true, misses: 3, dark: 0.72, boss: { hits: 6, loop: 4 } }),
];

// every nest of the Ice Land is slippery, except the wicker ones under a feather (and mushrooms and bubbles)
const iced = (list) => list.map((l) => ({ ...l, hops: l.hops.map((h) => (h.feather ? { plain: true, ...h } : h.spring || h.bubble ? h : { ice: true, ...h })) }));

// ---- fitting a world's levels to its throws ----
// A mushroom's hop and the far nest it flings the egg to are one throw.
export const throwsOf = (hops) => hops.length - hops.filter((h) => h.spring).length;
const flip = (h) => ({ ...h, x: 720 - h.x, ...(h.choice && { choice: 720 - h.choice }), ...(h.fake && { fake: 720 - h.fake }),
  ...(h.wind && { wind: -h.wind }), ...(h.gust && { gust: -h.gust }) });
const xs = (h) => [h.x, h.choice, h.fake].filter((v) => v !== undefined);
const close = (a, b) => [a.x, a.choice].filter((v) => v !== undefined).some((x) => xs(b).some((y) => Math.abs(x - y) < 150));
const timed = (h) => ['creature', 'gust', 'fade', 'hive', 'snow', 'net', 'tongue', 'shot'].some((k) => h[k]);
// may hop b follow hop a? (the rules of tools/check-levels.mjs that look at the hop before)
export const joins = (a, b) => !close(a, b) && !(a.crumble && (timed(b) || b.feather)) && !(a.bolt && !a.cover && (timed(b) || b.feather || b.swirl))
  && !(a.bubble && (timed(b) || b.feather || b.choice || b.wind || b.fade || b.spring)) && !(b.swirl && (a.move || a.crumble || a.bubble))
  && !(b.fake && (a.crumble || a.bubble)) && !((a.honey || a.frost) && b.fade) && !(b.feather && (a.move || a.choice || a.fake));
const plain = (u) => u.every((h) => Object.keys(h).every((k) => k === 'x' || k === 'gap' || k === 's'));
const end = (u) => u[u.length - 1];
const flipAll = (list) => list.map((u) => u.map(flip));
// The later worlds were made with eight longer or shorter levels; this takes a run of hops out (the plainest, from
// the end of the level backwards) or plays a run of its own hops again before home, until it asks for `throws`.
// The first hop, home, the feather and the hop a boss level goes back to stay. Where the hops either side of the
// cut would not go together, the rest of the level is mirrored, or another run is taken.
function fit(l, throws) {
  let units = [];
  l.hops.forEach((h, i) => (i > 0 && l.hops[i - 1].spring ? units[units.length - 1].push(h) : units.push([h])));
  const loopHop = l.boss ? l.hops[l.boss.loop] : null;
  const acorns = () => units.filter((u) => u.some((h) => h.acorn)).length;
  const fixed = (u) => u.some((h) => h.feather || h.high || h === loopHop || (h.acorn && acorns() <= l.boss.hits + 1));
  // a run of units ending at a and starting at b, with the rest either way round: the units, or null
  const glue = (head, mid, tail) => {
    for (const m of [mid, flipAll(mid)]) {
      const left = m.length ? m : tail;
      if (left.length && !joins(end(head[head.length - 1]), left[0][0])) continue;
      for (const t of [tail, flipAll(tail)]) {
        if (m.length && t.length && !joins(end(m[m.length - 1]), t[0][0])) continue;
        if (!m.length && t !== tail && !joins(end(head[head.length - 1]), t[0][0])) continue;
        return [...head, ...m, ...t];
      }
    }
    return null;
  };
  while (units.length > throws) {
    const d = units.length - throws;
    let done = null;
    for (const len of [...Array(d).keys()].map((i) => d - i).concat(d + 1)) { // one too many, if need be: one goes back in below
      if (done) break;
      const starts = units.map((u, k) => k).reverse().filter((k) => k >= 1 && k + len <= units.length - 1 && !units.slice(k, k + len).some(fixed));
      starts.sort((x, y) => units.slice(y, y + len).filter(plain).length - units.slice(x, x + len).filter(plain).length);
      for (const k of starts) if ((done = glue(units.slice(0, k), [], units.slice(k + len)))) break;
    }
    if (!done) break;
    units = done;
  }
  while (units.length < throws) {
    const d = throws - units.length, homeAt = units.length - 1;
    let done = null;
    // a run of the level's own hops played again: best just before home, else as late as it fits
    for (let len = Math.min(d, homeAt - 1); len >= 1 && !done; len--) {
      const mid = Math.floor(homeAt / 2);
      const starts = units.map((u, k) => k).filter((k) => k >= 1 && k + len <= homeAt && !units.slice(k, k + len).some((u) => u.some((h) => h.feather || h.high)))
        .sort((x, y) => Math.abs(x - mid) - Math.abs(y - mid));
      for (let at = homeAt; at >= 2 && !done; at--) {
        for (const k of starts) {
          const copy = units.slice(k, k + len).map((u) => u.map((h) => ({ ...h })));
          if ((done = glue(units.slice(0, at), copy, units.slice(at)))) break;
        }
      }
    }
    if (!done) break;
    units = done;
  }
  const hops = units.flat();
  if (!l.boss) return { ...l, hops };
  // the boss goes back to a hop with an acorn on the part that repeats, and that part has to join up
  const was = Math.max(1, hops.findIndex((h) => h === loopHop || (h.gap === loopHop.gap && h.acorn === loopHop.acorn && (h.x === loopHop.x || h.x === 720 - loopHop.x))));
  const ok = (k) => hops.slice(k, -1).some((h) => h.acorn) && hops.length - 1 - k >= 2 && joins(hops[hops.length - 2], hops[k]);
  const loop = hops.map((h, k) => k).filter((k) => k >= 1 && ok(k)).sort((x, y) => Math.abs(x - was) - Math.abs(y - was))[0] ?? was;
  return { ...l, hops, boss: { ...l.boss, loop } };
}
// `keep`: which of the eight old levels stay, in order; `throws`: what each one asks for
const world = (list, keep, throws) => keep.map((k, i) => fit(list[k], throws[i]));

// world index (into WORLDS) -> its levels, in order. The throws: FLEDGE-CAMPAIGN-PLAN.md section 1.
export const WORLD_LEVELS = [
  MEADOW,
  WATERFALL,
  world(DESERT, [0, 1, 2, 4, 6, 7], [10, 10, 11, 11, 11, 11]),
  world(iced(ICE), [0, 1, 2, 3, 5, 7], [12, 12, 12, 12, 12, 12]),
  world(VOLCANO, [0, 1, 2, 3, 4, 6, 7], [14, 14, 14, 15, 15, 15, 15]),
  world(AUTUMN, [0, 1, 2, 3, 4, 6, 7], [15, 15, 15, 16, 16, 16, 16]),
  world(STORM, [0, 1, 2, 3, 4, 5, 6, 7], [17, 17, 17, 18, 18, 18, 18, 18]),
  world(NIGHT, [0, 1, 2, 3, 4, 5, 6, 7], [18, 18, 18, 19, 19, 19, 19, 20]),
];

// Where the feather hangs, when not where the level was made with it: early, in the middle or late, so that nobody can
// guess it. level number: [nest number, its x, its gap, how]. how: 'high' (only a flutter reaches it) or 'prize' (over
// the harder of two nests). It needs a short sideways hop, so that hop is reshaped; what was on it goes to the old place.
export const FEATHERS = {
  8: [6, 520, 260, 'high'], 11: [9, 230, 260, 'high'], 12: [9, 250, 250], 13: [11, 260, 260],
  14: [10, 470, 260], 16: [9, 250, 260], 17: [7, 480, 250, 'high'], 18: [10, 460, 260], 19: [9, 250, 260],
  20: [11, 440, 260], 22: [10, 480, 250], 23: [11, 410, 260], 24: [13, 300, 260], 25: [11, 260, 250],
  26: [15, 260, 260, 'high'], 27: [14, 450, 250], 29: [9, 0, 0, 'prize'], 30: [9, 170, 260], 31: [14, 0, 0, 'prize'],
  32: [11, 180, 260], 33: [12, 250, 260], 34: [11, 0, 0, 'prize'], 35: [9, 530, 260], 36: [14, 490, 260, 'high'],
  37: [12, 470, 260], 38: [10, 450, 250], 39: [12, 290, 260], 40: [17, 250, 260], 42: [15, 290, 260],
  43: [7, 230, 260], 44: [13, 330, 260], 45: [20, 430, 260], 46: [15, 260, 250], 47: [20, 260, 260],
  50: [16, 470, 250], 51: [9, 250, 260],
};
const OLD = ['x', 'gap', 'ice', 's', 'sweet'];
export function moveFeather(l, [nest, x, gap, how]) {
  const to = nest - 1, from = l.hops.findIndex((h) => h.feather);
  const hops = l.hops.map((h) => ({ ...h }));
  const ice = hops.some((h) => h.ice), kept = (h) => Object.fromEntries(Object.entries(h).filter(([k]) => OLD.includes(k)));
  const extras = (h) => Object.fromEntries(Object.entries(h).filter(([k]) => ![...OLD, 'feather', 'high', 'plain'].includes(k)));
  const was = extras(hops[from]), now = how === 'prize' ? {} : extras(hops[to]);
  hops[from] = { ...kept(hops[from]), ...(ice && { ice: true }), ...(to === from ? {} : now) };
  if (how === 'prize') hops[to].prize = true;
  else {
    const { ice: slippery, ...rest } = kept(hops[to]);
    hops[to] = { ...rest, x, gap, ...(to === from ? was : {}), feather: true, ...(slippery && { plain: true }), ...(how === 'high' && { high: true }) };
  }
  return { ...l, hops: lastChance(hops) };
}
// The jump home is made short and sideways, so that a feather missed late in the level can hang there once more
// (see secondChance), where the nest before it allows that.
function lastChance(hops) {
  const n = hops.length - 1, from = hops[n - 1];
  if (hops.some((h) => h.acorn) || ['move', 'choice', 'fake', 'crumble', 'bolt', 'spring', 'bubble', 'feather'].some((k) => from[k])) return hops;
  return [...hops.slice(0, n), { ...hops[n], x: from.x + (from.x < 360 ? 190 : -190), gap: 250 }];
}
WORLD_LEVELS.reduce((n, list) => {
  list.forEach((l, k) => { if (FEATHERS[n + k + 1]) list[k] = moveFeather(l, FEATHERS[n + k + 1]); });
  return n + list.length;
}, 0);
export const SIZES = WORLD_LEVELS.map((list) => list.length);
export const LEVELS = WORLD_LEVELS.flatMap((list, world) => list.map((l, step) => ({ ...l, world, step, size: list.length, id: WORLDS[world].uid * ID_STRIDE + step })));
const STARTS = SIZES.map((n, w) => SIZES.slice(0, w).reduce((a, b) => a + b, 0));

// where each world's levels are in LEVELS
export const firstOf = (w) => STARTS[w];
export const sizeOf = (w) => SIZES[w];
export const lastOf = (w) => STARTS[w] + SIZES[w] - 1;
// the first half of a world carries the first family's egg (the larger half when the count is odd)
export const halfOf = (w) => Math.ceil(SIZES[w] / 2);
export const isLast = (l) => l.step === l.size - 1;
// the level with the first (or second) family's nest at its end
export const reunionOf = (w, second = false) => (second ? lastOf(w) : firstOf(w) + halfOf(w) - 1);
// How far along its world the egg is, 0 to 1, each level an equal part of it; from the level's report (GameScene.report).
// Within a level the nests landed on count, against the thief the hits, and the last throw home as one more. Only a level
// that is won fills its part.
export function worldProgress({ index, landed, total, boss, hits, won }) {
  const l = LEVELS[index], part = won ? 1 : Math.min(0.98, boss ? hits / (boss + 1) : landed / total);
  return Math.max(0, Math.min(1, (l.step + part) / l.size));
}
// The retry perch: in a long level (12 throws or more) the hop about halfway, a
// still, plain nest, where a try after a fall starts again. Its hop index, or -1. The longest chases (14 throws or more)
// have one too, so that a fall near the end does not take everything; the thief starts again from below.
const STILL = ['move', 'fade', 'crumble', 'bubble', 'spring', 'choice', 'fake', 'honey', 'frost', 'bolt', 'feather', 'high', 'acorn'];
export function perchOf(l) {
  if (throwsOf(l.hops) < (l.chase || l.flood ? 14 : 12) || l.boss) return -1;
  const mid = Math.floor(l.hops.length / 2);
  for (const flung of [false, true]) { // a nest the egg is flung to only if there is no other
    for (const d of [0, 1, -1, 2, -2, 3, -3, 4]) {
      const k = mid + d, h = l.hops[k];
      if (h && k > 0 && k < l.hops.length - 1 && !!l.hops[k - 1].spring === flung && !STILL.some((s) => h[s])) return k;
    }
  }
  return -1;
}
// the index of the level with this id, or -1
export const indexOfId = (id) => LEVELS.findIndex((l) => l.id === id);
// Saves from when every world had eight levels: the old step whose progress a level of a world of `size` levels takes
// over (the same part of the way through, never one further on, and the last always the last).
export const oldStepOf = (size, step) => Math.round(((step + 1) * 8) / size) - 1;

// The nests of one level with their places worked out, and where the feather hangs.
export function layout(index) {
  const l = LEVELS[index];
  let y = START.y;
  const start = { ...START, scale: l.startScale ?? l.scale };
  let prev = start;
  let feather = null;
  const nests = l.hops.map((h, i) => {
    y -= h.gap;
    const home = i === l.hops.length - 1;
    const least = h.high ? 1.5 : h.feather ? FEATHER_SCALE : home ? HOME_SCALE : 0;
    const scale = Math.max(h.s ?? l.scale, least);
    const nest = { ...h, y, scale, home };
    if (h.choice) nest.alt = { x: h.choice, y: y - CHOICE_RISE, scale: scale * CHOICE_SCALE, ice: h.ice };
    nest.sweet = h.sweet ?? (index >= SPOT_MOVES_FROM ? SPOTS[(index * 3 + i * 7) % SPOTS.length] : POWER_CENTER);
    if (h.swirl) nest.sweet = Math.max(0.54, Math.min(0.66, nest.sweet)); // room to drift either way
    if (h.feather) {
      const spot = (h.high ? highSpot : featherSpot)(prev, nest, h.wind || 0);
      // keep the feather's mark on the ring, whichever way the gold spot has moved
      if (spot?.hi) nest.sweet = onRing(nest.sweet, spot);
      // rise: how far above the nest it is thrown from, so it stays right after a harder nest was chosen
      if (spot) feather = { ...spot, rise: spot.y - prev.y, hop: i };
    }
    if (h.prize) feather = { x: h.choice, rise: -h.gap - CHOICE_RISE - 62, hop: i, prize: true };
    prev = nest;
    return nest;
  });
  if (feather) {
    const after = Math.max(feather.hop, l.boss ? l.boss.loop : 0);
    [true, false].some((quiet) => nests.some((n, i) => i > after && (n.again = secondChance(nests[i - 1], n, quiet))));
  }
  return { ...l, start, nests, feather };
}

export const onRing = (sweet, spot) => Math.max(POWER_CENTER + 0.12 - spot.lo, Math.min(sweet, POWER_CENTER + 0.96 - spot.hi));

// A missed feather hangs once more (in a boss level, once a round) over the next nest with room for it, a quiet one if there is any.
// This is that nest as it is then: wide, not slippery, and with the feather's place in `spot`. Or null.
const BUSY = ['move', 'creature', 'gust', 'fade', 'hive', 'snow', 'net', 'tongue', 'shot', 'swirl', 'fake', 'acorn', 'spring', 'bubble', 'choice'], LIVELY = ['home', 'honey', 'frost', 'bolt', 'crumble', 'gold'];
export function secondChance(prev, n, quiet) {
  if (BUSY.some((k) => n[k]) || (quiet && LIVELY.some((k) => n[k])) || ['move', 'choice', 'fake', 'crumble', 'bolt', 'spring', 'bubble'].some((k) => prev[k])) return null;
  const to = { ...n, scale: Math.max(n.scale, FEATHER_SCALE), ice: false, plain: n.plain || n.ice };
  const spot = featherSpot(prev, to, n.wind || 0);
  return spot && { ...to, sweet: onRing(n.sweet, spot), spot: { ...spot, rise: spot.y - prev.y } };
}
