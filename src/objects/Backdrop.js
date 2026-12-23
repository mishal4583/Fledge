import { GAME_W } from '../utils/Constants.js';
import { view, showsSides } from '../utils/Layout.js';
import { pickTex } from '../utils/Worlds.js';
import SkyFx from './SkyFx.js';

// The sky behind everything, sized to whatever shape the screen is, and on wide screens the two pillars
// (tree trunks, rock walls) that frame the play column and hold the perches.
// A painted wide sky (bgw_<world>) is used when there is one; otherwise the portrait sky is repeated in
// mirror image to each side. What moves in a painting (water, lava, clouds...) is laid over it by SkyFx.
const PILLAR_W = 200;
const PILLAR_IN = 30;  // how far a pillar picture reaches into the play column
// a day sky shaded for a time of day, until its own painting has come: tint top-left, top-right, bottom-left, bottom-right
const HOURS = { morning: [0xfff0e0, 0xfff0e0, 0xffffff, 0xffffff], sunset: [0xff9a6a, 0xffb070, 0xffc890, 0xffd0a0], night: [0x3a4a8a, 0x3a4a8a, 0x5a6aa0, 0x5a6aa0] };

export default class Backdrop {
  constructor(scene, { pillars = true, pillarDepth = 4.7 } = {}) {
    this.scene = scene;
    this.skies = [0, 0.5].map((depth) => scene.add.container(0, 0).setScrollFactor(0).setDepth(depth));
    this.skies[1].setAlpha(0);
    this.fx = new SkyFx(scene);
    // above the perches (4.5), so a perch grows out of its trunk; below the nests (5)
    this.pillars = !pillars ? [] : [0, 1].map((i) => scene.add.tileSprite(0, 0, PILLAR_W, view.h, 'pillar')
      .setOrigin(0, 0).setScrollFactor(0).setDepth(pillarDepth).setFlipX(i === 1));
  }

  // [texture key, is it a wide painting]. hour: a time of day ('sunset', 'night'), painted as bg_<world>_<hour>;
  // until that has come the day sky is shaded for it (see paint)
  wanted() {
    const t = this.scene.textures;
    if (!t.exists('bg_meadow')) return ['sky', false];
    const id = this.world.id, at = this.hour ? '_' + this.hour : '';
    if (showsSides() && at && t.exists('bgw_' + id + at)) return ['bgw_' + id + at, true];
    if (at && t.exists('bg_' + id + at) && !(showsSides() && t.exists('bgw_' + id))) return ['bg_' + id + at, false];
    if (showsSides() && t.exists('bgw_' + id)) return ['bgw_' + id, true];
    return [pickTex(t, 'bg_' + id, 'bg_meadow'), false];
  }

  // Fill one layer so it covers the view, standing on the bottom edge.
  paint(layer, [key, wide]) {
    this.empty(layer);
    const src = this.scene.textures.get(key).getSourceImage();
    const k = Math.max(view.h / src.height, wide ? view.w / src.width : 0);
    const step = src.width * k;
    const n = wide ? 0 : Math.ceil(Math.max(0, view.w - step) / 2 / step);
    for (let i = -n; i <= n; i++) {
      // mirrored repeats join without a seam
      const pic = this.scene.add.image(view.w / 2 + i * step, view.h, key).setOrigin(0.5, 1).setScale(k).setFlipX(i % 2 !== 0);
      const shade = this.hour && !key.endsWith('_' + this.hour) ? HOURS[this.hour] : null;
      pic.isPic = true;
      layer.add(shade ? pic.setTint(...shade) : pic);
    }
    this.fx.lay(layer, layer.list.filter((o) => o.isPic), key, this.hour && !key.endsWith('_' + this.hour) ? this.hour : null);
    this.fxWaiting = this.fx.waiting(key);
  }

  empty(layer) {
    this.fx.clear(layer);
    layer.removeAll(true);
  }

  setWorld(world, fade = false) {
    this.world = world;
    this.dressPillars();
    const next = this.wanted();
    const [below, above] = this.skies;
    this.scene.tweens.killTweensOf(above);
    if (above.alpha > 0) this.paint(below, this.showing); // finish an unfinished fade
    above.setAlpha(0);
    const was = this.showing;
    this.showing = next;
    if (!fade || !was || was[0] === next[0]) { this.paint(below, next); return; }
    this.paint(above, next);
    this.scene.tweens.add({
      targets: above, alpha: 1, duration: 1400,
      onComplete: () => { this.paint(below, next); this.empty(above.setAlpha(0)); },
    });
  }

  // A sky that was still loading when we arrived.
  sync() {
    const [, above] = this.skies;
    if (above.alpha > 0 || this.scene.tweens.isTweening(above)) return;
    // (a tile sprite renames its texture internally, so what was asked for is remembered here)
    const pillarChanged = this.pillars.length && this.pillarKey !== this.pillarArt()[0];
    if (pillarChanged || this.wanted()[0] !== this.showing[0]) this.setWorld(this.world);
    else if (this.fxWaiting && !this.fx.waiting(this.showing[0])) this.paint(this.skies[0], this.showing); // its moving parts have come
  }

  layout() {
    const [below, above] = this.skies;
    this.scene.tweens.killTweensOf(above);
    this.empty(above.setAlpha(0));
    this.showing = this.wanted();
    this.paint(below, this.showing);
    this.dressPillars();
  }

  // A world with its own pillar uses it; the meadow-like worlds share the meadow trunk in their own shade.
  // [texture key, tint]; 'pillar' is the drawn stand-in
  pillarArt() {
    const w = this.world, painted = 'pillar_' + (w.art || 'meadow');
    if (!this.scene.textures.exists(painted)) return ['pillar', w.stump];
    return [painted, w.art ? 0xffffff : w.shade];
  }

  dressPillars() {
    if (!this.pillars.length) return;
    const [key, tint] = this.pillarArt();
    this.pillarKey = key;
    this.pillars.forEach((p, i) => {
      p.setTexture(key).setTint(tint).setVisible(showsSides());
      p.setSize(PILLAR_W, view.h);
      p.x = i ? view.ox + GAME_W - PILLAR_IN : view.ox + PILLAR_IN - PILLAR_W;
    });
  }

  // The pillars are part of the climb, so they move with it.
  scroll(camY) {
    this.pillars.forEach((p) => { p.tilePositionY = camY; });
  }
}
