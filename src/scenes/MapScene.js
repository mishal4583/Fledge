// The journey: the eight worlds climbing upward. Tapping one reached shows its creature.
import { GAME_W, STAGE_NESTS } from '../utils/Constants.js';
import { WORLDS } from '../utils/Worlds.js';
import { Save } from '../utils/SaveStore.js';
import { memoryDone } from '../utils/Story.js';
import { label, panel, button, icon, scenery, tappable, GOLD, INK } from '../utils/Ui.js';
import ScreenScene from './ScreenScene.js';

const AT = WORLDS.map((w, i) => ({ x: i % 2 ? 196 : 524, y: 1104 - i * 124 }));

export default class MapScene extends ScreenScene {
  constructor() { super('Map'); }

  painting() { return 'map'; }
  back() { this.go('Levels', { world: this.from }); } // the worlds are reached from the level path: back to the same page

  build(data) {
    this.openCard = undefined;
    this.from = data.from;
    const under = this.group(); // the trail across the middle, behind everything
    const low = this.group(-380, -266), high = this.group(380, 238), foot = this.group(); // two columns when wide
    this.low = low;
    const reached = WORLDS.filter((w, i) => Save.hasWorld(i)).length;
    this.header('THE JOURNEY', reached + '/' + WORLDS.length);

    // dotted trail from each world to the next
    const trail = (parent, i) => {
      const a = AT[i], b = AT[i + 1], g = this.add.graphics();
      for (let t = 0.12; t < 0.9; t += 0.09) {
        const x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t + Math.sin(t * Math.PI) * 26;
        g.fillStyle(0x4a2a0c, 0.55).fillCircle(x, y + 2, 9);
        g.fillStyle(Save.hasWorld(i + 1) ? 0xffe08a : 0xf2f2e8, 1).fillCircle(x, y, 7);
      }
      parent.add(g);
      return g;
    };
    [0, 1, 2].forEach((i) => trail(low, i));
    [4, 5, 6].forEach((i) => trail(high, i));
    this.join = trail(under, 3); // only joins up while the two halves are one column

    WORLDS.forEach((w, i) => {
      const open = Save.hasWorld(i);
      const node = this.add.container(AT[i].x, AT[i].y);
      (i < 4 ? low : high).add(node);
      const framed = this.have('kit_frame');
      if (!framed) node.add(this.add.ellipse(0, -16, 212, 142, 0xe9b959).setStrokeStyle(6, 0x8a5a2b));
      const [vw, vh] = framed ? [186, 138] : [196, 126];
      const view = this.have('bg_' + w.id) ? scenery(this, w.id, vw, vh) : null;
      const pic = view ? this.add.image(0, -16, view) : this.add.ellipse(0, -16, vw, vh, w.stump);
      node.add(pic);
      // the middle of the frame's opening sits on the picture
      if (framed) node.add(this.add.image(0, -16, 'kit_frame').setOrigin(0.5, 207 / 480).setScale(0.8));
      if (!open) {
        if (view) pic.setTint(0x78867c);
        node.add(this.add.image(0, -22, icon(this, 'lock')).setScale(0.7));
      }
      if (memoryDone(i) && this.have('crown_mark')) { // every feather of the world: its memory is whole, and it is crowned
        const k = this.add.image(0, -100, 'crown_mark');
        node.add(k.setScale(50 / k.height));
      }
      panel(this, node, 0, 48, 206, 52, 'paper', { radius: 22 });
      node.add(label(this, 0, 48, w.name, 28, INK));
      const show = () => { this.audio.init(); this.audio.pop(); this.card(i); };
      tappable(node, 214, 126, show);
      this.items.push({ box: () => [node.x + node.parentContainer.x, node.y + node.parentContainer.y, 226, 150], act: show });
    });

    panel(this, foot, GAME_W / 2, 1224, 620, 72, 'paper', { sprigs: true });
    foot.add(label(this, GAME_W / 2, 1224, 'TAP A WORLD TO EXPLORE', 32, INK));
    if (data.open !== undefined) this.time.delayedCall(0, () => this.card(data.open));
  }

  arrange() {
    super.arrange();
    this.join.setVisible(this.low.x === 0);
  }

  // one world, close up
  card(i) {
    if (this.modal) return;
    if (this.redrawn) this.redrawn.open = i;
    const w = WORLDS[i], open = Save.hasWorld(i);
    const c = this.modal = this.add.container(0, 0).setDepth(20);
    this.openCard = i;
    const dim = this.add.rectangle(GAME_W / 2, 640, 10000, 10000, 0x14240c, 0.68);
    let armed = false;
    dim.setInteractive().on('pointerdown', () => { armed = true; }).on('pointerup', () => { if (armed) this.closeModal(); });
    c.add(dim);
    panel(this, c, 360, 640, 624, 800, 'paper', { sprigs: true, radius: 44 });
    c.add(label(this, 360, 296, w.name, 60, INK));
    const view = this.have('bg_' + w.id) ? scenery(this, w.id, 540, 290, false) : null;
    if (view) {
      const pic = this.add.image(360, 484, view);
      if (!open) pic.setTint(0x78867c);
      c.add(pic);
    }
    if (open) {
      const key = w.threat.key;
      if (this.have(key)) {
        const beast = this.add.image(360, 696, key);
        beast.setScale(Math.min(150 / beast.width, 130 / beast.height));
        c.add(beast);
      }
      c.add(label(this, 360, 796, w.threat.hint, 30, INK, { wordWrap: { width: 540 } }));
      const best = Save.bestNests(i);
      c.add(label(this, 360, 854, best ? 'BEST HERE  ' + Math.min(best, STAGE_NESTS) + ' OF ' + STAGE_NESTS + ' NESTS' : 'REACHED', 30, INK));
    } else {
      c.add(this.add.image(360, 700, icon(this, 'lock')).setScale(1.3));
      c.add(label(this, 360, 812, 'Reach it in Endless or finish\nits levels to meet its creature', 30, INK));
    }
    button(this, c, 360, 954, 340, 100, { text: 'CLOSE', size: 40, onTap: () => this.closeModal() });
    this.focus.ring.clear();
  }

  closeModal() {
    this.openCard = undefined;
    if (this.redrawn) this.redrawn.open = undefined;
    super.closeModal();
  }

  // a picture that arrives while a card is up redraws the screen with the same card open
  update() {
    this.backdrop.sync();
    if (!this.leaving && !this.touched && this.awaited.some((k) => this.textures.exists(k))) this.again({ open: this.openCard, from: this.from });
  }
}
