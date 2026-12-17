// Every egg there is: pick one you own, or see how to get the rest.
import { pickTex } from '../utils/Worlds.js';
import { Save } from '../utils/SaveStore.js';
import { eggList, chosenEgg, chooseEgg } from '../utils/Eggs.js';
import { label, panel, icon, INK } from '../utils/Ui.js';
import ScreenScene from './ScreenScene.js';

export default class EggsScene extends ScreenScene {
  constructor() { super('Eggs'); }

  build() {
    const show = this.group(-380, 297), grid = this.group(380, -232); // two columns on a wide screen
    const list = eggList(), mine = chosenEgg(list);
    const owned = list.filter((e) => e.open).length;
    this.header('MY EGGS', (owned - 1) + '/' + (list.length - 1));

    panel(this, show, 360, 286, 380, 288, 'wood', { sprigs: true });
    const shell = this.add.image(360, 262, pickTex(this.textures, mine.tex, 'egg')).setScale(2.2).setTint(mine.tint);
    show.add([this.add.image(360, 350, 'nestBack').setScale(1.7), shell, this.add.image(360, 350, 'nestFront').setScale(1.7)]);
    this.tweens.add({ targets: shell, y: 250, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });

    panel(this, show, 360, 496, 620, 100, 'paper', { sprigs: true });
    const name = label(this, 360, 476, mine.name, 40, INK);
    const how = label(this, 360, 520, mine.how, 28, INK);
    show.add([name, how]);

    list.forEach((e, i) => {
      const inRow = Math.min(4, list.length - (i - (i % 4))); // a short last row is centred
      const x = 360 + ((i % 4) - (inRow - 1) / 2) * 160, y = 642 + Math.floor(i / 4) * 155;
      const current = e === mine;
      const cell = this.press(grid, x, y, 146, 142, {
        kind: current ? 'honey' : e.open ? 'paper' : 'locked', radius: 28,
        onTap: () => {
          if (chooseEgg(e)) { this.redraw(); return; }
          name.setText(e.name);
          how.setText(e.how);
          this.tweens.add({ targets: cell.c, angle: { from: -5, to: 5 }, duration: 70, yoyo: true, repeat: 2, onComplete: () => cell.c.setAngle(0) });
        },
      });
      const pic = this.add.image(0, i ? -2 : -16, pickTex(this.textures, e.tex, 'egg')).setScale(i ? 1.35 : 1.15).setTint(e.tint);
      cell.c.add(pic);
      if (!i) cell.c.add(label(this, 0, 46, 'AUTO', 28, INK));
      if (!e.open) {
        pic.setTint(0x10180c).setAlpha(0.45);
        cell.c.add(this.add.image(34, 34, icon(this, 'lock')).setScale(0.6));
      }
    });

    Save.markSeen(0, owned);
  }
}
