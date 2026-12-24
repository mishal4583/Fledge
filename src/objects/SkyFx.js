import { view } from '../utils/Layout.js';

// The moving parts of a world painting: falling water, glowing lava, a rippling aurora, shimmering desert air,
// glints on water and snow, twinkling stars, a breathing sun or moon, mist, smoke, drifting clouds,
// butterflies, fireflies, far-off lightning, shooting stars, ripples, sparks, gold motes, falling snow and leaves,
// painted clouds that move along, and leaves, trees and plants that sway with the game's wind (for these the painting
// itself is bent, on a fine grid). tools/fxart.py cuts each from its painting and writes
// assets/fx.json: for each painting, what goes where, in that painting's own pixels.
// Everything goes into the sky layer it lies on, so it fades, flips and repeats with its picture.
const TAU = Math.PI * 2;
const R = Phaser.Math.FloatBetween;
const BUTTERFLY = [0xffb340, 0x8fd0ff, 0xffe066, 0xff9ad0, 0xffffff];
const WAIT = ['fx_cloud', 'fx_puff', 'fx_twinkle', 'fx_wing', 'fx_rays', 'fx_ring', 'fx_streak', 'fx_flake', 'fx_snow', 'fx_leaf0', 'fx_leaf1', 'fx_leaf2', 'fx_cloud1', 'fx_cloud2', 'fx_cloud3', 'fx_cloud4'];
const BENT = ['drift', 'sway', 'shimmer', 'plant']; // drawn in this order: the sky first
const CLOUD_PACE = 0.4; // all clouds, painted and loose: 1 is the speed given in fx.json
const TOO_SLOW = 38; // ms a frame: a phone that slow lets the painted clouds come to rest
const FALLS = { snow: ['fx_flake', 'fx_snow'], leaves: ['fx_leaf0', 'fx_leaf1', 'fx_leaf2'] };
const CUT = ['fx_cloud1', 'fx_cloud2', 'fx_cloud3', 'fx_cloud4'];
let rests = 0; // on how many screens they had to: after the second they stay at rest from the start
const BREEZE = 380; // how fast a breeze crosses the screen, and how wide it is
const BREEZE_WIDE = 210;
const WIND = 110;  // a light wind already leans the leaves, a storm not much further
// a day painting shaded for a later hour (its own is still coming): its clouds in that light, no butterflies at night
const HOUR_CLOUD = { sunset: 0xffc4b0, night: 0x8a86c8 };

export default class SkyFx {
  constructor(scene) {
    this.scene = scene;
    this.live = new Map(); // layer -> what moves in it
    this.t = 0;
    this.lean = 0; // how the wind bends the leaves now: 0 still, up to 1.6 either way
    this.resting = rests > 1;
    this.flow = this.resting ? 0 : 1; this.slow = 0; // how much the painted clouds move; for how long (s) the game has run slowly
    this.breeze = { x: -1e4, dir: 1, wait: R(3, 7) }; // now and then one crosses the screen and bends the plants in turn
    scene.events.on('update', this.tick, this);
    scene.events.once('shutdown', () => { scene.events.off('update', this.tick, this); this.live.clear(); });
  }

  plan(key) { return this.scene.cache.json.get('fx')?.[key]; }

  // Is anything for this painting still on its way? (then the sky is laid again when it comes)
  waiting(key) {
    const p = this.plan(key), t = this.scene.textures;
    if (!p) return false;
    return p.items.some((it) => [it.key, ...(it.keys || [])].filter(Boolean).some((k) => !t.exists(k))) || WAIT.some((k) => !t.exists(k));
  }

  // Lay the moving parts over the pictures of one layer (pics: the painting, mirrored copies beside it).
  // hour: the day painting stands in for this time of day
  lay(layer, pics, key, hour = null) {
    const last = this.live.get(layer);
    const grown = last && last.key === key ? last.grown : 0; // the same sky laid again: its leaves keep swaying
    this.clear(layer);
    const p = this.plan(key);
    if (!p || !pics.length) return;
    const run = { key, grown, moving: [], flows: [], waves: [], bends: [], timers: [], hour };
    this.live.set(layer, run);
    pics.forEach((pic) => this.dress(layer, run, p, pic));
    // the free-moving ones (clouds, butterflies, lightning) once over the whole view, measured on the middle picture
    const mid = pics[Math.floor(pics.length / 2)];
    p.items.forEach((it) => this.roam(layer, run, p, mid, it));
  }

  clear(layer) {
    const run = this.live.get(layer);
    if (!run) return;
    run.timers.forEach((e) => e.remove());
    layer.list.filter((o) => !o.isPic).forEach((o) => { this.scene.tweens.killTweensOf(o); o.destroy(); });
    this.live.delete(layer);
  }

  // where a spot of the painting is on screen
  place(p, pic) {
    const k = pic.scaleX, dir = pic.flipX ? -1 : 1;
    return { k, dir, x: (u) => pic.x + (u - p.w / 2) * k * dir, y: (v) => pic.y - (p.h - v) * k };
  }

  dress(layer, run, p, pic) {
    const { scene } = this, at = this.place(p, pic), { k } = at, has = (key) => scene.textures.exists(key);
    const add = (o) => { layer.add(o); return o; };
    // the bent parts of the painting lie straight on it, under everything else that moves
    if (scene.game.renderer.type === Phaser.WEBGL) {
      BENT.forEach((kind) => p.items.forEach((it) => {
        if (it.kind !== kind) return;
        run.bends.push(this.bend(layer, p, pic, at, it));
        // the painted clouds move along in one copy while a fresh one fades in over it
        if (kind === 'drift') run.bends.push(Object.assign(this.bend(layer, p, pic, at, it), { second: true }));
      }));
    }
    for (const it of p.items) {
      if (it.kind === 'flow' && has(it.key)) {
        const tex = scene.textures.get(it.key);
        for (let i = 0; i < it.frames; i++) if (!tex.has('f' + i)) tex.add('f' + i, 0, 0, i * it.h, it.w, it.h);
        const o = add(scene.add.image(at.x(it.x + (it.w * it.s) / 2), at.y(it.y + (it.h * it.s) / 2), it.key, 'f0').setScale(k * it.s).setFlipX(pic.flipX));
        run.flows.push({ o, it, at: -1 });
      } else if (it.kind === 'wave' && it.keys.every(has)) {
        const parts = it.keys.map((key) => add(scene.add.image(at.x(it.x + (it.w * it.s) / 2), at.y(it.y + (it.h * it.s) / 2), key)
          .setScale(k * it.s).setFlipX(pic.flipX).setBlendMode(it.blend === 'normal' ? Phaser.BlendModes.NORMAL : Phaser.BlendModes.ADD).setAlpha(0)));
        run.waves.push({ parts, it });
      } else if (it.kind === 'twinkle' && has('fx_twinkle')) {
        it.pts.forEach(([u, v]) => {
          const o = add(scene.add.image(at.x(u), at.y(v), 'fx_twinkle').setBlendMode(Phaser.BlendModes.ADD).setTint(it.tint).setAlpha(0).setScale(it.size * k * 0.5));
          scene.tweens.add({ targets: o, alpha: R(0.65, 1), scale: it.size * k * R(0.9, 1.3), angle: 45, duration: R(500, 900), yoyo: true, repeat: -1, delay: R(0, 3500), repeatDelay: R(900, 4200), ease: 'Sine.easeInOut' });
        });
      } else if ((it.kind === 'sun' || it.kind === 'moon') && has('fx_puff')) {
        const x = at.x(it.x), y = at.y(it.y), r = it.r * k;
        const glow = add(scene.add.image(x, y, 'fx_puff').setBlendMode(Phaser.BlendModes.ADD).setTint(it.tint).setScale((r * (it.kind === 'sun' ? 4.5 : 3.4)) / 64).setAlpha(it.kind === 'sun' ? 0.22 : 0.14));
        scene.tweens.add({ targets: glow, alpha: it.kind === 'sun' ? 0.4 : 0.26, scale: glow.scale * 1.08, duration: it.kind === 'sun' ? 2600 : 3400, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
        if (it.kind === 'sun' && has('fx_rays')) {
          const rays = add(scene.add.image(x, y, 'fx_rays').setBlendMode(Phaser.BlendModes.ADD).setTint(it.tint).setScale((r * 5.2) / 160).setAlpha(0.2));
          run.moving.push({ o: rays, spin: 4.5 * at.dir });
        }
      } else if (it.kind === 'mist' && it.pts.length && has('fx_puff')) {
        run.timers.push(scene.time.addEvent({ delay: 260, loop: true, callback: () => this.puff(layer, at, it.pts[Math.floor(Math.random() * it.pts.length)], { tint: it.tint, alpha: it.alpha, size: 0.55, grow: 1.6, rise: 46, drift: R(-14, 14), life: 2600 }) }));
      } else if (it.kind === 'smoke' && has('fx_puff')) {
        it.pts.forEach((pt) => run.timers.push(scene.time.addEvent({ delay: 420, loop: true, startAt: R(0, 400), callback: () => this.puff(layer, at, pt, { tint: it.tint, alpha: 0.5, size: 0.22, grow: 1.1, rise: 150, drift: 70, life: 4800 }) })));
      } else if (it.kind === 'halo' && has('fx_puff')) {
        it.pts.forEach(([u, v, r]) => {
          const o = add(scene.add.image(at.x(u), at.y(v), 'fx_puff').setBlendMode(Phaser.BlendModes.ADD).setTint(it.tint).setScale((r * k * it.size) / 64).setAlpha(it.low));
          scene.tweens.add({ targets: o, alpha: it.high, scale: o.scale * 1.1, duration: it.period * 500 * R(0.9, 1.1), yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
        });
      } else if (it.kind === 'motes' && it.pts.length && scene.textures.exists('dot')) {
        run.timers.push(scene.time.addEvent({ delay: 340, loop: true, callback: () => this.puff(layer, at, Phaser.Utils.Array.GetRandom(it.pts), { tex: 'dot', add: true, tint: it.tint, alpha: 0.95, size: 0.2, grow: -0.4, rise: 95, drift: R(-26, 26), life: 4200 }) }));
      } else if (it.kind === 'ripples' && it.pts.length && has('fx_ring')) {
        run.timers.push(scene.time.addEvent({ delay: 420, loop: true, callback: () => this.ripple(layer, at, Phaser.Utils.Array.GetRandom(it.pts), it.r) }));
      } else if (it.kind === 'sparks' && scene.textures.exists('dot')) {
        it.pts.forEach((pt) => {
          const burst = () => {
            if (this.live.get(layer) !== run) return;
            this.sparks(layer, run, at, pt, it.tint);
            run.timers.push(scene.time.delayedCall(R(3800, 8500), burst));
          };
          run.timers.push(scene.time.delayedCall(R(800, 4500), burst));
        });
      }
    }
  }

  // A part of the painting drawn again on a grid whose corners the tick moves. Still, it matches the painting
  // exactly; its rim never moves, so no edge shows.
  bend(layer, p, pic, at, it) {
    const { Vertex, Face } = Phaser.Geom.Mesh, m = this.scene.add.mesh(0, 0, pic.texture.key);
    m.preUpdate = () => {}; // its corners are placed here, on the screen, not by the mesh's own 3D camera
    m.hideCCW = false;
    const rows = it.rows || [], ny = it.rows ? rows.length - 1 : Math.ceil(it.h / 6), nx = it.rows ? rows[0].length - 1 : Math.ceil(it.w / 42);
    const free = (i, j) => (it.rows ? parseInt(rows[j][i], 36) / 35 : Math.sin((Math.PI * j) / ny) ** 2);
    const grid = [], spots = [];
    for (let j = 0; j <= ny; j++) {
      for (let i = 0; i <= nx; i++) {
        // (the same whole pixels tools/fxart.py measured at)
        const u = it.x + Math.round((it.w * i) / nx), v = it.y + Math.round((it.h * j) / ny), w = free(i, j);
        const c = new Vertex(0, 0, 0, u / p.w, v / p.h, this.shade(pic, u / p.w, v / p.h));
        c.vx = at.x(u); c.vy = at.y(v);
        m.vertices.push(c);
        grid.push(c);
        if (w > 0) spots.push({ c, u, v, w, x: c.vx, y: c.vy, pu: c.u });
      }
    }
    for (let j = 0; j < ny; j++) {
      for (let i = 0; i < nx; i++) {
        const a = j * (nx + 1) + i, b = a + nx + 1;
        if (![a, a + 1, b, b + 1].some((n) => free(n % (nx + 1), Math.floor(n / (nx + 1))) > 0)) continue; // nothing moves here
        m.faces.push(new Face(grid[a], grid[b], grid[a + 1]), new Face(grid[b], grid[b + 1], grid[a + 1]));
      }
    }
    layer.add(m);
    // (rustle: how much a plant stirs by itself just now)
    return { m, it, spots, k: at.k, dir: at.dir, w: p.w, ph: it.x * 0.7 + it.y * 0.3, rustle: 0, wait: R(1, 9) };
  }

  // the colour a shaded picture (Backdrop's hours) has at a spot: it blends its corners over two triangles
  shade(pic, u, v) {
    const { tintTopLeft: tl, tintTopRight: tr, tintBottomLeft: bl, tintBottomRight: br } = pic;
    if ((tl & tr & bl & br) === 0xffffff) return 0xffffff;
    const parts = v >= u ? [[tl, 1 - v], [bl, v - u], [br, u]] : [[tl, 1 - u], [tr, u - v], [br, v]];
    return [16, 8, 0].reduce((c, bit) => c | (Math.round(parts.reduce((n, [tint, part]) => n + ((tint >> bit) & 255) * part, 0)) << bit), 0);
  }

  // Painted clouds: each copy slides along for a while, then starts over while only the other one shows.
  drift(b, t, grown) {
    const { it, spots, w, dir } = b, at = ((t * CLOUD_PACE) / it.secs + (b.second ? 0.5 : 0)) % 1, by = ((at - 0.5) * it.amp * grown * dir) / w;
    for (const s of spots) s.c.u = s.pu - by * s.w; // (a mirrored painting's clouds go the same way on the screen)
    if (b.second) b.m.setAlpha(1 - Math.abs(2 * at - 1));
  }

  // Flowers, grass and bushes: hardly moving, until one rustles by itself or a breeze comes by.
  plant(b, t, dt, grown) {
    const { it, k, ph, spots } = b, lean = this.lean, gusty = Math.abs(lean), { x: front, dir } = this.breeze;
    b.wait -= dt;
    if (b.wait <= 0) { b.wait = R(4, 13); b.rustle = R(0.6, 1); }
    b.rustle *= Math.exp(-1.5 * dt);
    const A = it.amp * k * grown, idle = 0.5 * Math.sin(t * 1.2 + ph) + 0.2 * Math.sin(t * 2.3 + ph * 2), stir = b.rustle;
    for (const s of spots) {
      const push = dir * Math.exp(-(((s.x - front) / BREEZE_WIDE) ** 2));
      const dx = idle + 0.18 * Math.sin(t * 2.6 + s.u / 21) + stir * Math.sin(t * 8 + s.u / 26 + s.v / 30) + 1.7 * push + 1.1 * lean + (0.3 * gusty + 0.4 * Math.abs(push)) * Math.sin(t * 6 + s.u / 24);
      s.c.vx = s.x + dx * A * s.w;
      s.c.vy = s.y + 0.16 * dx * dx * A * s.w; // bent over, a stem is a little lower
    }
  }

  // Leaves and trees: a slow sway, each leaf with a flutter of its own, all of it leaning with the wind.
  // Hot air: small waves that climb.
  sway(b, t, grown) {
    const { it, k, dir, ph } = b, A = it.amp * k * grown, lean = this.lean, gusty = Math.abs(lean);
    for (const s of b.spots) {
      let dx, dy;
      if (it.kind === 'shimmer') {
        dx = Math.sin(s.v / 4.2 + t * 4 + s.u / 55);
        dy = 0.5 * Math.sin(s.u / 23 - t * 2.6);
      } else {
        dx = 0.6 * Math.sin(t * 1.05 + ph) + 0.28 * Math.sin(t * 2.2 + s.u / 34 + s.v / 41) + 1.5 * lean + 0.4 * gusty * Math.sin(t * 6.5 + s.u / 30 + s.v / 26);
        dy = 0.4 * Math.sin(t * 1.4 + ph + s.u / 45) + 0.2 * gusty * Math.sin(t * 5.6 + s.u / 28);
      }
      s.c.vx = s.x + dx * A * s.w * (it.kind === 'shimmer' ? dir : 1); // (the wind blows one way, over a mirrored picture too)
      s.c.vy = s.y + dy * A * s.w;
    }
  }

  // a ring that spreads on the water, seen from the side
  ripple(layer, at, [u, v], r) {
    const { k } = at, o = this.scene.add.image(at.x(u), at.y(v), 'fx_ring').setAlpha(0).setScale(0);
    layer.add(o);
    const s = (r * k * R(0.7, 1.05)) / 64;
    this.scene.tweens.add({ targets: o, scaleX: s, scaleY: s * 0.26, duration: 2100, ease: 'Sine.easeOut', onComplete: () => o.destroy() });
    this.scene.tweens.add({ targets: o, alpha: 0.8, duration: 500, yoyo: true, hold: 200, ease: 'Sine.easeInOut' });
  }

  // a volcano spits a handful of sparks that arc and fall back
  sparks(layer, run, at, [u, v, r], tint) {
    const { k } = at, n = Phaser.Math.Between(7, 12);
    for (let i = 0; i < n; i++) {
      const o = this.scene.add.image(at.x(u + R(-0.4, 0.4) * r), at.y(v), 'dot').setBlendMode(Phaser.BlendModes.ADD).setTint(i % 3 ? tint : 0xff7a30).setScale(R(0.14, 0.26) * k);
      layer.add(o);
      run.moving.push({ o, arc: { vx: R(-30, 30) * k, vy: -R(55, 120) * k, pull: 95 * k, left: R(1.1, 1.9) } });
    }
  }

  // a shooting star: a quick thin streak, high up and far away
  shooting(layer, y0, y1, k) {
    const { scene } = this, right = Math.random() < 0.5, angle = R(16, 30), go = R(230, 380) * k;
    const o = scene.add.image(R(view.w * 0.2, view.w * 0.8), R(y0, y1), 'fx_streak').setBlendMode(Phaser.BlendModes.ADD).setTint(0xf4f6ff)
      .setOrigin(1, 0.5).setAlpha(0).setScale(0.3 * k, 0.8 * k).setAngle(right ? angle : 180 - angle);
    layer.add(o);
    scene.tweens.add({ targets: o, x: o.x + Math.cos(o.rotation) * go, y: o.y + Math.sin(o.rotation) * go, scaleX: k, duration: 950, ease: 'Sine.easeOut', onComplete: () => o.destroy() });
    scene.tweens.add({ targets: o, alpha: 0.9, duration: 220, yoyo: true, hold: 260, ease: 'Sine.easeInOut' });
  }

  // a soft puff of mist or smoke that rises, grows and fades
  puff(layer, at, [u, v], { tex = 'fx_puff', add = false, tint, alpha, size, grow, rise, drift, life }) {
    const { k } = at;
    const o = this.scene.add.image(at.x(u) + R(-6, 6) * k, at.y(v), tex).setTint(tint).setAlpha(0).setScale(size * k * R(0.8, 1.2));
    if (add) o.setBlendMode(Phaser.BlendModes.ADD);
    layer.add(o);
    this.scene.tweens.add({ targets: o, y: o.y - rise * k * R(0.7, 1.2), x: o.x + drift * k * at.dir, scale: o.scale * (1 + grow), duration: life, ease: 'Sine.easeOut', onComplete: () => o.destroy() });
    this.scene.tweens.add({ targets: o, alpha, duration: life * 0.3, yoyo: true, hold: life * 0.25, ease: 'Sine.easeInOut' });
  }

  roam(layer, run, p, pic, it) {
    const { scene } = this, at = this.place(p, pic), { k } = at, here = (keys) => keys.every((key) => scene.textures.exists(key));
    const add = (o) => { layer.add(o); return o; };
    if (it.kind === 'butterflies' && run.hour === 'night') return;
    if (FALLS[it.kind]) {
      if (!here(FALLS[it.kind])) return; // still on their way: the sky is laid again when they come
      const n = Math.round(it.n * Phaser.Math.Clamp((view.w * view.h) / (720 * 1280), 0.6, 2.6));
      for (let i = 0; i < n; i++) (it.kind === 'snow' ? this.flake(add, run, i / n) : this.leaf(add, run, it));
      if (it.kind === 'leaves') {
        const gust = () => { // a gust takes a handful of leaves across
          if (this.live.get(layer) !== run) return;
          const dir = this.lean < -0.2 ? -1 : 1, y = R(view.h * 0.1, view.h * 0.5);
          for (let i = Phaser.Math.Between(6, 10); i > 0; i--) this.leaf(add, run, it, { dir, y });
          run.timers.push(scene.time.delayedCall(R(7000, 14000), gust));
        };
        run.timers.push(scene.time.delayedCall(R(2500, 6000), gust));
      }
    } else if (it.kind === 'clouds' && it.cut && here(CUT)) {
      const n = Math.round(it.n * Math.max(1, view.w / 900)), tint = HOUR_CLOUD[run.hour] ?? it.tint;
      const off = it.off.map(([x0, y0, x1, y1]) => ({ x0: Math.min(at.x(x0), at.x(x1)), x1: Math.max(at.x(x0), at.x(x1)), y0: at.y(y0), y1: at.y(y1) }));
      for (let i = 0; i < n; i++) {
        const low = (i + R(0.1, 0.9)) / n; // the lower, the further away: smaller and slower
        const o = add(scene.add.image(((i * 0.618 + R(0, 0.2)) % 1) * view.w, at.y(it.y0 + (it.y1 - it.y0) * low), 'fx_cloud' + (1 + (i % 4))).setTint(tint).setAlpha(0).setScale(k * (0.95 - 0.5 * low) * R(0.85, 1.1)).setFlipX(Math.random() < 0.5));
        run.moving.push({ o, vx: it.speed * CLOUD_PACE * k * (1.25 - 0.6 * low), thin: { off, most: it.alpha * R(0.8, 1) } });
      }
    } else if (it.kind === 'clouds' && !it.cut && scene.textures.exists('fx_cloud')) {
      for (let i = 0; i < Math.round(it.n * Math.max(1, view.w / 900)); i++) {
        const o = add(scene.add.image(R(-160, view.w + 160), R(at.y(it.y0), at.y(it.y1)), 'fx_cloud').setTint(HOUR_CLOUD[run.hour] ?? it.tint).setAlpha(it.alpha * R(0.6, 1)).setScale(k * R(0.7, 1.5)).setFlipX(Math.random() < 0.5));
        run.moving.push({ o, vx: it.speed * CLOUD_PACE * k * R(0.6, 1.4) });
      }
    } else if (it.kind === 'butterflies' && scene.textures.exists('fx_wing')) {
      for (let i = 0; i < it.n; i++) {
        const tint = BUTTERFLY[i % BUTTERFLY.length];
        const left = scene.add.image(0, 0, 'fx_wing').setOrigin(1, 0.5).setFlipX(true).setTint(tint);
        const right = scene.add.image(0, 0, 'fx_wing').setOrigin(0, 0.5).setTint(tint);
        const o = add(scene.add.container(R(0, view.w), R(at.y(it.y0), at.y(it.y1)), [left, right]).setScale(0.42 * k));
        run.moving.push({ o, fly: { left, right, y0: at.y(it.y0), y1: at.y(it.y1), to: null, ph: R(0, TAU), rate: R(15, 20) } });
      }
    } else if (it.kind === 'fireflies' && scene.textures.exists('dot')) {
      for (let i = 0; i < Math.round(it.n * Math.max(1, view.w / 900)); i++) {
        const o = add(scene.add.image(R(0, view.w), R(at.y(it.y0), at.y(it.y1)), 'dot').setBlendMode(Phaser.BlendModes.ADD).setTint(0xfff1a0).setScale(0.32).setAlpha(0));
        scene.tweens.add({ targets: o, alpha: R(0.6, 1), duration: R(700, 1300), yoyo: true, repeat: -1, delay: R(0, 2000), repeatDelay: R(300, 1800) });
        run.moving.push({ o, glow: { vx: R(-12, 12), vy: R(-8, 8), y0: at.y(it.y0), y1: at.y(it.y1) } });
      }
    } else if (it.kind === 'lightning' || (it.kind === 'shooting' && scene.textures.exists('fx_streak'))) {
      const zap = it.kind === 'lightning';
      const strike = () => {
        if (this.live.get(layer) !== run) return; // the sky was laid again: that one has its own
        if (zap) this.lightning(layer, at.y(it.y0), at.y(it.y1));
        else this.shooting(layer, at.y(it.y0), at.y(it.y1), k);
        run.timers.push(scene.time.delayedCall(zap ? R(6500, 12000) : R(9000, 18000), strike));
      };
      run.timers.push(scene.time.delayedCall(zap ? R(2500, 6000) : R(3500, 8000), strike));
    }
  }

  // One snowflake. far: 0 near .. 1 far off, where they are small, slow and pale.
  flake(add, run, far) {
    const near = far < 0.16, size = near ? R(0.5, 0.85) : Phaser.Math.Linear(0.62, 0.2, far) * R(0.8, 1.2);
    const o = add(this.scene.add.image(R(0, view.w), R(-20, view.h), near ? 'fx_flake' : 'fx_snow').setScale(size).setAlpha(near ? R(0.75, 0.95) : Phaser.Math.Linear(0.95, 0.6, far)));
    run.moving.push({ o, fall: { vy: Phaser.Math.Linear(62, 20, far) * R(0.85, 1.15), sway: Phaser.Math.Linear(30, 9, far), rate: R(0.5, 1.1), ph: R(0, TAU), wind: Phaser.Math.Linear(70, 22, far), spin: near ? R(-28, 28) : 0 } });
  }

  // One autumn leaf: it swings to and fro and turns over as it comes down. gust: blown across, once.
  leaf(add, run, it, gust = null) {
    const o = add(this.scene.add.image(gust ? (gust.dir > 0 ? R(-260, -20) : view.w + R(20, 260)) : R(0, view.w), gust ? gust.y + R(-130, 160) : R(-30, view.h), 'fx_leaf' + Phaser.Math.Between(0, 2)).setTint(Phaser.Utils.Array.GetRandom(it.tints)));
    const size = R(0.7, 1.25);
    run.moving.push({ o, fall: { vy: (gust ? R(30, 70) : R(34, 62)) * (0.55 + 0.4 * size), vx: gust ? gust.dir * R(190, 320) : 0, once: !!gust, sway: R(34, 64), rate: R(1.1, 1.9), ph: R(0, TAU), wind: 110, spin: 0, turn: { size, tilt: R(0, 360), rate: R(1.2, 2.4), spin: R(-40, 40) } } });
  }

  // down it comes, swinging; from below the edge back to the top
  drop(m, dt, t) {
    const { o, fall: f } = m, swing = Math.cos(t * f.rate + f.ph);
    o.x += (f.vx || 0) * dt + (swing * f.sway + this.lean * f.wind) * dt;
    o.y += f.vy * dt * (f.turn ? 0.75 + 0.5 * Math.abs(swing) : 1); // a leaf hangs for a moment at each end of its swing
    o.angle += f.spin * dt;
    if (f.turn) {
      const q = f.turn;
      q.tilt += q.spin * dt;
      o.angle = q.tilt + 34 * swing;
      o.setScale(q.size, q.size * Math.cos(t * q.rate + f.ph * 2)); // turning over
    }
    if (f.once) {
      if (o.y > view.h + 40 || o.x < -300 || o.x > view.w + 300) { o.destroy(); m.done = true; }
      return;
    }
    if (o.y > view.h + 30) { o.y = -30; o.x = R(0, view.w); }
    if (o.x > view.w + 40) o.x = -35; else if (o.x < -40) o.x = view.w + 35;
  }

  // far-off lightning: the sky brightens twice and a thin bolt shows for a moment (mild, never a strobe)
  lightning(layer, y0, y1) {
    const { scene } = this;
    const flash = scene.add.rectangle(view.w / 2, view.h / 2, view.w, view.h, 0xdfe8ff).setAlpha(0).setBlendMode(Phaser.BlendModes.ADD);
    layer.add(flash);
    scene.tweens.chain({ targets: flash, tweens: [
      { alpha: 0.2, duration: 70 }, { alpha: 0.04, duration: 120 }, { alpha: 0.13, duration: 60 }, { alpha: 0, duration: 420 },
    ], onComplete: () => flash.destroy() });
    const g = scene.add.graphics().setBlendMode(Phaser.BlendModes.ADD);
    layer.add(g);
    let x = R(view.w * 0.15, view.w * 0.85), y = y0 + (y1 - y0) * 0.1;
    const end = y0 + (y1 - y0) * R(0.55, 0.95), pts = [[x, y]];
    while (y < end) { y += R(18, 40); x += R(-26, 26); pts.push([x, y]); }
    [[9, 0.18], [3, 0.85]].forEach(([w, a]) => {
      g.lineStyle(w, 0xeef2ff, a).beginPath().moveTo(...pts[0]);
      pts.slice(1).forEach((pt) => g.lineTo(...pt));
      g.strokePath();
    });
    g.setAlpha(0);
    scene.tweens.chain({ targets: g, tweens: [{ alpha: 1, duration: 60 }, { alpha: 0.3, duration: 110 }, { alpha: 0.9, duration: 50 }, { alpha: 0, duration: 360 }], onComplete: () => g.destroy() });
  }

  tick(time, delta) {
    const dt = Math.min(0.1, delta / 1000);
    this.t += dt;
    const t = this.t, blow = (this.scene.wind || 0) + (this.scene.gustNow || 0); // (only the game itself has wind)
    this.lean += ((1.6 * blow) / (WIND + Math.abs(blow)) - this.lean) * Math.min(1, dt * 2.6);
    this.slow = delta > TOO_SLOW ? this.slow + dt : Math.max(0, this.slow - dt);
    if (this.slow > 4 && !this.resting) { this.resting = true; rests++; } // for good: it would only get slow again
    if (this.resting) this.flow = Math.max(0, this.flow - dt / 4);
    const br = this.breeze;
    if (br.wait > 0) {
      br.wait -= dt;
      if (br.wait <= 0) { br.dir = this.lean < -0.2 ? -1 : 1; br.x = br.dir > 0 ? -BREEZE_WIDE * 2 : view.w + BREEZE_WIDE * 2; }
    } else {
      br.x += br.dir * BREEZE * dt;
      if (br.x < -BREEZE_WIDE * 3 || br.x > view.w + BREEZE_WIDE * 3) { br.x = -1e4; br.wait = R(9, 16); }
    }
    for (const [layer, run] of this.live) {
      // Bent parts hide while their sky is still fading in (drawn twice, they would show through it as patches);
      // then the sway grows from nothing.
      const whole = layer.alpha === 1;
      if (whole) run.grown = Math.min(1, run.grown + dt / 1.5);
      for (const b of run.bends) {
        const still = b.it.kind === 'drift' && this.flow === 0; // at rest it matches the painting: no need to draw it
        b.m.setVisible(whole && !still);
        if (!whole || still) continue;
        if (b.it.kind === 'drift') this.drift(b, t, run.grown * this.flow);
        else if (b.it.kind === 'plant') this.plant(b, t, dt, run.grown);
        else this.sway(b, t, run.grown);
      }
      for (const f of run.flows) {
        const i = Math.floor(t * f.it.fps) % f.it.frames;
        if (i !== f.at && f.o.active) { f.at = i; f.o.setFrame('f' + i); }
      }
      // three pictures of one wave, a third apart, faded in turn: added together, the wave travels
      for (const w of run.waves) {
        const ph = (TAU * t) / w.it.period;
        w.parts.forEach((o, i) => o.active && o.setAlpha((w.it.alpha * (1 + Math.cos(ph - (TAU * i) / 3))) / 2));
      }
      for (const m of run.moving) {
        const { o } = m;
        if (!o.active) continue;
        if (m.arc) {
          const a = m.arc;
          a.left -= dt; a.vy += a.pull * dt;
          o.x += a.vx * dt; o.y += a.vy * dt;
          o.setAlpha(Phaser.Math.Clamp(a.left * 2, 0, 1));
          if (a.left <= 0) { o.destroy(); m.done = true; run.spent = true; }
          continue;
        }
        if (m.fall) { this.drop(m, dt, t); if (m.done) run.spent = true; continue; }
        if (m.spin) o.angle += m.spin * dt;
        if (m.vx) {
          o.x += m.vx * dt;
          const half = o.displayWidth / 2;
          if (o.x - half > view.w) o.x = -half;
          if (m.thin) { // a cloud thins out before it would cover a branch
            // the gap between them, in halves of the cloud's own size (below 0: they overlap)
            const hh = o.displayHeight / 2, gap = m.thin.off.reduce((d, b) => Math.min(d, Math.max((b.x0 - o.x) / half - 1, (o.x - b.x1) / half - 1, (b.y0 - o.y) / hh - 1, (o.y - b.y1) / hh - 1)), 9);
            o.setAlpha(m.thin.most * Phaser.Math.Clamp((gap + 0.25) / 0.6, 0, 1));
          }
        }
        if (m.fly) this.flutter(m.fly, o, dt, t);
        if (m.glow) {
          const g = m.glow;
          o.x += g.vx * dt; o.y += g.vy * dt + Math.sin(t * 1.3 + o.x) * 4 * dt;
          if (o.x < 0 || o.x > view.w) g.vx = -g.vx;
          if (o.y < g.y0 || o.y > g.y1) g.vy = -g.vy;
        }
      }
      if (run.spent) { run.moving = run.moving.filter((m) => !m.done); run.spent = false; }
    }
  }

  // a butterfly wanders from flower to flower, wings beating
  flutter(f, o, dt, t) {
    if (!f.to || Math.hypot(f.to.x - o.x, f.to.y - o.y) < 20) f.to = { x: R(view.w * 0.05, view.w * 0.95), y: R(f.y0, f.y1) };
    const dx = f.to.x - o.x, dy = f.to.y - o.y, d = Math.max(1, Math.hypot(dx, dy));
    o.x += (dx / d) * 46 * dt;
    o.y += (dy / d) * 30 * dt + Math.sin(t * 5 + f.ph) * 22 * dt;
    const beat = 0.2 + 0.8 * Math.abs(Math.cos(t * f.rate + f.ph));
    f.left.scaleX = beat;
    f.right.scaleX = beat;
    o.angle = Phaser.Math.Clamp(dx / d, -1, 1) * 12;
  }
}
