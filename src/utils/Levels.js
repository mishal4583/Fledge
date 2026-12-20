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
//   fade: a moon nest, which comes and goes; it holds only while you can see it
//   sweet: where the gold spot sits on the ring (0.4–0.78; from level 3 on it moves by itself if not given)
//   hive: a beehive swinging across, at this speed      honey: sticky, the first release only pulls the egg free
//   spring: a mushroom, which flings the egg on to the next nest by itself (so that one is far and plain)
//   high: (with feather) the feather hangs where only a flutter reaches it
//   bubble: no nest but a bubble, which carries the egg up and sways at this speed; a tap drops it into the next nest
//   acorn: boss levels: a perfect here hits the thief     net, tongue: boss levels: what he throws across, at this speed
// And for a whole level: chase { speed, push, from }, flood { speed, from, rider } (rising water; rider: the thief sits on it),
// boss { hits, loop }, misses, teach (the hint stays for two throws). Who the thief is: utils/Villains.js.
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
  level(1, 1.1, [hop(200, 250), hop(500, 260, owl(1.2)), hop(330, 260, F), hop(520, 270), hop(280, 260, owl(1.3))],
    'A vulture! Wait for it to pass'),
  level(2, 1.05, [hop(520, 270, owl(1.4)), hop(220, 270), hop(430, 270, F), hop(180, 280, owl(1.5)), hop(500, 280, GOLD), hop(300, 270, owl(1.5))]),
  level(2, 1, [hop(180, 280), hop(490, 290, owl(1.5)), hop(250, 280, owl(1.6)), hop(460, 290, F), hop(200, 290), hop(520, 290, owl(1.7)), hop(340, 280)],
    'Two in a row'),
  level(3, 0.95, [hop(530, 290, move(80, 1.1)), hop(230, 300, owl(1.5)), hop(440, 290), hop(240, 300, F), hop(500, 300, move(90, 1.2)), hop(260, 300, owl(1.7)), hop(430, 290, GOLD)],
    'Moving nests and a vulture'),
  level(3, 1.2, [hop(210, 250, GOLD), hop(500, 250), hop(320, 240, { ...GOLD, ...F }), hop(520, 260, owl(1.2)), hop(250, 250, GOLD), hop(430, 250)],
    'A quiet oasis'),
  level(2, 0.9, [hop(550, 320, owl(1.7)), hop(180, 330), hop(400, 320, move(90, 1.4)), hop(180, 320, owl(1.8)), hop(500, 330), hop(300, 320, F), hop(530, 320, owl(1.8)), hop(340, 310)],
    'Long, hot throws'),
  level(3, 0.85, [hop(170, 330, move(80, 1.5)), hop(500, 340, owl(1.8)), hop(250, 340), hop(430, 350, F), hop(180, 340, owl(1.9)),
    hop(540, 340, { ...move(90, 1.7), ...GOLD }), hop(250, 350, owl(2)), hop(430, 340)],
    'The deep canyon'),
  level(4, 1, [hop(200, 270, owl(1.6)), hop(500, 280), hop(230, 290, { ...owl(1.7), ...GOLD }), hop(400, 300, F), hop(200, 290, owl(1.7)),
    hop(500, 300, move(80, 1.3)), hop(180, 300, { ...owl(1.8), ...GOLD }), hop(540, 310), hop(300, 300, owl(1.9)), hop(470, 300)],
    'Flock level: mind the vultures!'),
];

const ICE = [
  level(1, 1.15, [hop(200, 250), hop(500, 260), hop(330, 250, F), hop(540, 260), hop(360, 260)],
    'Icy nests slip!\nLand near the middle'),
  level(2, 1.15, [hop(530, 260), hop(260, 270), hop(460, 260, F), hop(180, 270, GOLD), hop(480, 270), hop(300, 260)],
    'Steady does it'),
  level(2, 1.1, [hop(520, 260), hop(240, 270, wind(160)), hop(450, 270, F), hop(200, 270, wind(-180)), hop(500, 280, wind(200)), hop(320, 270)],
    'A steady wind:\nyour aim allows for it'),
  level(3, 1.1, [hop(200, 280, move(60, 1)), hop(500, 280), hop(260, 280, wind(-220)), hop(460, 290, F), hop(180, 290, move(70, 1.1)), hop(500, 290, GOLD), hop(330, 280, wind(160))],
    'Ice on the move'),
  level(3, 1.3, [hop(220, 240, GOLD), hop(500, 250), hop(320, 240, { ...GOLD, ...F }), hop(520, 250, wind(120)), hop(230, 250, GOLD)],
    'A sheltered pond'),
  level(2, 1.05, [hop(540, 310, wind(240)), hop(200, 310, move(80, 1.3)), hop(480, 320), hop(220, 310, wind(-260)), hop(440, 320, wind(180)), hop(250, 310, F), hop(500, 310, wind(220)), hop(330, 300)],
    'The cold wind'),
  level(3, 0.98, [hop(160, 320, wind(-240)), hop(500, 330, move(90, 1.5)), hop(240, 330), hop(430, 330, F), hop(180, 340, { ...wind(280), ...GOLD }),
    hop(520, 330, move(90, 1.6)), hop(260, 340, wind(-300)), hop(450, 320)],
    'The glacier'),
  level(3, 1.1, [hop(200, 270), hop(500, 280, owl(1.2)), hop(240, 280), hop(460, 280, F), hop(200, 290, owl(1.4)),
    hop(500, 290, wind(200)), hop(260, 290, GOLD), hop(520, 300, owl(1.5)), hop(300, 290, move(70, 1.2)), hop(460, 290)],
    'Flock level: let the icicle fall first!'),
];

const VOLCANO = [
  level(1, 1.1, [hop(200, 260), hop(410, 270, F), hop(230, 270, CRUMBLE), hop(500, 270), hop(300, 270, CRUMBLE), hop(500, 260)],
    'Cracked nests crumble.\nDo not wait too long!'),
  level(2, 1.05, [hop(530, 270, CRUMBLE), hop(250, 280), hop(450, 280, F), hop(190, 280, CRUMBLE), hop(470, 280, CRUMBLE), hop(260, 280, GOLD), hop(470, 270)]),
  level(2, 1, [hop(180, 290, CRUMBLE), hop(470, 290, CRUMBLE), hop(240, 290, CRUMBLE), hop(500, 290), hop(300, 300, F), hop(520, 290, CRUMBLE), hop(330, 290)],
    'No time to rest'),
  level(3, 0.95, [hop(540, 300, move(80, 1.1)), hop(230, 300, CRUMBLE), hop(470, 300, move(90, 1.3)), hop(200, 310), hop(400, 300, F),
    hop(200, 300, { ...CRUMBLE, ...GOLD }), hop(500, 300, move(90, 1.3)), hop(300, 300)],
    'Moving and crumbling'),
  level(3, 1.2, [hop(210, 250, GOLD), hop(500, 260, CRUMBLE), hop(320, 250, GOLD), hop(520, 250, { ...GOLD, ...F }), hop(240, 250, CRUMBLE), hop(440, 250)],
    'Warm stones'),
  level(2, 0.9, [hop(560, 320, CRUMBLE), hop(200, 330, move(90, 1.5)), hop(480, 320, owl(1.3)), hop(220, 330, CRUMBLE), hop(500, 330), hop(300, 320, F), hop(530, 320, owl(1.4)), hop(340, 310, CRUMBLE), hop(520, 310)],
    'Sparks in the air'),
  level(3, 0.85, [hop(160, 330, owl(1.4)), hop(500, 340, CRUMBLE), hop(240, 340, move(100, 1.6)), hop(470, 340), hop(290, 340, F),
    hop(540, 350, CRUMBLE), hop(240, 340), hop(440, 350, { ...owl(1.5), ...GOLD }), hop(200, 340, CRUMBLE), hop(420, 330)],
    'The crater rim'),
  level(3, 1, [hop(200, 270), hop(500, 280, owl(1.3)), hop(240, 280, CRUMBLE), hop(500, 290), hop(320, 290, F), hop(500, 290, owl(1.4)),
    hop(200, 300, { ...CRUMBLE, ...GOLD }), hop(480, 300, move(90, 1.4)), hop(220, 300, owl(1.5)), hop(420, 300, CRUMBLE), hop(220, 290)],
    'Flock level: fire sprites leap!'),
];

const AUTUMN = [
  level(2, 1.1, [hop(540, 260, pick(170)), hop(350, 260), hop(530, 260, F), hop(360, 260), hop(180, 270, pick(520)), hop(350, 260)],
    ['Two nests! Tap near\nthe one you want', 'Two nests! Arrow keys\npick one']),
  level(3, 1.05, [hop(180, 270, pick(520)), hop(350, 270), hop(540, 270, pick(180)), hop(360, 280), hop(190, 270, F), hop(360, 280), hop(550, 280, pick(170)), hop(360, 270)],
    'The small nest counts\nas an extra perfect'),
  level(3, 1, [hop(540, 280, pick(160)), hop(340, 290), hop(170, 290, pick(520)), hop(360, 290), hop(540, 290, pick(180)), hop(350, 290), hop(190, 290, F), hop(360, 280)]),
  level(4, 0.95, [hop(540, 290, pick(180)), hop(360, 300, CRUMBLE), hop(530, 300), hop(310, 280, F), hop(450, 300, CRUMBLE), hop(290, 300), hop(530, 300, pick(130)), hop(330, 300)],
    'Choose quickly'),
  level(3, 1.2, [hop(540, 250, pick(180)), hop(360, 250, GOLD), hop(520, 250), hop(300, 240, { ...GOLD, ...F }), hop(540, 260, pick(130)), hop(340, 250)],
    'Falling leaves'),
  level(3, 0.9, [hop(540, 310, move(90, 1.3)), hop(360, 320), hop(180, 320, pick(540)), hop(360, 320, move(100, 1.4)), hop(180, 320), hop(380, 320, F), hop(200, 320, move(90, 1.5)), hop(360, 320, CRUMBLE), hop(540, 310, pick(160)), hop(350, 300)],
    'The windfall'),
  level(4, 0.85, [hop(170, 330, owl(1.6)), hop(360, 330), hop(540, 330, pick(180)), hop(360, 340, move(100, 1.7)), hop(540, 340, CRUMBLE), hop(260, 340), hop(440, 340, F),
    hop(190, 340, owl(1.8)), hop(360, 330), hop(540, 330, pick(180)), hop(350, 330, move(90, 1.6)), hop(540, 320)],
    'The tall oak'),
  level(4, 1, [hop(200, 270, owl(1.6)), hop(360, 280), hop(540, 280, pick(180)), hop(360, 280, owl(1.7)), hop(540, 290), hop(330, 290, F), hop(480, 290, owl(1.7)),
    hop(320, 300), hop(140, 300, { ...pick(520), ...GOLD }), hop(330, 300, CRUMBLE), hop(530, 300), hop(280, 300, owl(1.9)), hop(450, 300)],
    'Flock level: watch for the crows!'),
];

const STORM = [
  level(1, 1.1, [hop(200, 250), hop(500, 260, gust(390)), hop(330, 260, F), hop(540, 260), hop(300, 260, gust(-400))],
    'Gusts! Throw when\nthe wind drops'),
  level(2, 1.05, [hop(520, 270, gust(-400)), hop(240, 270), hop(450, 270, F), hop(200, 280, gust(400)), hop(500, 270, GOLD), hop(300, 270, gust(-400))]),
  level(2, 1, [hop(190, 280, gust(400)), hop(480, 280, gust(-410)), hop(240, 290), hop(450, 290, F), hop(180, 290, gust(410)), hop(500, 290, gust(-410)), hop(330, 280)],
    'Squalls'),
  level(3, 0.95, [hop(540, 300, move(80, 1.2)), hop(230, 300, gust(410)), hop(470, 290), hop(270, 300, F), hop(500, 300, { ...gust(-410), ...move(80, 1.1) }), hop(260, 300, GOLD), hop(440, 290, gust(400))],
    'Wind and water'),
  level(3, 1.2, [hop(210, 250, GOLD), hop(500, 250, gust(380)), hop(320, 250, { ...GOLD, ...F }), hop(520, 250), hop(250, 250, GOLD), hop(440, 250)],
    'The eye of the storm'),
  level(2, 0.9, [hop(550, 320, gust(-410)), hop(190, 320, move(90, 1.5)), hop(470, 320, CRUMBLE), hop(220, 330), hop(440, 320, gust(420)), hop(200, 320), hop(600, 320, F), hop(280, 310, gust(-420))],
    'Thunder'),
  level(3, 0.85, [hop(170, 330, gust(410)), hop(500, 340, owl(1.6)), hop(240, 340, move(100, 1.6)), hop(470, 340, gust(-430)), hop(200, 340), hop(380, 350, F),
    hop(180, 340, { ...gust(430), ...GOLD }), hop(520, 340, CRUMBLE), hop(260, 340), hop(430, 330, gust(-420))],
    'The downpour'),
  level(3, 1, [hop(200, 270, owl(1.5)), hop(500, 280, gust(-400)), hop(250, 280), hop(470, 290, owl(1.6)), hop(220, 290), hop(430, 290, F),
    hop(200, 290, gust(410)), hop(500, 300, { ...owl(1.7), ...GOLD }), hop(300, 300, move(90, 1.4)), hop(520, 300, gust(-410)), hop(340, 290)],
    'Flock level: clouds and gusts!'),
];

const NIGHT = [
  level(1, 1.15, [hop(200, 250), hop(500, 260, FADE), hop(330, 260, F), hop(540, 260), hop(300, 260, FADE), hop(500, 260, FADE)],
    'Moon nests fade.\nThrow as one appears!'),
  level(2, 1.05, [hop(520, 270, FADE), hop(230, 270, FADE), hop(440, 270, F), hop(200, 280), hop(500, 270, { ...FADE, ...GOLD }), hop(300, 270, FADE), hop(480, 270)]),
  level(2, 1, [hop(190, 280, move(80, 1.2)), hop(480, 290, FADE), hop(250, 290), hop(450, 290, F), hop(180, 290, FADE), hop(500, 290, move(90, 1.3)), hop(300, 280, FADE)],
    'Fireflies'),
  level(3, 0.95, [hop(540, 290, pick(170)), hop(350, 300, FADE), hop(180, 300, pick(520)), hop(340, 300), hop(520, 300, F), hop(230, 300, FADE), hop(470, 300, CRUMBLE), hop(280, 290)],
    'Choose by moonlight'),
  level(3, 1.2, [hop(210, 250, GOLD), hop(500, 250, FADE), hop(320, 250, { ...GOLD, ...F }), hop(520, 250, pick(150)), hop(340, 250, GOLD), hop(180, 250)],
    'A still night'),
  level(2, 0.95, [hop(540, 310, { ice: true }), hop(210, 310, gust(400)), hop(480, 320, FADE), hop(220, 320, { ice: true, ...wind(200) }), hop(440, 320), hop(260, 310, F), hop(500, 310, gust(-410)), hop(300, 310, FADE), hop(520, 300, { ice: true })],
    'Frost under the stars'),
  level(3, 0.85, [hop(170, 330, FADE), hop(500, 340, CRUMBLE), hop(240, 340, move(100, 1.7)), hop(460, 340, owl(1.8)), hop(200, 340), hop(380, 350, F),
    hop(180, 340, { ...FADE, ...GOLD }), hop(520, 340, gust(-420)), hop(260, 340, CRUMBLE), hop(470, 340, move(90, 1.7)), hop(300, 320, FADE)],
    'The longest night'),
  level(4, 1, [hop(200, 270, owl(1.6)), hop(500, 280, FADE), hop(250, 280, { ice: true }), hop(470, 290, move(90, 1.3)), hop(220, 290, gust(410)), hop(440, 280, F),
    hop(300, 300), hop(540, 300, pick(140)), hop(340, 300, CRUMBLE), hop(540, 300), hop(280, 300, owl(1.8)), hop(500, 300, { ...FADE, ...GOLD }), hop(300, 290)],
    'The last flight home'),
];

// every nest of the Ice Land is slippery, except the wicker ones under a feather
const iced = (list) => list.map((l) => ({ ...l, hops: l.hops.map((h) => (h.feather ? { plain: true, ...h } : { ice: true, ...h })) }));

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
const BUSY = ['move', 'creature', 'gust', 'fade', 'hive', 'net', 'tongue', 'acorn', 'spring', 'bubble', 'choice'], LIVELY = ['home', 'honey', 'crumble', 'gold'];
export function secondChance(prev, n, quiet) {
  if (BUSY.some((k) => n[k]) || (quiet && LIVELY.some((k) => n[k])) || ['move', 'choice', 'crumble', 'spring', 'bubble'].some((k) => prev[k])) return null;
  const to = { ...n, scale: Math.max(n.scale, FEATHER_SCALE), ice: false, plain: n.plain || n.ice };
  const spot = featherSpot(prev, to, n.wind || 0);
  return spot && { ...to, sweet: onRing(n.sweet, spot), spot: { ...spot, rise: spot.y - prev.y } };
}
