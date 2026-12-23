import { view } from '../utils/Layout.js';

// The moving parts of a world painting: falling water, glowing lava, a rippling aurora, shimmering desert air,
// glints on water and snow, twinkling stars, a breathing sun or moon, mist, smoke, drifting clouds,
// butterflies, fireflies, far-off lightning, shooting stars, ripples, sparks, gold motes, and leaves and trees
// that sway with the game's wind (there the painting itself is bent, on a fine grid). tools/fxart.py cuts each from its painting and writes
// assets/fx.json: for each painting, what goes where, in that painting's own pixels.
// Everything goes into the sky layer it lies on, so it fades, flips and repeats with its picture.
const TAU = Math.PI * 2;
const R = Phaser.Math.FloatBetween;
const BUTTERFLY = [0xffb340, 0x8fd0ff, 0xffe066, 0xff9ad0, 0xffffff];
const WAIT = ['fx_cloud', 'fx_puff', 'fx_twinkle', 'fx_wing', 'fx_rays', 'fx_ring', 'fx_streak'];
const WIND = 110;  // a light wind already leans the leaves, a storm not much further
// a day painting shaded for a later hour (its own is still coming): its clouds in that light, no butterflies at night
const HOUR_CLOUD = { sunset: 0xffc4b0, night: 0x8a86c8 };

export default class SkyFx {
  constructor(scene) {
    this.scene = scene;
    this.live = new Map(); // layer -> what moves in it
    this.t = 0;
    this.lean = 0; // how the wind bends the leaves now: 0 still, up to 1.6 either way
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
    if (scene.game.renderer.type === Phaser.WEBGL) p.items.forEach((it) => (it.kind === 'sway' || it.kind === 'shimmer') && run.bends.push(this.bend(layer, p, pic, at, it)));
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
        if (w > 0) spots.push({ c, u, v, w, x: c.vx, y: c.vy });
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
    return { m, it, spots, k: at.k, dir: at.dir, ph: it.x * 0.7 + it.y * 0.3 };
  }

  // the colour a shaded picture (Backdrop's hours) has at a spot: it blends its corners over two triangles
  shade(pic, u, v) {
    const { tintTopLeft: tl, tintTopRight: tr, tintBottomLeft: bl, tintBottomRight: br } = pic;
    if ((tl & tr & bl & br) === 0xffffff) return 0xffffff;
    const parts = v >= u ? [[tl, 1 - v], [bl, v - u], [br, u]] : [[tl, 1 - u], [tr, u - v], [br, v]];
    return [16, 8, 0].reduce((c, bit) => c | (Math.round(parts.reduce((n, [tint, part]) => n + ((tint >> bit) & 255) * part, 0)) << bit), 0);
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
    const { scene } = this, at = this.place(p, pic), { k } = at;
    const add = (o) => { layer.add(o); return o; };
    if (it.kind === 'butterflies' && run.hour === 'night') return;
    if (it.kind === 'clouds' && scene.textures.exists('fx_cloud')) {
      for (let i = 0; i < Math.round(it.n * Math.max(1, view.w / 900)); i++) {
        const o = add(scene.add.image(R(-160, view.w + 160), R(at.y(it.y0), at.y(it.y1)), 'fx_cloud').setTint(HOUR_CLOUD[run.hour] ?? it.tint).setAlpha(it.alpha * R(0.6, 1)).setScale(k * R(0.7, 1.5)).setFlipX(Math.random() < 0.5));
        run.moving.push({ o, vx: it.speed * k * R(0.6, 1.4) });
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
    for (const [layer, run] of this.live) {
      // Bent parts hide while their sky is still fading in (drawn twice, they would show through it as patches);
      // then the sway grows from nothing.
      const whole = layer.alpha === 1;
      if (whole) run.grown = Math.min(1, run.grown + dt / 1.5);
      for (const b of run.bends) {
        b.m.setVisible(whole);
        if (whole) this.sway(b, t, run.grown);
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
        if (m.spin) o.angle += m.spin * dt;
        if (m.vx) {
          o.x += m.vx * dt;
          const half = o.displayWidth / 2;
          if (o.x - half > view.w) o.x = -half;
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
