// The Journey's progress line, at the top of the screen during a level: the world as a thin vine with a nest for each
// of its levels, the thief's golden one last, and the egg on its way along it. It shows and never decides: how far the
// egg is comes from worldProgress (utils/Levels.js), which nests are done from the save.
import { GAME_W, CALM } from '../utils/Constants.js';
import { WORLDS } from '../utils/Worlds.js';
import { LEVELS, firstOf, sizeOf, worldProgress } from '../utils/Levels.js';
import { Save } from '../utils/SaveStore.js';

const LONG = 600, LEFT = (GAME_W - LONG) / 2;       // the vine, in the play column
const AHEAD = 0xbec9af, EDGE = 0x5a4c34, THICK = 6; // the way still to go, the thin dark edge that shows on any sky
const NEST_W = 46, EGG_H = 34, IN_NEST = 9;         // in a nest the egg sits this much higher than on the vine
const LEAF = 0.52, CROWDED = 90;                    // smaller leaves where the nests are closer together than this
const MOVE = 0.22, POP = 0.3, SPARK = 0.55, CHEER = 0.5; // seconds
const SPARKS = 14;
// the cells of the picture `trail` (tools/make-art.py)
const CELLS = ['ahead', 'done', 'gold', 'crown', 'leaf'], CELL_W = 72, CELL_H = 52;

const mix = (a, b, k) => [16, 8, 0].reduce((n, s) => n | (Math.round(((a >> s) & 255) * (1 - k) + ((b >> s) & 255) * k) << s), 0);
const bend = (k) => 4.5 * Math.sin(k * 13) + 1.8 * Math.sin(k * 29 + 1); // how the vine wanders up and down
const backOut = (t) => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2;

export default class NestTrail {
  constructor(scene) {
    this.scene = scene;
    this.c = scene.add.container(0, 0);
    const sheet = scene.textures.get('trail');
    CELLS.forEach((name, i) => { if (!sheet.has(name)) sheet.add(name, 0, i * CELL_W, 0, CELL_W, CELL_H); });
    this.under = scene.add.graphics();  // the whole vine
    this.fill = scene.add.graphics();   // the part behind the egg
    this.glow = scene.add.image(0, 0, 'dot').setTint(0xfff3c0).setScale(2.7, 2).setAlpha(0.75); // behind the nest it is on its way to
    this.nestC = scene.add.container(0, 0);
    this.crown = scene.add.image(0, 0, 'trail', 'crown').setScale(0.5);
    this.rim = scene.add.image(0, 0, 'egg').setOrigin(0.5, 1); // a dark edge round the egg, like the nests have
    this.egg = scene.add.image(0, 0, 'egg').setOrigin(0.5, 1);
    this.sparks = Array.from({ length: SPARKS }, () => scene.add.image(0, 0, 'star').setVisible(false));
    this.c.add([this.under, this.fill, this.glow, this.nestC, this.crown, this.rim, this.egg, ...this.sparks]);
    this.world = null; this.at = null;
    this.t = 0; this.cheer = 1;
  }

  spot(k) { return [LEFT + LONG * k, bend(k)]; }

  // Called every frame while the level is running (not while it is paused): lv is the level's report.
  update(lv, dt) {
    const { world } = LEVELS[lv.index], to = worldProgress(lv);
    const first = firstOf(world), done = Array.from({ length: sizeOf(world) }, (_, i) => Save.levelDone(first + i));
    if (world !== this.world) this.build(world);
    const same = this.index === lv.index && this.at !== null, on = same && to > this.to + 1e-6;
    const mask = done.join();
    if (on) { // a landing: the egg goes on from wherever it is just now
      this.from = this.at; this.to = to; this.moveT = 0;
      this.perfect = lv.perfects > this.perfects;
      if (lv.won && to === 1) { this.burst(SPARKS, 0xffd23f, MOVE); this.cheer = -MOVE / CHEER; } // the thief is beaten
      else if (lv.won) this.burst(9, mix(this.accent, 0xffffff, 0.35), MOVE);
      else if (this.perfect) this.burst(5, 0xffd76a);
    } else if (!same || to < this.to - 1e-6) { // another level, or a new try: straight to where it really is
      this.index = lv.index; this.at = this.from = this.to = to; this.moveT = MOVE;
      this.perfect = false; this.cheer = 1;
      this.sparks.forEach((s) => { s.fly = null; s.setVisible(false); });
      this.dress();
      this.draw();
    }
    this.perfects = lv.perfects;
    if (mask !== this.mask || !same) {
      this.mask = mask;
      this.showNests(done, lv.index - first, on);
      this.paint(done);
    }
    this.move(dt);
  }

  // a world's vine: one nest a level, however many it has
  build(world) {
    this.world = world; this.mask = null; this.at = null;
    this.accent = WORLDS[world].vine ?? 0x688953;
    this.nestC.removeAll(true);
    const n = sizeOf(world);
    this.leaf = LONG / n < CROWDED ? LEAF * 0.8 : LEAF; // many nests: smaller leaves, so that they stay apart
    this.nests = Array.from({ length: n }, (_, i) => {
      const [x, y] = this.spot((i + 1) / n), c = this.scene.add.container(x, y);
      const leaf = (side) => this.scene.add.image(side * 18, -5, 'trail', 'leaf').setOrigin(side < 0 ? 0.76 : 0.24, 0.74).setFlipX(side > 0)
        .setTint(mix(this.accent, 0xffffff, 0.12)); // the leaf is pale: this gives it the world's colour
      const leaves = [leaf(-1), leaf(1)], pic = this.scene.add.image(0, 0, 'trail', i === n - 1 ? 'gold' : 'ahead').setScale(NEST_W / 68);
      c.add([...leaves, pic]);
      this.nestC.add(c);
      return { x, y, pic, leaves, gold: i === n - 1, done: false, pop: 1 };
    });
    const boss = this.nests[n - 1];
    this.crownAt = [boss.x, boss.y - 25];
  }

  // the player's own egg
  dress() {
    const [key, tint] = this.scene.scene.get('Game').eggLook();
    this.egg.setTexture(key).setTint(tint);
    this.rim.setTexture(key).setTintFill(EDGE);
    this.eggK = EGG_H / this.egg.height;
  }

  showNests(done, now, fresh) {
    this.nests.forEach((n, i) => {
      if (done[i] && !n.done && fresh && !CALM) n.pop = 0; // just won: its leaves unfold when the egg is there
      else if (done[i] !== n.done || !done[i]) n.pop = 1;
      n.done = done[i];
      if (!n.gold) n.pic.setFrame(n.done ? 'done' : 'ahead');
      n.leaves.forEach((l) => l.setVisible(n.done).setScale(n.pop ? this.leaf : 0));
    });
    const boss = this.nests[this.nests.length - 1];
    this.crown.setTint(boss.done ? 0xffffff : 0xe4dccb);
    this.glow.setPosition(this.nests[now].x, this.nests[now].y);
  }

  stroke(g, a, b, width, color) {
    if (b <= a) return;
    const steps = Math.max(2, Math.ceil((b - a) * 72)), pts = Array.from({ length: steps + 1 }, (_, i) => { const [x, y] = this.spot(a + ((b - a) * i) / steps); return { x, y }; });
    g.lineStyle(width, color, 1).strokePoints(pts, false, false);
    g.fillStyle(color, 1);
    [pts[0], pts[steps]].forEach((p) => g.fillCircle(p.x, p.y, width / 2));
  }

  // the vine as it lies there: on a level played again, the part already travelled has a hint of the world's colour
  paint(done) {
    const g = this.under.clear(), past = done.lastIndexOf(true) + 1;
    this.stroke(g, 0, 1, THICK + 3, EDGE);
    this.stroke(g, 0, 1, THICK, AHEAD);
    this.stroke(g, 0, past / done.length, THICK, mix(AHEAD, this.accent, 0.45));
  }

  burst(count, tint, delay = 0) {
    if (CALM) return;
    this.sparks.slice(0, count).forEach((s, i) => {
      const a = -Math.PI * (0.08 + (0.84 * i) / Math.max(1, count - 1)), v = 60 + (i % 3) * 26;
      s.fly = { t: -delay, vx: Math.cos(a) * v, vy: Math.sin(a) * v, x: null };
      s.setTint(tint).setVisible(false);
    });
    this.sparks.slice(count).forEach((s) => { s.fly = null; s.setVisible(false); });
  }

  move(dt) {
    this.t += dt;
    if (this.moveT < MOVE) {
      this.moveT = CALM ? MOVE : Math.min(MOVE, this.moveT + dt);
      const k = this.moveT / MOVE;
      this.at = this.from + (this.to - this.from) * (1 - (1 - k) ** 2);
      this.draw();
    } else this.nests.forEach((n) => { // the egg has arrived
      if (n.pop >= 1) return;
      n.pop = Math.min(1, n.pop + dt / POP);
      n.leaves.forEach((l) => l.setScale(this.leaf * backOut(n.pop)));
    });
    this.cheer = Math.min(1, this.cheer + dt / CHEER);
    this.placeEgg();
    this.sparks.forEach((s) => {
      const f = s.fly;
      if (!f) return;
      f.t += dt;
      if (f.t < 0) return;
      if (f.x === null) { f.x = this.egg.x; f.y = this.egg.y - EGG_H / 2; }
      if (f.t >= SPARK) { s.fly = null; s.setVisible(false); return; }
      s.setVisible(true).setPosition(f.x + f.vx * f.t, f.y + f.vy * f.t + 90 * f.t * f.t).setAlpha(1 - f.t / SPARK).setScale(0.5 * (1 - f.t / SPARK) + 0.15).setAngle(f.t * 300);
    });
  }

  draw() {
    this.stroke(this.fill.clear(), 0, this.at, THICK, this.accent);
  }

  placeEgg() {
    const [x, y] = this.spot(this.at), n = this.nests.length, k = this.moveT / MOVE, hop = k < 1 ? Math.sin(Math.PI * k) : 0;
    const near = (px) => Math.max(0, 1 - Math.abs(px - x) / 30);
    const lift = IN_NEST * Math.max(...this.nests.map((p) => near(p.x)));
    const squash = this.perfect ? 0.12 * Math.sin(2 * Math.PI * k) * (k < 1) : 0, rock = CALM ? 0 : Math.sin(this.t * 2.2);
    this.egg.setPosition(x, y + 1 - lift - hop * 8 - 0.7 * (rock + 1)).setAngle(rock * 2.5)
      .setScale(this.eggK * (1 + squash), this.eggK * (1 - squash));
    this.rim.setPosition(x, this.egg.y + 1.6).setAngle(this.egg.angle).setScale(this.egg.scaleX * 1.13, this.egg.scaleY * 1.1);
    // the crown makes way for the egg, and in the end sits on its head
    const [cx, cy] = this.crownAt, up = near(this.nests[n - 1].x);
    this.crown.setPosition(cx, cy - up * 27).setScale(0.5 * (1 + (CALM ? 0 : 0.35 * Math.sin(Math.PI * Math.max(0, this.cheer)))));
  }
}
