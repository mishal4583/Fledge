// The level path: one world a page, its levels (four to eight) climbing from the bottom, with the feathers won on each.
import { GAME_W } from '../utils/Constants.js';
import { WORLDS } from '../utils/Worlds.js';
import { LEVELS, firstOf, sizeOf, isLast } from '../utils/Levels.js';
import { villainOf } from '../utils/Villains.js';
import { Save } from '../utils/SaveStore.js';
import { chickTex, familyOf, foundHome, heroTex, isEnding, isReunion, isStolen, lostTex, secondHalf, memoryOf, memoryPieces, memoryDone, rememberedOf } from '../utils/Story.js';
import { fetchStory } from '../utils/Cutscenes.js';
import { label, panel, button, icon, tappable, CREAM, INK } from '../utils/Ui.js';
import ScreenScene from './ScreenScene.js';

const PAGES = WORLDS.length;
// where a world's levels sit: the same climb, its steps spread over the page
const PATH = [200, 372, 530, 388, 210, 350, 516, 360];
const spots = (n) => PATH.slice(0, n).map((x, i) => ({ x, y: 1066 - (i * 728) / Math.max(1, n - 1) }));
const NODE = 112;
const MEM = { x: 598, y: 1050, w: 176, h: 110 }; // the memory picture, right of the first level
const VEIL = 0x2a1e3c;                          // a piece not yet won back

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

    const first = firstOf(world), AT = this.at = spots(sizeOf(world));
    const trail = this.add.graphics();
    g.add(trail);
    for (let k = 0; k < AT.length - 1; k++) {
      const a = AT[k], b = AT[k + 1];
      for (let t = 0.2; t < 0.85; t += 0.15) {
        const x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t;
        trail.fillStyle(0x2a1a06, 0.5).fillCircle(x, y + 2, 9);
        trail.fillStyle(Save.levelDone(first + k) ? 0xffe08a : 0xf2f2e8, 1).fillCircle(x, y, 7);
      }
    }
    AT.forEach((at, k) => this.node(g, at, first + k, first + k === next));
    this.families(g, world);
    this.memory(g, world);

    const play = this.press(g, 262, 1212, 400, 104, { text: 'PLAY LEVEL ' + (next + 1), size: 42, sprigs: true, onTap: () => this.play(next) });
    this.items.unshift(this.items.pop()); // Enter plays: it comes before the back button for the keyboard
    this.press(g, 580, 1212, 196, 104, { kind: 'leaf', radius: 46, text: 'WORLDS', size: 32, onTap: () => this.go('Map', { from: world }) });
    this.playButton = play;
    if (data.memory) this.time.delayedCall(0, () => this.showMemory(world));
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
    const first = firstOf(world);
    this.at.forEach(({ x, y }, k) => {
      const index = first + k, at = x + 168;
      if (!isReunion(LEVELS[index])) return;
      if (isEnding(LEVELS[index])) { // the egg's own family: crowned shadows until the very end, then the little royal with them
        const home = foundHome();
        if (this.have('royal_parents')) {
          const p = put(at - 6, y - 14, 'royal_parents', 128);
          if (!home) p.setTint(0x1a1030).setAlpha(0.85);
        }
        if (home && (this.have('hero_crown') || this.have('hero_bird'))) happy(put(at + 34, y + 24, heroTex(this.textures), 84));
        return;
      }
      const second = secondHalf(LEVELS[index]);
      if (Save.levelDone(index)) { happy(put(at, y, chickTex(this, world, second), 92)); return; }
      const egg = put(at, y + 6, lostTex(this, world, second), 56).setAlpha(Save.levelOpen(index) ? 1 : 0.75);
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
    if (isLast(LEVELS[index]) && this.textures.exists('node_wreath')) c.add(this.add.image(0, 0, 'node_wreath').setDisplaySize(168, 168));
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
    if (Save.cleanRun(index)) c.add(label(this, -46, -42, '★', 44, '#ffd23f', { stroke: '#4a2a0c', strokeThickness: 7 })); // won without a fall
    if (current) this.tweens.add({ targets: c, scale: 1.08, duration: 620, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    const act = () => {
      if (open) { this.audio.init(); this.audio.pop(); this.play(index); } else this.tweens.add({ targets: c, x: at.x + 9, duration: 55, yoyo: true, repeat: 2 });
    };
    tappable(c, NODE, NODE, act, { enabled: () => !current }); // the pulsing one keeps its own size changes
    if (current) c.on('pointerup', act);
    this.items.push({ box: () => [c.x + c.parentContainer.x, c.y + c.parentContainer.y, NODE + 20, NODE + 20], act, on: () => open });
  }

  // The world's memory (see memoryOf): a painting of the egg's lost past, one piece a feather. Pieces won since the
  // page was last seen clear away with a sparkle. A tap shows it big.
  memory(parent, world) {
    const key = memoryOf(world);
    if (!key) return;
    const there = this.have(key);
    if (!there) fetchStory(this, [key]);
    const { x, y, w, h } = MEM, c = this.add.container(x, y);
    parent.add(c);
    const frame = this.add.graphics();
    frame.fillStyle(0x14200a, 0.4).fillRoundedRect(-w / 2 - 9, -h / 2 - 3, w + 18, h + 18, 14);
    frame.fillStyle(0xf2dca8, 1).fillRoundedRect(-w / 2 - 9, -h / 2 - 9, w + 18, h + 18, 14).lineStyle(5, 0x4a2a0c, 1).strokeRoundedRect(-w / 2 - 9, -h / 2 - 9, w + 18, h + 18, 14);
    c.add(frame);
    c.add(there ? this.add.image(0, 0, key).setDisplaySize(w, h) : this.add.rectangle(0, 0, w, h, 0x3a2a50));
    const pieces = memoryPieces(world), seen = this.registry.get('memSeen') || {};
    const before = there ? seen[world] : pieces; // (counted once the picture is there to show it)
    if (there) this.registry.set('memSeen', { ...seen, [world]: pieces });
    this.veil(c, 0, 0, w, h, pieces, before);
    if (memoryDone(world) && this.have('crown_mark')) {
      const k = this.add.image(0, -h / 2 - 16, 'crown_mark');
      c.add(k.setScale(46 / k.height));
      this.tweens.add({ targets: k, y: k.y - 6, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }
    c.add(label(this, 0, h / 2 + 30, 'MEMORY', 26, '#ffffff', { stroke: '#2f2408', strokeThickness: 6 }));
    const act = () => { this.audio.init(); this.audio.pop(); this.showMemory(world); };
    tappable(c, w + 24, h + 50, act);
    this.items.push({ box: () => [c.x + c.parentContainer.x, c.y + c.parentContainer.y, w + 30, h + 40], act });
  }

  // the pieces still to win over a w x h picture at (x, y): a column a level, a row a feather of it
  veil(c, x, y, w, h, pieces, before = pieces) {
    const cw = w / pieces.length, ch = h / 3;
    pieces.forEach((m, col) => [0, 1, 2].forEach((row) => {
      const bit = 1 << row, has = (m & bit) !== 0, fresh = has && !((before?.[col] ?? m) & bit);
      if (has && !fresh) return;
      const r = this.add.rectangle(x - w / 2 + (col + 0.5) * cw, y - h / 2 + (row + 0.5) * ch, cw - 1, ch - 1, VEIL, 0.94).setStrokeStyle(1, 0x5a4a7a, 0.9);
      c.add(r);
      if (!fresh) return;
      const at = 500 + (col * 3 + row) * 140;
      this.tweens.add({ targets: r, alpha: 0, scale: 1.3, delay: at, duration: 500, ease: 'Sine.easeIn', onComplete: () => r.destroy() });
      this.time.delayedCall(at, () => {
        const s = this.add.image(r.x, r.y, 'dot').setTint(0xffe08a).setBlendMode(Phaser.BlendModes.ADD).setScale(0.6);
        c.add(s);
        this.tweens.add({ targets: s, scale: 2.6, alpha: 0, duration: 520, onComplete: () => s.destroy() });
        this.audio.pop();
      });
    }));
  }

  showMemory(world) {
    if (this.modal) return;
    if (this.redrawn) this.redrawn.memory = true;
    const key = memoryOf(world), pieces = memoryPieces(world), got = pieces.reduce((n, m) => n + (m & 1) + ((m >> 1) & 1) + ((m >> 2) & 1), 0);
    const c = this.modal = this.add.container(0, 0).setDepth(20);
    const dim = this.add.rectangle(GAME_W / 2, 640, 10000, 10000, 0x14240c, 0.68);
    let armed = false;
    dim.setInteractive().on('pointerdown', () => { armed = true; }).on('pointerup', () => { if (armed) this.closeModal(); });
    c.add(dim);
    panel(this, c, 360, 640, 660, 700, 'paper', { sprigs: true, radius: 44 });
    c.add(label(this, 360, 352, 'A MEMORY', 56, INK));
    const w = 580, h = 362;
    c.add(this.add.rectangle(360, 600, w + 14, h + 14, 0x4a2a0c));
    c.add(this.textures.exists(key) ? this.add.image(360, 600, key).setDisplaySize(w, h) : this.add.rectangle(360, 600, w, h, 0x3a2a50));
    this.veil(c, 360, 600, w, h, pieces);
    const done = got === pieces.length * 3;
    c.add(label(this, 360, 834, done ? 'REMEMBERED!\n' + rememberedOf(world) : `${got} OF ${pieces.length * 3} FEATHERS: EACH ONE\nBRINGS BACK A PIECE`, 30, INK, { align: 'center' }));
    button(this, c, 360, 930, 300, 92, { text: 'CLOSE', size: 38, onTap: () => this.closeModal() });
    this.focus.ring.clear();
  }

  closeModal() {
    if (this.redrawn) this.redrawn.memory = false;
    super.closeModal();
  }

  play(index) { this.run(false, index); }

  turn(to) {
    if (to < 0 || to >= PAGES) return;
    this.leave(() => this.scene.restart({ world: to }));
  }

  // a late picture redraws the same page
  redraw() { this.again({ world: this.world }); }
}
