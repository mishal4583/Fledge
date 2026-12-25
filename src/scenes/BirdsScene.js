// The collection: every bird, hatched or still to come. A hatched one can be chosen as a companion.
import { BIRDS } from '../utils/Constants.js';
import { WORLDS } from '../utils/Worlds.js';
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

    // five to a row; a friend not yet freed sits behind the bars of its thief's cage, with the world it waits in
    BIRDS.forEach((b, i) => {
      const row = Math.floor(i / 5), x = 88 + (i % 5) * 136, y = 250 + row * 222;
      const got = Save.hasBird(i), mine = i === picked, friend = b.friend !== undefined;
      const card = this.press(row < 2 ? top : bottom, x, y, 130, 208, {
        kind: mine ? 'honey' : 'wood', radius: 28,
        onTap: () => {
          if (got) { Save.setBird(mine ? 0 : i + 1); this.redraw(); } else this.tweens.add({ targets: card.c, angle: { from: -4, to: 4 }, duration: 70, yoyo: true, repeat: 2, onComplete: () => card.c.setAngle(0) });
        },
      });
      const pic = this.add.image(0, mine ? -10 : -20, 'bird' + i).setDisplaySize(mine ? 92 : 104, mine ? 92 : 104);
      if (!got) pic.setTint(0x14200c).setAlpha(0.55);
      const ink = mine ? INK : CREAM;
      const fitted = (t) => t.setScale(Math.min(1, 114 / t.width));
      card.c.add([pic, fitted(label(this, 0, 70, got ? b.name : friend ? WORLDS[b.friend].name : (b.at - Save.nests) + ' NESTS', got ? 24 : 21, ink))]);
      if (!got && friend) {
        const bars = this.add.image(0, -16, 'cage');
        card.c.add(bars.setScale(110 / bars.height));
      }
      if (mine) card.c.add(fitted(label(this, 0, -84, 'WITH YOU', 24, INK)));
    });

    const next = Save.nextBird;
    panel(this, bottom, 360, 1160, 640, 124, 'wood', { sprigs: true });
    if (next) {
      const left = next.at - Save.nests, prev = Save.lastBirdAt;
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
