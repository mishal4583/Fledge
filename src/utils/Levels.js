// Journey mode: hand-made levels, eight to a world. Every level is the same on every attempt.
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
//   sweet: where the gold spot sits on the ring (0.4–0.78; from level 3 on it moves by itself if not given)
//   hive: a beehive swinging across, at this speed      honey: sticky, the first release only pulls the egg free
//   spring: a mushroom, which flings the egg on to the next nest by itself (so that one is far and plain)
//   high: (with feather) the feather hangs where only a flutter reaches it
//   bubble: no nest but a bubble, which carries the egg up and sways at this speed; a tap drops it into the next nest
//   swirl: a sand whirl: the gold spot drifts along the ring, at this speed      frost: frozen in, it takes two releases to break free
//   fake: x of a second nest at the same height that is a trick and falls apart
//   bolt: lightning strikes this nest every so many seconds, also while you sit in it
//   portal: (with spring, and like it) a wreath: in at one, out of another above the next nest     snow: a snowball off a ledge, at this speed
//   acorn: boss levels: a perfect here hits the thief     net, tongue, shot: boss levels: what he throws across, at this speed
// And for a whole level: chase { speed, push, from, dash } (dash: he dawdles and races in turns), flood { speed, from, rider } (rising water; rider: the thief sits on it),
// boss { hits, loop }, misses, dark (0–1: how dark it is away from the egg), teach (the hint stays for two throws). Who the thief is: utils/Villains.js.
// The fairness rules (which of these may share a hop or follow one another) are in tools/check-levels.mjs.
//
// Each world is a wave: 1 shows the new thing, 2–3 practise it, 4 mixes, 5 is a breather, 6–7 are the
// hardest and 8 is the flock level: longer, with the world's creature.
import { featherSpot, highSpot, POWER_CENTER } from './Throw.js';

export const PER_WORLD = 8;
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
const SPOTS = [0.51, 0.66, 0.44, 0.74, 0.57, 0.7, 0.42, 0.62, 0.76, 0.48];

const MEADOW = [
  level(2, 1.1, [hop(200, 250), hop(500, 260), hop(340, 250, F), hop(530, 260), hop(330, 260, GOLD), hop(160, 260), hop(400, 270), hop(230, 260)],
    'Carry the little egg home!'),
  level(3, 1.08, [hop(530, 260), hop(280, 260), hop(460, 260, F), hop(190, 260, GOLD), hop(450, 260), hop(220, 260), hop(480, 260, GOLD), hop(310, 260)],
    'Golden egg: a perfect counts twice', { chase: { speed: 125, push: 90, from: 2 } }),
  level(3, 1.06, [hop(190, 260), hop(480, 260, at(0.66)), hop(310, 260, { ...at(0.58), ...F }), hop(530, 270, at(0.42)), hop(260, 270, at(0.72)),
    hop(470, 270, { ...at(0.46), ...GOLD }), hop(200, 270, at(0.64)), hop(500, 270, at(0.76)), hop(330, 260, at(0.5))],
    'The gold spot moves!\nLook before you let go', { teach: true }),
  level(3, 1.12, [hop(530, 260, hive(1.7)), hop(240, 270), hop(500, 270, hive(1.8)), hop(220, 270), hop(400, 260, F), hop(170, 270),
    hop(470, 270, GOLD), hop(230, 270), hop(510, 270, hive(1.9)), hop(330, 270)],
    'Beehive! Throw when\nit swings away', { teach: true }),
  level(4, 1.04, [hop(220, 260, SPRING), hop(480, 440), hop(250, 270, GOLD), hop(520, 280, SPRING), hop(260, 460), hop(430, 260, F),
    hop(190, 290, GOLD), hop(460, 280, hive(1.9)), hop(220, 280, SPRING), hop(500, 480), hop(330, 260, GOLD), hop(170, 270)],
    'Land on a mushroom:\nit throws you higher!', { teach: true }),
  level(3, 1.07, [hop(200, 270), hop(400, 270, { ...at(0.51), feather: true, high: true }), hop(200, 270, hive(1.9)), hop(500, 280), hop(250, 280, owl(1.2)), hop(520, 280, GOLD),
    hop(280, 280, hive(2.1)), hop(490, 280), hop(200, 280, owl(1.4)), hop(470, 280), hop(260, 270)],
    ['New: tap in the air\nto flutter!', 'New: click or SPACE in\nthe air to flutter!'], { teach: true }),
  level(4, 0.89, [hop(520, 260, HONEY), hop(240, 260), hop(480, 260, HONEY), hop(220, 270), hop(410, 260, F), hop(190, 260, { ...GOLD, ...HONEY }), hop(470, 270),
    hop(220, 260, SPRING), hop(500, 450), hop(240, 260, HONEY), hop(490, 270, GOLD), hop(300, 260)],
    'Honey is sticky! Let go\nonce to pull free', { teach: true, misses: 2, chase: { speed: 170, push: 80, from: 1 } }),
  level(5, 1.06, [hop(200, 260, ACORN), hop(480, 270, net(1)), hop(260, 260, F), hop(500, 270, { ...ACORN, ...net(1) }), hop(230, 270, hive(2.4)),
    hop(470, 270, { ...ACORN, ...net(1.1) }), hop(210, 270), hop(450, 270, { ...ACORN, ...net(1.1) }), hop(190, 270, hive(2.6)), hop(440, 270, { ...ACORN, ...net(1.2) }),
    hop(260, 270), hop(480, 260)],
    'Perfect landings throw\nacorns at Pinch!', { teach: true, misses: 2, boss: { hits: 3, loop: 3 } }),
];

const swirl = (speed) => ({ swirl: speed }), shot = (speed) => ({ shot: speed }), fake = (x) => ({ fake: x }), FROST = { frost: true };
const bolt = (every) => ({ bolt: every }), snow = (speed) => ({ snow: speed }), PORTAL = { spring: true, portal: true };
const RISING = (speed, from, rider = true) => ({ flood: { speed, from, rider } });
const WATERFALL = [
  level(3, 1.08, [hop(200, 260), hop(460, 270, move(60, 1)), hop(220, 260), hop(420, 270, F), hop(170, 270, move(70, 1.1)), hop(430, 270, GOLD),
    hop(200, 250), hop(490, 280, move(80, 1.3)), hop(270, 270), hop(450, 280, move(80, 1.2)), hop(260, 260)],
    'Some nests move now'),
  level(3, 0.95, [hop(200, 260), hop(470, 270, bubble(2.1)), hop(280, 290), hop(490, 270), hop(270, 260, F), hop(480, 270, bubble(2.4)), hop(250, 290),
    hop(510, 250), hop(260, 270, { ...GOLD, ...move(60, 1.2) }), hop(470, 270, bubble(2.7)), hop(290, 290)],
    'Jump into the bubble!', { teach: true }),
  level(3, 0.98, [hop(200, 260), hop(460, 270), hop(230, 270, move(60, 1.1)), hop(500, 270), hop(290, 260, F), hop(520, 270), hop(270, 270, bubble(2.3)), hop(440, 290),
    hop(200, 270, GOLD), hop(470, 280, move(70, 1.2)), hop(240, 270), hop(460, 270)],
    'The water is rising!\nKeep going up', { teach: true, ...RISING(114, 2) }),
  level(3, 1, [hop(200, 270), hop(490, 280, owl(1.4)), hop(250, 280), hop(480, 270, bubble(2.2)), hop(280, 290, GOLD), hop(510, 280, owl(1.5)), hop(300, 260, F),
    hop(520, 280, move(80, 1.3)), hop(250, 280, owl(1.6)), hop(460, 270, bubble(2.4)), hop(250, 290), hop(480, 280, owl(1.6)), hop(270, 270)],
    'Leaping fish! Throw\nwhen they dive', { teach: true }),
  level(5, 1.14, [hop(210, 250, GOLD), hop(470, 260, bubble(1.9)), hop(260, 290, GOLD), hop(490, 260, SPRING), hop(220, 440), hop(400, 250, { ...GOLD, ...F }),
    hop(200, 260, bubble(2)), hop(430, 290, bubble(2.1)), hop(220, 290, GOLD), hop(490, 260, SPRING), hop(230, 450), hop(430, 250)],
    'Bubbles and gold'),
  level(4, 0.99, [hop(530, 280, move(90, 1.5)), hop(220, 280, owl(1.6)), hop(480, 280, bubble(2.5)), hop(250, 290, move(70, 1.2)), hop(500, 280, hive(2.1)), hop(260, 280, GOLD),
    hop(440, 260, F), hop(200, 280, owl(1.7)), hop(490, 280, bubble(2.6)), hop(240, 290, GOLD), hop(510, 250), hop(220, 280, owl(1.8)), hop(480, 280, move(90, 1.5)), hop(260, 270)],
    'Fast water', { misses: 2 }),
  level(4, 0.94, [hop(200, 270), hop(480, 280, move(70, 1.3)), hop(230, 270, GOLD), hop(490, 280, owl(1.6)), hop(260, 280), hop(440, 260, F), hop(210, 280, bubble(2.6)), hop(450, 290, { ...move(60, 1.2), ...GOLD }),
    hop(220, 280, SPRING), hop(500, 460), hop(240, 280, owl(1.7)), hop(480, 280, GOLD), hop(210, 280, bubble(2.7)), hop(440, 290), hop(250, 270)],
    'The rapids: do not stop!', { misses: 2, ...RISING(124, 1) }),
  level(5, 1.05, [hop(200, 260, ACORN), hop(480, 270, tongue(1)), hop(250, 270, { ...ACORN, ...tongue(1) }), hop(430, 260, F), hop(200, 270, bubble(2.3)), hop(450, 290, ACORN),
    hop(220, 270, tongue(1.1)), hop(490, 270, { ...ACORN, ...tongue(1.1) }), hop(260, 270), hop(470, 270, bubble(2.5)), hop(240, 290, ACORN), hop(480, 270, tongue(1.2)), hop(270, 270, { ...ACORN, ...tongue(1.2) }), hop(480, 260)],
    'Perfect landings throw\nacorns at Gulp!', { teach: true, misses: 2, boss: { hits: 4, loop: 5 }, ...RISING(70, 1, false) }),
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
    hop(430, 250, GOLD), hop(200, 260, owl(1.2)), hop(480, 250, GOLD), hop(260, 250, GOLD), hop(460, 250)],
    'A quiet oasis, full of gold'),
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
    'The crater rim:\ndo not stop!', { misses: 2, ...RISING(122, 1) }),
  level(6, 1.04, [hop(200, 260, ACORN), hop(480, 270, shot(1)), hop(250, 270, { ...ACORN, ...shot(1) }), hop(430, 260, F), hop(200, 270, move(60, 1.2)), hop(470, 270, ACORN), hop(230, 270, shot(1.1)),
    hop(490, 270, { ...ACORN, ...shot(1.1) }), hop(260, 270), hop(480, 270, ACORN), hop(220, 270, shot(1.2)), hop(480, 270, { ...ACORN, ...shot(1.2) }), hop(250, 270, HONEY), hop(470, 270, ACORN), hop(260, 260)],
    'Fireballs from above!\nPerfects hit Sizzle', { teach: true, misses: 3, boss: { hits: 5, loop: 4 }, ...RISING(74, 1, false) }),
];

const AUTUMN = [
  level(5, 0.9, [hop(540, 260, pick(170)), hop(350, 270), hop(530, 270, pick(180)), hop(360, 270), hop(180, 260, F), hop(360, 280, owl(1.5)), hop(540, 270, pick(180)), hop(350, 280),
    hop(180, 280, pick(520)), hop(350, 280, GOLD), hop(540, 280, owl(1.6)), hop(350, 280), hop(540, 270, pick(180)), hop(350, 270)],
    ['Two nests! Tap near\nthe one you want', 'Two nests! Arrow keys\npick one']),
  level(5, 0.88, [hop(540, 270, fake(180)), hop(350, 270), hop(180, 270, fake(530)), hop(360, 280, owl(1.6)), hop(180, 260, F), hop(360, 280), hop(540, 270, fake(180)), hop(350, 280, GOLD),
    hop(170, 280, fake(520)), hop(360, 280, move(80, 1.3)), hop(540, 280, fake(180)), hop(350, 280, hive(2.2)), hop(180, 280, fake(540)), hop(350, 270)],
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
  level(5, 0.93, [hop(540, 300, bolt(4)), hop(220, 300, move(90, 1.5)), hop(490, 300, gust(-420)), hop(230, 300, bolt(3.8)), hop(480, 300, GOLD), hop(290, 260, F), hop(530, 300, hive(2.3)), hop(240, 300, bolt(3.7)),
    hop(490, 300, move(100, 1.6)), hop(220, 300, { ...gust(430), ...GOLD }), hop(480, 300, CRUMBLE), hop(230, 300, bolt(3.7)), hop(490, 300), hop(240, 300, owl(1.8)), hop(430, 280)],
    'Thunder', { misses: 2 }),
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
    'Lantern flowers! A nest is\nthere while its light is on', { misses: 1, dark: 0.35 }),
  level(4, 0.9, [hop(200, 260, PORTAL), hop(480, 440), hop(250, 270, GOLD), hop(490, 270, FADE), hop(310, 260, F), hop(530, 280, PORTAL), hop(240, 460), hop(480, 280, owl(1.6)),
    hop(220, 280, { ...GOLD, ...FADE }), hop(490, 280, PORTAL), hop(230, 470), hop(430, 280), hop(220, 280, move(70, 1.4)), hop(450, 270)],
    'Into the wreath, and out\nof another one!', { teach: true, misses: 1, dark: 0.35 }),
  level(4, 0.95, [hop(200, 260), hop(470, 270), hop(230, 280, GOLD), hop(490, 280, PORTAL), hop(240, 450), hop(430, 260, F), hop(230, 280), hop(480, 280, owl(1.6)), hop(220, 280, GOLD),
    hop(490, 280, move(80, 1.4)), hop(240, 280, PORTAL), hop(490, 460), hop(230, 280, CRUMBLE), hop(470, 270)],
    'Murk brings the dark.\nStay ahead of him!', { teach: true, misses: 1, dark: 0.62, chase: { speed: 138, push: 80, from: 2 } }),
  level(5, 0.8, [hop(540, 280, fake(180)), hop(350, 290, FADE), hop(180, 280, pick(520)), hop(350, 290, owl(1.7)), hop(180, 260, F), hop(360, 290, GOLD), hop(540, 290, FADE), hop(350, 290, move(80, 1.4)),
    hop(180, 290, fake(530)), hop(350, 290, { ...GOLD, ...FADE }), hop(540, 290, PORTAL), hop(280, 450), hop(460, 290, FADE), hop(250, 270)],
    'Choose by lantern light', { misses: 1, dark: 0.5 }),
  level(7, 1.16, [hop(210, 250, GOLD), hop(490, 260, PORTAL), hop(240, 440), hop(470, 250, GOLD), hop(300, 250, { ...GOLD, ...F }), hop(510, 260, GOLD), hop(230, 260, PORTAL), hop(480, 450),
    hop(250, 260, FADE), hop(480, 250, GOLD), hop(260, 250, GOLD), hop(450, 250)],
    'The glowing glade'),
  level(5, 1.01, [hop(540, 300, owl(1.7)), hop(220, 300, FADE), hop(490, 300, { ice: true }), hop(230, 300, gust(410)), hop(480, 290, GOLD), hop(290, 260, F), hop(530, 300, HONEY), hop(240, 300, owl(1.8)),
    hop(490, 300, move(90, 1.5)), hop(220, 300, { ...FADE, ...GOLD }), hop(480, 300, CRUMBLE), hop(230, 300, bolt(3.9)), hop(490, 300, FROST), hop(240, 300, hive(2.4)), hop(480, 300, FADE), hop(260, 280)],
    'Everything you have learned', { misses: 2, dark: 0.4 }),
  level(6, 0.93, [hop(200, 270), hop(480, 280, owl(1.7)), hop(230, 280, GOLD), hop(490, 290, PORTAL), hop(250, 460), hop(430, 260, F), hop(230, 290), hop(480, 290, bolt(4)), hop(230, 290, GOLD),
    hop(490, 290, owl(1.8)), hop(240, 290, HONEY), hop(480, 290, move(80, 1.5)), hop(220, 290, PORTAL), hop(480, 470), hop(240, 290, GOLD), hop(490, 290, CRUMBLE), hop(260, 280)],
    'The longest night', { misses: 2, dark: 0.7, chase: { speed: 150, push: 76, from: 1 } }),
  level(6, 1.04, [hop(200, 260, ACORN), hop(470, 270, shot(1)), hop(250, 270, { ...ACORN, ...shot(1) }), hop(430, 260, F), hop(200, 270, FADE), hop(460, 270, ACORN), hop(230, 270, shot(1.1)),
    hop(470, 270, { ...ACORN, ...shot(1.1) }), hop(250, 270, FADE), hop(460, 270, ACORN), hop(220, 270, shot(1.15)), hop(460, 270, { ...ACORN, ...shot(1.15) }), hop(230, 270, GOLD), hop(460, 270, ACORN), hop(260, 260)],
    'Murk hides the light.\nEvery hit brings it back!', { teach: true, misses: 3, dark: 0.72, boss: { hits: 6, loop: 4 } }),
];

// every nest of the Ice Land is slippery, except the wicker ones under a feather (and mushrooms and bubbles)
const iced = (list) => list.map((l) => ({ ...l, hops: l.hops.map((h) => (h.feather ? { plain: true, ...h } : h.spring || h.bubble ? h : { ice: true, ...h })) }));

// world index (into WORLDS) -> its levels, in order
export const LEVELS = [MEADOW, WATERFALL, DESERT, iced(ICE), VOLCANO, AUTUMN, STORM, NIGHT].flatMap((list, world) => list.map((l, step) => ({ ...l, world, step })));

// The nests of one level with their places worked out, and where the feather hangs.
export function layout(index) {
  const l = LEVELS[index];
  let y = START.y;
  let prev = { x: START.x, y, scale: l.scale };
  let feather = null;
  const nests = l.hops.map((h, i) => {
    y -= h.gap;
    const home = i === l.hops.length - 1;
    const least = h.high ? 1.5 : h.feather ? FEATHER_SCALE : home ? HOME_SCALE : 0;
    const scale = Math.max(h.s ?? l.scale, least);
    const nest = { ...h, y, scale, home };
    if (h.choice) nest.alt = { x: h.choice, y: y - CHOICE_RISE, scale: scale * CHOICE_SCALE, ice: h.ice };
    nest.sweet = h.sweet ?? (index >= 2 ? SPOTS[(index * 3 + i * 7) % SPOTS.length] : POWER_CENTER);
    if (h.swirl) nest.sweet = Math.max(0.54, Math.min(0.66, nest.sweet)); // room to drift either way
    if (h.feather) {
      const spot = (h.high ? highSpot : featherSpot)(prev, nest, h.wind || 0);
      // keep the feather's mark on the ring, whichever way the gold spot has moved
      if (spot?.hi) nest.sweet = onRing(nest.sweet, spot);
      // rise: how far above the nest it is thrown from, so it stays right after a harder nest was chosen
      if (spot) feather = { ...spot, rise: spot.y - prev.y, hop: i };
    }
    prev = nest;
    return nest;
  });
  if (feather) {
    const after = Math.max(feather.hop, l.boss ? l.boss.loop : 0);
    [true, false].some((quiet) => nests.some((n, i) => i > after && (n.again = secondChance(nests[i - 1], n, quiet))));
  }
  return { ...l, start: { ...START, scale: l.scale }, nests, feather };
}

const onRing = (sweet, spot) => Math.max(POWER_CENTER + 0.12 - spot.lo, Math.min(sweet, POWER_CENTER + 0.96 - spot.hi));

// A missed feather hangs once more (in a boss level, once a round) over the next nest with room for it, a quiet one if there is any.
// This is that nest as it is then: wide, not slippery, and with the feather's place in `spot`. Or null.
const BUSY = ['move', 'creature', 'gust', 'fade', 'hive', 'snow', 'net', 'tongue', 'shot', 'swirl', 'fake', 'acorn', 'spring', 'bubble', 'choice'], LIVELY = ['home', 'honey', 'frost', 'bolt', 'crumble', 'gold'];
export function secondChance(prev, n, quiet) {
  if (BUSY.some((k) => n[k]) || (quiet && LIVELY.some((k) => n[k])) || ['move', 'choice', 'fake', 'crumble', 'bolt', 'spring', 'bubble'].some((k) => prev[k])) return null;
  const to = { ...n, scale: Math.max(n.scale, FEATHER_SCALE), ice: false, plain: n.plain || n.ice };
  const spot = featherSpot(prev, to, n.wind || 0);
  return spot && { ...to, sweet: onRing(n.sweet, spot), spot: { ...spot, rise: spot.y - prev.y } };
}
