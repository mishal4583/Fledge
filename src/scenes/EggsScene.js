// Every egg and every nest there is: pick one you own, or see how to get the rest.
import { pickTex } from '../utils/Worlds.js';
import { Save } from '../utils/SaveStore.js';
import { eggList, chosenEgg, chooseEgg, nestList } from '../utils/Eggs.js';
import { label, panel, icon, INK } from '../utils/Ui.js';
import ScreenScene from './ScreenScene.js';

export default class EggsScene extends ScreenScene {
  constructor() { super('Eggs'); }

  painting() { return 'eggs'; }

  build(data) {
    this.tab = data.tab === 'nests' ? 'nests' : 'eggs';
    const nests = this.tab === 'nests';
    const show = this.group(-380, 315), grid = this.group(380, -250); // two columns on a wide screen
    const eggs = eggList(), egg = chosenEgg(eggs);
    const homes = nestList(), home = homes[Save.nestPick];
    const list = nests ? homes : eggs, mine = nests ? home : egg;
    const owned = list.filter((e) => e.open).length - 1; // not counting AUTO
    this.header(nests ? 'MY NESTS' : 'MY EGGS', owned + '/' + (list.length - 1));

    // tabs first, so the keyboard keeps its place on them when the list changes
    const newEggs = eggs.filter((e) => e.open).length > Save.seenEggs;
    const newNests = homes.filter((e) => e.open).length - 1 > Save.seenNests;
    [['eggs', 'EGGS', 210, nests && newEggs], ['nests', 'NESTS', 510, !nests && newNests]].forEach(([tab, text, x, fresh]) => {
      const on = tab === this.tab;
      const b = this.press(grid, x, 1210, 280, 104, {
        kind: on ? 'honey' : 'leaf', radius: 52, text, size: 44,
        onTap: () => { if (!on) this.show(tab); },
      });
      if (fresh) b.c.add([this.add.circle(122, -40, 22, 0xe8492f).setStrokeStyle(4, 0xffffff), label(this, 122, -40, '!', 28, '#ffffff')]);
    });

    panel(this, show, 360, 268, 380, 240, 'wood', { sprigs: true });
    const worn = this.nestArt(home.suffix);
    const shell = this.add.image(360, 236, pickTex(this.textures, egg.tex, 'egg')).setScale(2).setTint(egg.tint);
    show.add([this.add.image(360, 318, 'nestBack' + worn).setScale(1.5), shell, this.add.image(360, 318, 'nestFront' + worn).setScale(1.5)]);
    this.tweens.add({ targets: shell, y: 226, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });

    panel(this, show, 360, 452, 620, 100, 'paper', { sprigs: true });
    const name = label(this, 360, 432, mine.name, 40, INK);
    const how = label(this, 360, 476, mine.how, 28, INK);
    show.add([name, how]);

    panel(this, grid, 360, 834, 690, 634, 'wood');
    const cols = nests ? 3 : 5;
    const [w, h, dx, dy, top] = nests ? [204, 190, 218, 204, 626] : [122, 112, 132, 122, 580];
    list.forEach((e, i) => {
      const inRow = Math.min(cols, list.length - (i - (i % cols))); // a short last row is centred
      const x = 360 + ((i % cols) - (inRow - 1) / 2) * dx, y = top + Math.floor(i / cols) * dy;
      const current = e === mine;
      const cell = this.press(grid, x, y, w, h, {
        kind: current ? 'honey' : e.open ? 'paper' : 'locked', radius: 26,
        onTap: () => {
          if (e.open) {
            if (nests) Save.setNest(e.nest); else chooseEgg(e);
            this.redraw();
            return;
          }
          name.setText(e.name);
          const [have, need, unit = ''] = e.progress || [0, 0];
          how.setText(need > 1 ? `${e.how}  ·  ${Math.min(have, need)}/${need}${unit}` : e.how);
          how.setScale(Math.min(1, 580 / how.width));
          this.tweens.add({ targets: cell.c, angle: { from: -5, to: 5 }, duration: 70, yoyo: true, repeat: 2, onComplete: () => cell.c.setAngle(0) });
        },
      });
      const pic = nests
        ? this.add.image(0, i ? 0 : -18, 'nestBack' + this.nestArt(e.suffix)).setScale(i ? 1.1 : 0.95)
        : this.add.image(0, i ? 0 : -14, pickTex(this.textures, e.tex, 'egg')).setScale(i ? 1.15 : 0.9).setTint(e.tint);
      cell.c.add(pic);
      if (!i) cell.c.add(label(this, 0, h / 2 - 24, 'AUTO', 28, INK));
      if (!e.open) {
        pic.setTint(0x10180c).setAlpha(0.6);
        cell.c.add(this.add.image(w / 2 - 28, h / 2 - 28, icon(this, 'lock')).setScale(0.55));
      }
    });

    if (nests) Save.markSeen(0, 0, owned); else Save.markSeen(0, owned + 1);
  }

  // the texture suffix of a nest, once its picture is here
  nestArt(suffix) { return suffix && this.have('nestBack' + suffix) ? suffix : ''; }

  show(tab) { if (!this.leaving) this.scene.restart({ focus: this.focus.at, tab }); }
  redraw() { this.show(this.tab); }
}
