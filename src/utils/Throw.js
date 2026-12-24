// The throw model, shared by the game and by the level builder (no Phaser in here, so tools can run it).
// The aim solver puts the egg in the nest centre at power POWER_CENTER; power then scales launch speed by
// kOf(p). These numbers were tuned with a physics sim of the throw (see GDD): the perfect-landing window is
// centred on POWER_CENTER and ~40–100 ms wide, the whole-landing window 130–470 ms. SWEET_HALF is the
// half-width of the gold zone on the ring, so the ring tells the truth.
import { GRAVITY } from './Constants.js';

export const POWER_CENTER = 0.51;
export const SWEET_HALF = 0.035;
export const SWEEP_SEC = 0.65;    // seconds for the ring to sweep 0 → 1
export const PERFECT = 0.38;      // a landing within this much of a nest's half-width is perfect
export const NEST_HALF = 72;      // half-width of a nest at scale 1
export const AIM_DROP = 24;       // aim this far above the nest's base line: where the landing test fires
export const ICE_GRIP = 0.7;      // a slippery nest (levels only) holds only this much of its half-width
export const FLUTTER = 170;       // a tap in the air adds this much upward speed: it stretches a short throw, and makes a
                                  // long one longer (a stronger one could save every throw there is)
// With a mouse, trackpad or keys: letting go takes longer than lifting a finger, and the screen is further away, so
// the ring sweeps slower, its gold zone (and a perfect landing) is wider, and it is drawn bigger.
export const DESKTOP = { slow: 1.2, wide: 1.15, ring: 1.4 };
export const kOf = (p) => 0.78 + 0.44 * p;
// Each nest can have its gold spot somewhere else on the ring (`sweet`). The throw itself always works with the
// power as if the spot were at POWER_CENTER.
export const truePower = (p, sweet) => p - sweet + POWER_CENTER;

// Longer hops fly longer.
export const flightTime = (dx, dy) => Math.min(1.3, Math.max(0.75, Math.hypot(dx, dy) / 520));

// The launch velocity that puts the egg in the middle of a nest after T seconds.
export function aim(x, y, targetX, targetY, wind, T) {
  return { x: (targetX - x - 0.5 * wind * T * T) / T, y: (targetY - AIM_DROP - y - 0.5 * GRAVITY * T * T) / T };
}

// Is the falling egg at (x, y) inside this nest? Returns how far off its centre it is, or null.
export function landing(x, y, nestX, baseY, scale) {
  const rimY = baseY - 6;
  if (y <= rimY - 16 || y >= rimY + 34 * scale + 12) return null;
  const off = Math.abs(x - nestX);
  return off < NEST_HALF * scale * 1.06 ? off : null;
}

// Fly one throw between two still nests: the path, and how far off centre it lands (null = a miss).
// from / to: { x, y (the nest's base line), scale, ice }. gust: wind the aim does not allow for.
// tap: seconds into the throw at which the egg flutters.
export function flight(from, to, wind, power, gust = 0, tap = Infinity) {
  const x0 = from.x, y0 = from.y - 16 * from.scale;
  const T = flightTime(to.x - x0, to.y - y0);
  const v = aim(x0, y0, to.x, to.y, wind, T), k = kOf(power);
  let x = x0, y = y0, vx = v.x * k, vy = v.y * k;
  const path = [{ x, y }];
  const h = 0.008;
  for (let t = 0, tapped = false; t < 3; t += h) {
    if (!tapped && t >= tap) { tapped = true; vy -= FLUTTER; }
    vx += (wind + gust) * h; vy += GRAVITY * h;
    x += vx * h; y += vy * h;
    path.push({ x, y });
    if (vy > 0) {
      const off = landing(x, y, to.x, to.y, to.scale);
      // on ice the egg has to come in as far as the part that holds; outside it, it slips off
      if (off !== null && (!to.ice || off <= NEST_HALF * to.scale * ICE_GRIP)) return { path, off };
      if (y > to.y + 80) break;
    }
  }
  return { path, off: null };
}

// ---- the floating feather ----------------------------------------------------------------------------------
export const FEATHER_REACH = 32;  // how close the middle of the egg has to pass
export const EGG_MIDDLE = 10;     // the middle of the egg is this far above its position
const near = (path, fx, fy) => path.reduce((m, p) => Math.min(m, Math.hypot(p.x - fx, p.y - EGG_MIDDLE - fy)), Infinity);
export const catches = (path, fx, fy) => near(path, fx, fy) < FEATHER_REACH;

// Where a feather hangs on a hop: on the path of a harder or softer throw that still lands, out of reach of
// any throw from the gold zone. So catching it is a real choice against a perfect. The paths of one hop are
// close together, so this needs a wide nest, and a short hop (throw harder) or a very long one (softer).
// Returns { x, y, power, lo, hi } or null when this hop has no such spot. power is a throw that catches it;
// lo..hi are all the powers that catch it and land, which the ring shows.
export function featherSpot(from, to, wind = 0) {
  const spot = spotOn(from, to, wind, 1) || spotOn(from, to, wind, -1);
  if (!spot) return null;
  const works = (p) => { const r = flight(from, to, wind, p); return r.off !== null && catches(r.path, spot.x, spot.y); };
  let lo = spot.power, hi = spot.power;
  while (lo > 0.06 && works(lo - 0.005)) lo -= 0.005;
  while (hi < 0.99 && works(hi + 0.005)) hi += 0.005;
  return { ...spot, lo: +lo.toFixed(3), hi: +hi.toFixed(3) };
}

const HIGH_ROOM = 240;
// A feather that hangs above the safe throw: a gold throw only reaches it with a flutter. It needs a short,
// sideways hop onto a wide nest. room: how long (ms) the player has to tap, anywhere in the gold zone.
export function highSpot(from, to, wind = 0) {
  const powers = [-1, 0, 1].map((s) => POWER_CENTER + s * SWEET_HALF);
  const gold = powers.map((p) => flight(from, to, wind, p).path);
  const taps = [];
  for (let t = 0.04; t < 0.8; t += 0.03) taps.push({ t, runs: powers.map((p) => flight(from, to, wind, p, 0, t)) });
  let best = null;
  for (const { t, runs } of taps) {
    const { path, off } = runs[1];
    if (off === null) continue;
    for (let i = Math.floor(path.length * 0.6); i < path.length * 0.96; i += 3) {
      const fx = path[i].x, fy = path[i].y - EGG_MIDDLE;
      if (fx < 60 || fx > 660) continue;
      const clear = Math.min(...gold.map((g) => near(g, fx, fy)));
      if (clear < FEATHER_REACH + 5) continue;
      const room = taps.filter((o) => o.runs.every((r) => r.off !== null && catches(r.path, fx, fy))).length * 30;
      if (room >= HIGH_ROOM && (!best || clear > best.clear)) best = { x: Math.round(fx), y: Math.round(fy), power: POWER_CENTER, tap: +t.toFixed(2), room, clear, high: true };
    }
  }
  return best;
}

function spotOn(from, to, wind, side) {
  const lands = (p) => flight(from, to, wind, p).off !== null;
  let edge = POWER_CENTER;
  while (edge + side * 0.005 > 0.06 && edge + side * 0.005 < 0.99 && lands(edge + side * 0.005)) edge += side * 0.005;
  const gold = [-1, -0.5, 0, 0.5, 1].map((s) => flight(from, to, wind, POWER_CENTER + s * SWEET_HALF * 1.2).path);
  let best = null;
  for (let d = 0.09; d <= Math.abs(edge - POWER_CENTER) - 0.035; d += 0.01) {
    const power = POWER_CENTER + side * d;
    const { path } = flight(from, to, wind, power);
    for (let i = Math.floor(path.length * 0.3); i < path.length * 0.72; i += 2) {
      const fx = path[i].x, fy = path[i].y - EGG_MIDDLE;
      if (fx < 60 || fx > 660) continue;
      const clear = Math.min(...gold.map((g) => near(g, fx, fy)));
      if (clear < FEATHER_REACH + 6) continue;
      // a neighbouring power catches it too, so it does not ask for one exact frame
      const room = [-0.025, 0.025].filter((e) => catches(flight(from, to, wind, power + e).path, fx, fy)).length;
      if (room < 2) continue;
      // the first power that works is the kindest: closest to the safe throw
      if (!best) best = { x: Math.round(fx), y: Math.round(fy), power: +power.toFixed(3), clear };
      else if (power === best.power && clear > best.clear) best = { x: Math.round(fx), y: Math.round(fy), power: best.power, clear };
    }
    if (best) return best;
  }
  return null;
}
