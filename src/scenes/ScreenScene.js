// What every menu screen shares: the sky behind it, groups that move apart on wide screens, a back
// button, and the keyboard (arrows move, Enter or Space press, Esc goes back).
import { GAME_W, GAME_H } from '../utils/Constants.js';
import { WORLDS } from '../utils/Worlds.js';
import { YT } from '../utils/YTSdk.js';
import Backdrop from '../objects/Backdrop.js';
import KeyFocus from '../utils/KeyFocus.js';
import { view, isWide, showsSides, onLayout, centreCamera } from '../utils/Layout.js';
import { onInputMode } from '../utils/InputMode.js';
import { button, panel, label, INK } from '../utils/Ui.js';
import { startRun } from '../utils/Run.js';

export default class ScreenScene extends Phaser.Scene {
  create(data) {
    YT.gameReady();
    this.sys.settings.data = {}; // or the next visit without any would be given these again: an old page, a closed card
    this.registry.set('state', 'menu');
    this.audio = this.registry.get('audio');
    this.audio.setWorld(WORLDS[0].sound);
    centreCamera(this);
    this.backdrop = new Backdrop(this, { pillars: false });
    this.backdrop.setWorld(WORLDS[0]);
    this.add.rectangle(GAME_W / 2, GAME_H / 2, 10000, 10000, 0x14240c, 0.14).setDepth(0.6);
    this.items = [];
    this.groups = [];
    this.awaited = [];
    this.stale = false; // its words have changed: draw it again
    this.modal = null;
    this.leaving = false;
    this.redrawn = null;
    this.art = null;
    // Drawn again under a finger that came down in the very instant before: the new button takes over the press (see
    // tappable in utils/Ui.js), or the tap would be lost.
    this.carried = this.input.manager.pointers.find((p) => p.isDown && p.downTime === this.downAt)?.downTime ?? null;
    this.input.on('pointerdown', (p) => { this.downAt = p.downTime; });
    this.build(data || {});
    this.focus = new KeyFocus(this, this.items);
    this.focus.at = data?.focus ?? -1;
    onLayout(this, () => this.arrange());
    onInputMode(this, () => this.rewrite());
    this.input.once('pointerdown', () => this.audio.init());
    this.buildKeys();
    this.events.once('shutdown', () => this.input.keyboard.removeAllListeners());
  }

  // a container that sits in the column on tall screens and moves by (dx, dy) on wide ones
  group(dx = 0, dy = 0) {
    const c = this.add.container(0, 0).setDepth(1);
    this.groups.push({ c, dx, dy });
    return c;
  }

  // a button that the keyboard can reach too
  press(parent, x, y, w, h, opts) {
    const onTap = opts.onTap;
    const b = button(this, parent, x, y, w, h, { ...opts, onTap: () => { this.audio.init(); this.audio.pop(); onTap?.(); } });
    this.items.push({ box: b.box, act: b.act });
    return b;
  }

  // back button, title and a count, the same on every screen
  header(title, count, picture) {
    const g = this.group();
    this.press(g, 92, 84, 150, 100, { text: '‹ BACK', size: 34, radius: 34, onTap: () => this.back() });
    panel(this, g, 375, 84, 370, 100, 'paper', { sprigs: true });
    g.add(label(this, 375, 84, title, 44, INK));
    panel(this, g, 644, 84, 122, 92, 'wood', { radius: 34 });
    if (picture) {
      const pic = this.add.image(622, 82, picture);
      g.add(pic.setScale(48 / Math.max(pic.width, pic.height)));
    }
    const n = label(this, picture ? 668 : 644, 84, count, 34);
    g.add(n.setScale(Math.min(1, (picture ? 52 : 104) / n.width)));
  }

  // true when the picture is there; otherwise the screen is redrawn when it arrives
  have(key) {
    if (this.textures.exists(key)) return true;
    this.awaited.push(key);
    return false;
  }

  buildKeys() {
    const key = (name, fn) => this.input.keyboard.on('keydown-' + name, (e) => { if (!(e && e.repeat)) fn(); });
    const press = () => { if (this.modal) this.closeModal(); else this.focus.press(); };
    key('ESC', () => { if (this.modal) this.closeModal(); else this.back(); });
    key('ENTER', press);
    key('SPACE', press);
    ['LEFT', 'UP'].forEach((n) => key(n, () => { if (!this.modal) this.focus.move(-1); }));
    ['RIGHT', 'DOWN'].forEach((n) => key(n, () => { if (!this.modal) this.focus.move(1); }));
  }

  // A screen may have a painting of its own behind it, in place of the meadow.
  painting() { return null; }

  paint() {
    const name = this.painting();
    if (!name) return;
    const key = showsSides() && this.have('uibgw_' + name) ? 'uibgw_' + name : this.have('uibg_' + name) ? 'uibg_' + name : null;
    this.art?.destroy();
    this.art = key ? this.add.image(GAME_W / 2, GAME_H / 2, key).setDepth(0.55) : null;
    this.art?.setScale(Math.max(view.w / this.art.width, view.h / this.art.height));
  }

  arrange() {
    this.paint();
    const wide = isWide();
    this.groups.forEach(({ c, dx, dy }) => c.setPosition(wide ? dx : 0, wide ? dy : 0));
    this.backdrop.layout();
    this.focus.draw();
  }

  // Not under a finger: the button being pressed would be gone before it is let go.
  get touched() { return this.input.manager.pointers.some((p) => p.isDown); }

  update() {
    this.backdrop.sync();
    if (!this.modal && !this.touched && (this.stale || this.awaited.some((k) => this.textures.exists(k)))) this.redraw();
  }

  // A screen is left only once: a key and a tap in the same instant must not start two things.
  leave(start) {
    if (this.leaving) return;
    this.leaving = true;
    this.downAt = null;
    start();
  }

  go(key, data) { this.leave(() => this.scene.start(key, data)); }
  run(daily, level = null) { this.leave(() => { this.audio.init(); startRun(this, daily, level); }); }
  redraw() { this.again(); }
  // Drawn again on the next frame. A card opened or closed before that is passed on in `redrawn` (what the new screen is
  // built from), or it would be lost.
  again(data = {}) { if (!this.leaving) this.scene.restart(this.redrawn = { focus: this.focus.at, ...data }); }
  back() { this.go('Menu'); }
  closeModal() { this.modal?.destroy(); this.modal = null; this.focus.draw(); }
  build() {}
  rewrite() {}
}
