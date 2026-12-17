// The collection: every bird, hatched or still to come. A hatched one can be chosen as a companion.
import { BIRDS } from '../utils/Constants.js';
import { Save } from '../utils/SaveStore.js';
import { label, panel, CREAM, GOLD, INK } from '../utils/Ui.js';
import ScreenScene from './ScreenScene.js';

export default class BirdsScene extends ScreenScene {
  constructor() { super('Birds'); }

  painting() { return 'birds'; }

  build() {
    const top = this.group(-380, 280), bottom = this.group(380, -262); // two columns on a wide screen
    this.header('MY BIRDS', Save.birds + '/' + BIRDS.length);
    const picked = Save.companion;

    BIRDS.forEach((b, i) => {
      const row = Math.floor(i / 3), x = 132 + (i % 3) * 228, y = 262 + row * 235;
      const got = i < Save.birds, mine = i === picked;
      const card = this.press(row < 2 ? top : bottom, x, y, 212, 218, {
        kind: mine ? 'honey' : 'wood', radius: 30,
        onTap: () => {
          if (got) { Save.setBird(mine ? 0 : i + 1); this.redraw(); } else this.tweens.add({ targets: card.c, angle: { from: -4, to: 4 }, duration: 70, yoyo: true, repeat: 2, onComplete: () => card.c.setAngle(0) });
        },
      });
      const pic = this.add.image(0, mine ? -8 : -18, 'bird' + i).setDisplaySize(mine ? 128 : 146, mine ? 128 : 146);
      if (!got) pic.setTint(0x14200c).setAlpha(0.55);
      const ink = mine ? INK : CREAM;
      card.c.add([pic, label(this, 0, 74, got ? b.name : (b.at - Save.nests) + ' NESTS', 28, ink)]);
      if (mine) card.c.add(label(this, 0, -80, 'WITH YOU', 28, INK));
    });

    const next = Save.nextBird;
    panel(this, bottom, 360, 1160, 640, 124, 'wood', { sprigs: true });
    if (next) {
      const left = next.at - Save.nests, prev = Save.birds ? BIRDS[Save.birds - 1].at : 0;
      bottom.add(label(this, 360, 1134, 'NEXT BIRD IN ' + left + (left === 1 ? ' NEST' : ' NESTS'), 34, GOLD));
      const g = this.add.graphics();
      g.fillStyle(0x1c2e0e, 0.8).fillRoundedRect(110, 1166, 500, 30, 15);
      const k = (Save.nests - prev) / (next.at - prev);
      if (k > 0) g.fillStyle(0xffd23f, 1).fillRoundedRect(110, 1166, Math.max(30, 500 * k), 30, 15);
      bottom.add(g);
    } else bottom.add(label(this, 360, 1158, 'ALL BIRDS HATCHED!', 40, GOLD));

    Save.markSeen(Save.birds);
  }
}
