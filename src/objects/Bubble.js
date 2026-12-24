// A bubble takes the place of a nest. Land in it and it carries the egg up past the next nest, swaying from side
// to side above it. A tap pops it and the egg drops straight down: the question is when, not how hard.
// The way it goes is pure maths on the game's clock, shared with the tools that check the levels.
import { GRAVITY } from '../utils/Constants.js';
import { AIM_DROP, NEST_HALF } from '../utils/Throw.js';

const RISE = 1.1;       // seconds on the way up; it cannot be popped yet
const HOVER = 170;      // how far above the nest it sways
const SWAY = 175;       // and how far to either side
const HOLDS = 7;        // seconds before it pops by itself
const FADING = 1.6;     // for the last of which it flickers
export const FALL = Math.sqrt((2 * (HOVER - AIM_DROP)) / GRAVITY); // seconds from the pop to the nest

// from: where the egg is. to: the next nest. speed: how fast it sways.
export function ridePath(from, to, speed) {
  const mid = Math.max(70 + SWAY, Math.min(650 - SWAY, to.baseX)), side = from.x < mid ? 1 : -1;
  return (t) => {
    const u = Math.min(1, t / RISE), k = u * u * (3 - 2 * u);
    const x = mid - side * Math.cos(Math.max(0, t - RISE * 0.6) * speed) * SWAY;
    return { x: from.x + (x - from.x) * k, y: from.y + (to.baseY - HOVER - from.y) * k };
  };
}

export default class Bubble {
  constructor(scene, nest, speed) {
    this.scene = scene; this.nest = nest; this.speed = speed;
    this.pic = scene.add.image(nest.baseX, nest.baseY, 'bubble').setDepth(7.2);
    this.size = (176 * nest.scaleVal) / this.pic.height;
    this.pic.setScale(this.size);
    this.t = -1; this.gone = false;
  }

  get riding() { return this.t >= 0; }
  get ready() { return this.t >= RISE; }
  get over() { return this.t >= HOLDS; }

  // before anybody is in it
  float(x, t) { if (!this.riding && !this.gone) this.place(x, this.nest.baseY - 14 * this.nest.scaleVal + Math.sin(t * 2.2 + this.nest.baseX) * 6, t); }

  place(x, y, t) {
    const wob = Math.sin(t * 5) * 0.035;
    this.pic.setPosition(x, y).setScale(this.size * (1 + wob), this.size * (1 - wob));
  }

  board(egg, to) { this.t = 0; this.gone = false; this.pic.setVisible(true).setAlpha(1); this.to = to; this.path = ridePath({ x: egg.x, y: egg.y }, to, this.speed); }

  ride(dt, t, egg) {
    this.t += dt;
    const { x, y } = this.path(this.t), left = HOLDS - this.t;
    egg.x = x; egg.y = y;
    this.place(x, y - 8, t);
    this.pic.setAlpha(left < FADING ? 0.6 + 0.4 * Math.cos(left * 22) : 1);
  }

  // how far off the middle of the nest the egg would come down if it were let go now
  off(clock) { return this.path(this.t).x - this.to.xAt(clock + FALL); }

  // a dotted line down to where the egg would land: gold when that is the middle (part: how
  // much of the nest's half-width counts as it)
  guide(g, egg, clock, part) {
    const off = Math.abs(this.off(clock)), half = NEST_HALF * this.to.scaleVal, gold = off < half * part;
    g.fillStyle(gold ? 0xffdf8a : 0xffffff, this.ready ? 0.9 : 0.3);
    for (let y = egg.y + 74; y < this.to.baseY - 8; y += 20) g.fillCircle(egg.x, y, gold ? 6 : 4);
  }

  pop() {
    this.t = -1; this.gone = true;
    this.pic.setVisible(false);
  }

  destroy() { this.pic.destroy(); }
}
