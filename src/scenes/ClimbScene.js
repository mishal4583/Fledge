// The Endless page: your rank and its three missions, what the next rank gives, where to set out from, and FLY.
import { GAME_W } from '../utils/Constants.js';
import { Save } from '../utils/SaveStore.js';
import { WORLDS } from '../utils/Worlds.js';
import { rankOf, TOP } from '../utils/Climb.js';
import { words } from '../utils/InputMode.js';
import { label, panel, button, icon, medal, scenery, goalRows, GOLD, INK, CREAM } from '../utils/Ui.js';
import { lostTex } from '../utils/Story.js';
import ScreenScene from './ScreenScene.js';

const fitted = (t, max) => t.setScale(Math.min(1, max / t.width));

export default class ClimbScene extends ScreenScene {
  constructor() { super('Climb'); }

  build(data) {
    const left = this.group(-380, 190), right = this.group(380, -270); // two columns on a wide screen
    const rank = Save.rank, next = rankOf(rank.n + 1), mid = GAME_W / 2;
    this.header('ENDLESS', String(Save.best), 'egg');

    // the rank, and what the next one brings
    panel(this, left, mid, 272, 632, 240, 'paper', { sprigs: true, radius: 40 });
    left.add([
      this.add.image(150, 262, medal(this, rank.n)).setDisplaySize(172, 172),
      label(this, 432, 196, rank.stars ? 'RANK  ★ ' + rank.stars : `RANK ${rank.n + 1} OF ${TOP + 1}`, 28, INK),
      fitted(label(this, 432, 240, rank.name, 52, INK), 380),
      label(this, 432, 290, 'NEXT RANK GIVES', 24, INK),
    ]);
    const gives = label(this, 432, 340, next.reward, 28, INK, { wordWrap: { width: 380 }, lineSpacing: -6 });
    left.add(gives.setScale(Math.min(1, 74 / gives.height)));

    panel(this, left, mid, 552, 632, 282, 'wood', { sprigs: true });
    left.add(label(this, mid, 446, 'DO ALL THREE FOR THE NEXT RANK', 30, GOLD));
    goalRows(this, left, mid, 504, 548, Save.missions(), { rowH: 62, size: 30, strip: true });

    // where to set out from: every world reached in an endless run, once the rank for it is won
    const at = Save.climbStart, w = WORLDS[at], free = Save.perks.anywhere;
    panel(this, right, mid, 800, 632, 176, 'wood');
    const view = this.have('bg_' + w.id) ? scenery(this, w.id, 170, 128, false) : null;
    if (view) right.add(this.add.image(mid, 800, view));
    right.add([label(this, mid, 744, 'START IN', 24, GOLD, { stroke: '#2f4a24', strokeThickness: 6 }),
      fitted(label(this, mid, 846, w.name, 32, CREAM, { stroke: '#2f4a24', strokeThickness: 8 }), 220)]);
    if (free) {
      const open = WORLDS.map((x, i) => i).filter((i) => Save.climbReached(i)), k = open.indexOf(at);
      const go = (d) => { Save.setClimbStart(open[(k + d + open.length) % open.length]); this.again(); };
      if (open.length > 1) {
        this.press(right, 128, 800, 130, 120, { kind: 'leaf', text: '‹', size: 70, radius: 40, onTap: () => go(-1) });
        this.press(right, 592, 800, 130, 120, { kind: 'leaf', text: '›', size: 70, radius: 40, onTap: () => go(1) });
      }
    } else {
      right.add([this.add.image(138, 790, icon(this, 'lock')).setScale(0.6), label(this, 138, 838, 'RANK 3', 26, CREAM)]);
      right.add(label(this, 582, 800, 'OTHER\nWORLDS\nCOME WITH\nRANK 3', 24, CREAM));
    }

    // what is kept from every run
    panel(this, right, mid, 942, 632, 84, 'paper');
    const c = Save.climb, egg = this.add.image(394, 942, lostTex(this, 0));
    right.add([fitted(label(this, 202, 942, 'HIGHEST ' + c.n + (c.n === 1 ? ' NEST' : ' NESTS'), 30, INK), 290), egg.setScale(54 / egg.height), fitted(label(this, 540, 942, c.e + (c.e === 1 ? ' EGG SAVED' : ' EGGS SAVED'), 30, INK), 230)]);

    this.press(right, 448, 1108, 456, 144, { text: words('FLY', 'FLY  (E)'), size: 64, sprigs: true, onTap: () => this.run(false) });
    this.press(right, 126, 1108, 168, 144, { kind: 'leaf', text: 'ALL\nRANKS', size: 34, radius: 44, onTap: () => this.ranks() });
    // Enter flies: that button comes first for the keyboard
    this.items.unshift(...this.items.splice(this.items.length - 2, 1));
    this.input.keyboard.on('keydown-E', (e) => { if (!(e && e.repeat) && !this.modal) this.run(false); });
    if (data.ranks) this.time.delayedCall(0, () => this.ranks());
  }

  rewrite() {
    if (this._words !== undefined && this._words !== words('a', 'b')) this.stale = true;
    this._words = words('a', 'b');
  }

  // every rank there is and what it gives
  ranks() {
    if (this.modal) return;
    if (this.redrawn) this.redrawn.ranks = true;
    const c = this.modal = this.add.container(0, 0).setDepth(20), mine = Save.rank.n;
    const dim = this.add.rectangle(GAME_W / 2, 640, 10000, 10000, 0x14240c, 0.72);
    let armed = false;
    dim.setInteractive().on('pointerdown', () => { armed = true; }).on('pointerup', () => { if (armed) this.closeModal(); });
    c.add(dim);
    panel(this, c, 360, 606, 672, 1080, 'paper', { sprigs: true, radius: 44 });
    c.add(label(this, 360, 118, 'ALL RANKS', 50, INK));
    for (let n = 0; n <= TOP; n++) {
      const r = rankOf(n), y = 202 + n * 94, got = n <= mine;
      if (n === Math.min(mine, TOP)) panel(this, c, 360, y, 632, 90, 'honey', { radius: 26 });
      const pic = this.add.image(96, y, medal(this, n)).setDisplaySize(80, 80);
      if (!got) pic.setTint(0x6f6a58).setAlpha(0.6);
      const name = label(this, 156, y - 20, r.name, 32, INK).setOrigin(0, 0.5), what = label(this, 156, y + 18, r.reward || 'Where every egg begins', 24, INK).setOrigin(0, 0.5);
      what.setScale(Math.min(1, 494 / what.width));
      if (!got) { name.setAlpha(0.75); what.setAlpha(0.75); }
      c.add([pic, name, what]);
    }
    button(this, c, 360, 1200, 340, 100, { text: 'CLOSE', size: 40, onTap: () => this.closeModal() });
    this.focus.ring.clear();
  }

  closeModal() {
    if (this.redrawn) this.redrawn.ranks = undefined;
    super.closeModal();
  }
}
