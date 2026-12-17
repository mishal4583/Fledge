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
// The fairness rules (which of these may share a hop or follow one another) are in tools/check-levels.mjs.
//
// Each world is a wave: 1 shows the new thing, 2–3 practise it, 4 mixes, 5 is a breather, 6–7 are the
// hardest and 8 is the flock level: longer, with the world's creature.
import { featherSpot } from './Throw.js';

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
const level = (perfect, scale, hops, hint = '') => ({ perfect, scale, hops, hint });

const MEADOW = [
  level(1, 1.1, [hop(200, 250), hop(500, 260), hop(340, 250, F), hop(530, 260), hop(360, 260)],
    'Fly the egg home!'),
  level(2, 1.05, [hop(530, 260), hop(280, 270), hop(460, 260, F), hop(170, 280), hop(360, 270)],
    'Release on gold for a perfect'),
  level(3, 1.05, [hop(180, 270), hop(480, 280, GOLD), hop(310, 270, F), hop(530, 290), hop(300, 280, GOLD), hop(480, 280)],
    'Golden egg: a perfect counts twice'),
  level(3, 0.95, [hop(540, 300), hop(360, 310, F), hop(520, 300, GOLD), hop(150, 320), hop(520, 300), hop(340, 300)],
    'Smaller nests'),
  level(3, 1.2, [hop(220, 240, GOLD), hop(500, 250), hop(340, 240, { ...GOLD, ...F }), hop(520, 250, GOLD), hop(220, 250)],
    'An easy breeze'),
  level(2, 0.88, [hop(560, 330), hop(160, 340), hop(330, 340, F), hop(580, 330), hop(200, 340), hop(540, 340), hop(360, 320)],
    'Long throws'),
  level(3, 0.82, [hop(150, 350), hop(540, 360), hop(200, 340, GOLD), hop(560, 370), hop(140, 350, F), hop(430, 350), hop(230, 360), hop(400, 340)],
    'The tall climb'),
  level(4, 1, [hop(190, 270), hop(500, 280, { creature: 1.5 }), hop(230, 280, GOLD), hop(400, 300, F), hop(200, 290, { creature: 1.6 }),
    hop(480, 300), hop(170, 300, GOLD), hop(540, 300, { creature: 1.7 }), hop(280, 310), hop(450, 300)],
    'Flock level: wait for the owl to pass!'),
];

const WATERFALL = [
  level(1, 1.1, [hop(200, 260), hop(460, 270, { move: [60, 1] }), hop(220, 260), hop(400, 270, F), hop(150, 270, { move: [70, 1.1] }), hop(360, 260)],
    'Some nests move now'),
  level(2, 1.05, [hop(520, 270, { move: [80, 1.1] }), hop(230, 270), hop(390, 280, F), hop(200, 280, { move: [80, 1.2] }), hop(500, 270), hop(330, 280)]),
  level(2, 1, [hop(200, 280), hop(470, 290, { move: [80, 1.2] }), hop(250, 290, { move: [90, 1.1] }), hop(480, 280), hop(320, 290, F), hop(500, 290, { move: [90, 1.3] }), hop(350, 280)],
    'Two movers in a row'),
  level(3, 0.95, [hop(540, 300, GOLD), hop(220, 300, { move: [90, 1.3] }), hop(500, 310), hop(330, 300, F), hop(500, 310, { move: [100, 1.2], ...GOLD }), hop(230, 300), hop(400, 300)]),
  level(3, 1.2, [hop(210, 250, GOLD), hop(500, 260, { move: [40, 0.8] }), hop(260, 250), hop(420, 250, F), hop(220, 250, GOLD)],
    'Calm water'),
  level(2, 0.9, [hop(530, 310, { move: [90, 1.5] }), hop(200, 320), hop(470, 320, { move: [100, 1.6] }), hop(170, 330, { move: [70, 1.4] }), hop(540, 320), hop(370, 330, F), hop(200, 320, { move: [110, 1.5] }), hop(380, 310)],
    'Fast water'),
  level(3, 0.85, [hop(190, 330, { move: [90, 1.6] }), hop(520, 340, { move: [100, 1.7] }), hop(240, 340), hop(400, 350, F), hop(200, 340, { move: [110, 1.6], ...GOLD }), hop(480, 350, { move: [110, 1.8] }), hop(220, 340), hop(390, 340)],
    'The rapids'),
  level(3, 1, [hop(200, 270), hop(500, 280, { creature: 1.5 }), hop(230, 280, { move: [80, 1.2] }), hop(520, 300), hop(350, 290, F),
    hop(500, 300, { creature: 1.6 }), hop(190, 300, { move: [90, 1.4] }), hop(500, 300, GOLD), hop(230, 310, { creature: 1.7 }), hop(400, 300)],
    'Flock level: throw between the leaping fish!'),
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
    const least = h.feather ? FEATHER_SCALE : home ? HOME_SCALE : 0;
    const scale = Math.max(h.s ?? l.scale, least);
    const nest = { ...h, y, scale, home };
    if (h.choice) nest.alt = { x: h.choice, y: y - CHOICE_RISE, scale: scale * CHOICE_SCALE, ice: h.ice };
    if (h.feather) {
      const spot = featherSpot(prev, nest, h.wind || 0);
      // rise: how far above the nest it is thrown from, so it stays right after a harder nest was chosen
      if (spot) feather = { ...spot, rise: spot.y - prev.y, hop: i };
    }
    prev = nest;
    return nest;
  });
  return { ...l, start: { ...START, scale: l.scale }, nests, feather };
}
