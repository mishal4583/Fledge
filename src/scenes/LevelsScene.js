// The level path: one world a page, its eight levels climbing from the bottom, with the feathers won on each.
import { GAME_W } from '../utils/Constants.js';
import { WORLDS } from '../utils/Worlds.js';
import { LEVELS, PER_WORLD } from '../utils/Levels.js';
import { villainOf } from '../utils/Villains.js';
import { Save } from '../utils/SaveStore.js';
import { chickTex, familyOf, foundHome, isEnding, isReunion, isStolen, lostTex } from '../utils/Story.js';
import { label, panel, icon, tappable, CREAM, INK } from '../utils/Ui.js';
import ScreenScene from './ScreenScene.js';

const PAGES = Math.ceil(LEVELS.length / PER_WORLD);
const AT = [200, 372, 530, 388, 210, 350, 516, 360].map((x, i) => ({ x, y: 1066 - i * 104 }));
const NODE = 112;

export default class LevelsScene extends ScreenScene {
  constructor() { super('Levels'); }

  build(data) {
    const next = Save.nextLevel(LEVELS.length);
    const world = this.world = Math.min(PAGES - 1, Math.max(0, data.world ?? LEVELS[next].world));
    this.backdrop.setWorld(WORLDS[world]);
    this.audio.setWorld(WORLDS[world].sound);
    this.header('LEVELS', String(Save.featherTotal), 'feather_full');
    const g = this.group();

    panel(this, g, GAME_W / 2, 224, 420, 92, 'wood', { sprigs: true });
    g.add(label(this, GAME_W / 2, 224, WORLDS[world].name, 44, CREAM));
    const turn = (x, text, to) => {
      const b = this.press(g, x, 224, 104, 96, { text, size: 56, radius: 34, onTap: () => this.turn(to) });
      if (to < 0 || to >= PAGES) b.setEnabled(false);
    };
    turn(76, '‹', world - 1);
    turn(644, '›', world + 1);

    const first = world * PER_WORLD;
    const trail = this.add.graphics();
    g.add(trail);
    for (let k = 0; k < PER_WORLD - 1; k++) {
      const a = AT[k], b = AT[k + 1];
      for (let t = 0.2; t < 0.85; t += 0.15) {
        const x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t;
        trail.fillStyle(0x2a1a06, 0.5).fillCircle(x, y + 2, 9);
        trail.fillStyle(Save.levelDone(first + k) ? 0xffe08a : 0xf2f2e8, 1).fillCircle(x, y, 7);
      }
    }
    AT.forEach((at, k) => this.node(g, at, first + k, first + k === next));
    this.families(g, world);

    const play = this.press(g, 262, 1212, 400, 104, { text: 'PLAY LEVEL ' + (next + 1), size: 42, sprigs: true, onTap: () => this.play(next) });
    this.items.unshift(this.items.pop()); // Enter plays: it comes before the back button for the keyboard
    this.press(g, 580, 1212, 196, 104, { kind: 'leaf', radius: 46, text: 'WORLDS', size: 32, onTap: () => this.go('Map') });
    this.playButton = play;
  }

  // Beside each family's nest: the little egg still to be brought there (in the thief's cage, if he has it),
  // or the chick that came out of it, home and happy.
  families(parent, world) {
    ['chick_', 'lost_'].forEach((k) => [false, true].forEach((second) => this.have(k + familyOf(world, second)))); // redrawn once they have loaded
    const put = (x, y, key, tall) => {
      const p = this.add.image(x, y, key);
      parent.add(p.setScale(tall / p.height));
      return p;
    };
    const happy = (p) => this.tweens.add({ targets: p, y: p.y - 14, duration: 420, yoyo: true, repeat: -1, ease: 'Quad.easeOut' });
    AT.forEach(({ x, y }, k) => {
      if (!isReunion(k)) return;
      const index = world * PER_WORLD + k, at = x + 168;
      if (isEnding(LEVELS[index])) { // the egg's own family: not given away before the end
        if (foundHome()) happy(put(at, y, this.have('hero_bird') ? 'hero_bird' : 'bird11', 112));
        return;
      }
      if (Save.levelDone(index)) { happy(put(at, y, chickTex(this, world, k >= PER_WORLD / 2), 92)); return; }
      const egg = put(at, y + 6, lostTex(this, world, k >= PER_WORLD / 2), 56).setAlpha(Save.levelOpen(index) ? 1 : 0.75);
      if (isStolen(LEVELS[index])) put(at, y - 4, villainOf(world).holder, 108).setAlpha(egg.alpha);
    });
  }

  node(parent, at, index, current) {
    const open = Save.levelOpen(index), done = Save.levelDone(index);
    const c = this.add.container(at.x, at.y);
    parent.add(c);
    const boss = !!LEVELS[index].boss && this.textures.exists('node_boss');
    const state = boss ? 'boss' : !open ? 'locked' : current ? 'current' : done ? 'done' : 'open';
    // the world's last level stands out
    if (index % PER_WORLD === PER_WORLD - 1 && this.textures.exists('node_wreath')) c.add(this.add.image(0, 0, 'node_wreath').setDisplaySize(168, 168));
    if (this.textures.exists('node_' + state)) c.add(this.add.image(0, 0, 'node_' + state).setDisplaySize(NODE + 8, NODE + 8));
    else {
      const fill = { locked: 0x6d7462, current: 0xf2a216, done: 0x6fa52c, open: 0xf2dca8 }[state];
      c.add([this.add.circle(0, 6, NODE / 2, 0x14200a, 0.35), this.add.circle(0, 0, NODE / 2, fill).setStrokeStyle(7, current ? 0xfff3c4 : 0x4a2a0c)]);
    }
    if (open) {
      c.add(label(this, 0, -2, String(index + 1), 50, state === 'open' ? INK : '#ffffff', state === 'open' ? {} : { stroke: '#2f2408', strokeThickness: 6 }));
    } else c.add(this.add.image(0, 0, icon(this, 'lock')).setScale(0.66));
    const l = LEVELS[index];
    if (l.chase || l.boss || l.flood?.rider) { // the thief's face marks the levels he is in
      const p = this.add.image(46, -42, villainOf(l.world).id + '_head');
      c.add(p.setScale(54 / p.height).setAlpha(open ? 1 : 0.55));
    }
    if (open) {
      const mask = Save.feathers(index);
      [-36, 0, 36].forEach((x, k) => {
        c.add(this.add.image(x, k === 1 ? 66 : 58, mask & (1 << k) ? 'feather_full' : 'feather_empty').setDisplaySize(42, 42));
      });
    }
    if (current) this.tweens.add({ targets: c, scale: 1.08, duration: 620, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    const act = () => {
      if (open) { this.audio.init(); this.audio.pop(); this.play(index); } else this.tweens.add({ targets: c, x: at.x + 9, duration: 55, yoyo: true, repeat: 2 });
    };
    tappable(c, NODE, NODE, act, { enabled: () => !current }); // the pulsing one keeps its own size changes
    if (current) c.on('pointerup', act);
    this.items.push({ box: () => [c.x + c.parentContainer.x, c.y + c.parentContainer.y, NODE + 20, NODE + 20], act, on: () => open });
  }

  play(index) { this.run(false, index); }

  turn(to) {
    if (to < 0 || to >= PAGES) return;
    this.leave(() => this.scene.restart({ world: to }));
  }

  // a late picture redraws the same page
  redraw() { if (!this.leaving) this.scene.restart({ focus: this.focus.at, world: this.world }); }
}
