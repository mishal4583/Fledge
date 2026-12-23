// The storybook: every story scene the player has seen, one world a page, to watch again. The ones still to come
// are dark, with a lock, so there is something left to find.
import { GAME_W } from '../utils/Constants.js';
import { WORLDS } from '../utils/Worlds.js';
import { SCENES, scenesOf, shots, unlocked, storyOnly, fetchStory, freeStory } from '../utils/Cutscenes.js';
import { label, panel, icon, CREAM, GOLD } from '../utils/Ui.js';
import ScreenScene from './ScreenScene.js';

const TILE_W = 320, TILE_H = 262, PIC_W = 292, PIC_H = 170;

export default class StorybookScene extends ScreenScene {
  constructor() { super('Storybook'); }

  build(data) {
    const open = SCENES.filter(unlocked);
    this.fetch = [];
    const latest = open.length ? open[open.length - 1].world : 0;
    const world = this.world = Math.min(WORLDS.length - 1, Math.max(0, data.world ?? latest));
    this.backdrop.setWorld(WORLDS[world]);
    this.header('STORYBOOK', open.length + '/' + SCENES.length);
    const g = this.group();

    panel(this, g, GAME_W / 2, 224, 420, 92, 'wood', { sprigs: true });
    g.add(label(this, GAME_W / 2, 224, WORLDS[world].name, 44, CREAM));
    [[76, '\u2039', world - 1], [644, '\u203a', world + 1]].forEach(([x, text, to]) => {
      const b = this.press(g, x, 224, 104, 96, { text, size: 56, radius: 34, onTap: () => this.turn(to) });
      if (to < 0 || to >= WORLDS.length) b.setEnabled(false);
    });

    // two to a row; a world's way ahead to the next comes last
    scenesOf(world).sort((a, b) => (a.id.startsWith('way') ? 1 : 0) - (b.id.startsWith('way') ? 1 : 0) || a.n - b.n).forEach((s, k) => {
      const x = k % 2 ? 532 : 188, y = 420 + Math.floor(k / 2) * 290, got = unlocked(s);
      const tile = this.press(g, x, y, TILE_W, TILE_H, {
        kind: got ? 'paper' : 'locked', radius: 26,
        onTap: () => (got ? this.watch(s) : this.tweens.add({ targets: tile.c, angle: { from: -3, to: 3 }, duration: 70, yoyo: true, repeat: 2, onComplete: () => tile.c.setAngle(0) })),
      });
      const pic = got && this.thumb(s);
      if (pic) tile.c.add(this.add.image(0, -30, pic));
      else {
        tile.c.add(this.add.graphics().fillStyle(0x1c2414, 0.55).fillRoundedRect(-PIC_W / 2, -30 - PIC_H / 2, PIC_W, PIC_H, 22));
        tile.c.add(this.add.image(0, -30, got ? icon(this, 'map') : icon(this, 'lock')));
      }
      tile.c.add(label(this, 0, 92, got ? s.title : '?', got ? 32 : 40, got ? '#4a2a0c' : CREAM));
    });

    // the pictures the tiles are cut from: fetched for this page, and let go once cut (a redraw cuts the late ones)
    if (this.fetch.length) fetchStory(this, this.fetch);
    freeStory(this);
    const left = SCENES.length - open.length;
    panel(this, g, GAME_W / 2, 1212, 560, 100, 'wood', { sprigs: true });
    g.add(label(this, GAME_W / 2, 1212, left ? 'PLAY ON TO FIND ' + left + ' MORE' : 'THE WHOLE STORY!', 34, GOLD));
  }

  // A rounded picture cut from the middle of the scene's first backdrop.
  thumb(s) {
    const first = shots(s.id)[0], bg = first.bgWide || first.bg, key = bg.find((k) => this.textures.exists(k)); // (a wide sky has its scenery in the middle)
    if (this.textures.exists('sb_' + s.id + '_' + bg[0])) return 'sb_' + s.id + '_' + bg[0]; // cut already
    if (bg[0] !== key) { this.have(bg[0]); if (storyOnly(bg[0])) this.fetch.push(bg[0]); } // on its way: redraw when it is here
    if (!key) return null;
    const name = 'sb_' + s.id + '_' + key;
    if (!this.textures.exists(name)) {
      const t = this.textures.createCanvas(name, PIC_W, PIC_H), c = t.getContext(), img = this.textures.get(key).getSourceImage();
      const ch = Math.min(img.height, (img.width * PIC_H) / PIC_W) * 0.8, cw = (ch * PIC_W) / PIC_H;
      c.beginPath(); c.roundRect ? c.roundRect(0, 0, PIC_W, PIC_H, 22) : c.rect(0, 0, PIC_W, PIC_H); c.clip();
      const cy = img.height > img.width ? 0.7 : 0.5; // a tall one has its scenery low down, under the sky
      c.drawImage(img, (img.width - cw) / 2, Math.min(img.height - ch, img.height * cy - ch / 2), cw, ch, 0, 0, PIC_W, PIC_H);
      t.refresh();
    }
    return name;
  }

  watch(s) { this.leave(() => { this.audio.init(); this.scene.start('Story', { ids: [s.id], back: 'Storybook', world: this.world }); }); }

  // pictures arrived: drawn again on the same page
  redraw() { if (!this.leaving && !this.load.isLoading()) this.scene.restart({ focus: this.focus.at, world: this.world }); } // (once all of this page's are here)

  turn(to) {
    if (to < 0 || to >= WORLDS.length) return;
    this.leave(() => this.scene.restart({ world: to }));
  }
}
