// Home. Shown to returning players (a brand-new player goes straight into level 1) and reached again from
// the results screen. PLAY for the next level and Endless, the same size; what is waiting today, and the
// collections.
// Where the chicks brought home sit around the nest, filled from the middle outwards.
const SEATS = [[170, 440], [600, 452], [104, 396], [662, 398], [196, 366], [584, 372], [52, 452], [40, 340], [682, 320], [122, 316], [614, 304], [190, 296], [60, 284], [546, 300], [682, 250]];
import { GAME_W, BIRDS } from '../utils/Constants.js';
import { Save, dayNumber } from '../utils/SaveStore.js';
import { WORLDS, dailyStartWorld, bigEgg } from '../utils/Worlds.js';
import { words } from '../utils/InputMode.js';
import { eggList, chosenEgg, nestList } from '../utils/Eggs.js';
import { LEVELS } from '../utils/Levels.js';
import { chicksHome, chickTex, familyOf, foundHome, heroTex, petals } from '../utils/Story.js';
import { label, panel, icon, scenery, goalRows, tappable, medal, CREAM, GOLD } from '../utils/Ui.js';
import ScreenScene from './ScreenScene.js';

export default class MenuScene extends ScreenScene {
  constructor() { super('Menu'); }

  build() {
    this._words = undefined;
    const mid = GAME_W / 2;
    const brand = this.group(-380, 310), hub = this.group(380, -290); // two columns on a wide screen

    brand.add(this.textures.exists('logo')
      ? this.add.image(mid, 126, 'logo').setScale(0.9)
      : label(this, mid, 130, 'FLEDGE', 120, '#fffdf2', { stroke: '#5d7a43', strokeThickness: 14 }));
    brand.add(label(this, mid, 238, 'every journey leads home', 30, '#fffdf2', { stroke: '#2f4a24', strokeThickness: 7 }));

    // everyone it has brought home gathers round
    WORLDS.flatMap((w, i) => chicksHome(i).map((second) => [i, second])).forEach(([world, second], k) => {
      const [x, y] = SEATS[k], c = this.add.image(x, y, chickTex(this, world, second)); // (have: redraw once it has loaded)
      this.have('chick_' + familyOf(world, second));
      brand.add(c.setScale(66 / c.height));
      this.tweens.add({ targets: c, y: y - 12, duration: 380, delay: (k * 170) % 900, yoyo: true, repeat: -1, repeatDelay: 500 + (k % 4) * 260, ease: 'Quad.easeOut' });
    });

    // the egg you chose, with your companion beside it
    const egg = chosenEgg();
    const bird = Save.companion >= 0 ? Save.companion : (Save.ownedBirds().pop() ?? -1); // the latest one, until you choose
    const perch = this.add.container(bird >= 0 ? 296 : mid, 372);
    const shell = bigEgg(this, 0, -24, egg.tex, 152).setTint(egg.tint);
    const mark = this.add.image(0, 14, 'mark' + petals()).setDisplaySize(32, 32);
    const suffix = nestList()[Save.nestPick].suffix;
    const worn = suffix && this.have('nestBack' + suffix) ? suffix : '';
    perch.add([this.add.image(0, 46, 'nestBack' + worn).setScale(1.5), shell, mark, this.add.image(0, 46, 'nestFront' + worn).setScale(1.5)]);
    brand.add(perch);
    this.tweens.add({ targets: [shell, mark], y: '-=12', duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    if (bird >= 0) {
      const own = Save.companion < 0 && foundHome() && (this.have('hero_crown') || this.have('hero_bird')); // the journey is over: it is out of its shell
      const b = this.add.image(486, 392, own ? heroTex(this.textures) : 'bird' + bird).setDisplaySize(150, 150).setFlipX(true);
      brand.add(b);
      this.tweens.add({ targets: b, y: 382, duration: 620, yoyo: true, repeat: -1, repeatDelay: 700, ease: 'Sine.easeOut' });
    }

    // the next level; once every level is done, the path to pick one from
    const next = Save.nextLevel(LEVELS.length), allDone = Save.levelDone(LEVELS.length - 1);
    const play = this.press(brand, 204, 560, 300, 160, {
      text: 'PLAY', size: 68, sprigs: true, onTap: () => (allDone ? this.go('Levels') : this.run(false, next)),
    });
    play.txt.y = -22;
    play.c.add(label(this, 0, 40, allDone ? 'ALL LEVELS' : 'LEVEL ' + (next + 1), 32, '#4a2a0c'));
    const endless = this.press(brand, 516, 560, 300, 160, { kind: 'leaf', radius: 80, sprigs: true, text: 'ENDLESS', size: 52, onTap: () => this.go('Climb') });
    endless.txt.y = -22;
    const line = label(this, 26, 40, Save.best > 0 ? 'BEST ' + Save.best : 'HOW HIGH?', 32, CREAM);
    endless.c.add([line, this.add.image(line.x - line.width / 2 - 34, 38, medal(this, Save.rank.n)).setDisplaySize(62, 62)]);

    // today
    const today = dailyStartWorld(dayNumber());
    const card = this.press(hub, mid, 736, 608, 150, { kind: 'wood', onTap: () => this.go('Daily') });
    const view = this.have('bg_' + WORLDS[today].id) ? scenery(this, WORLDS[today].id, 164, 116) : null;
    if (view) card.c.add(this.add.image(-200, 0, view));
    const facts = [Save.streak > 0 ? 'STREAK ' + Save.streak : '', Save.dailyBest > 0 ? 'BEST ' + Save.dailyBest : '']
      .filter(Boolean).join('  ·  ');
    card.c.add([
      label(this, 84, facts ? -38 : -22, words('DAILY RUN', 'DAILY RUN  (D)'), 40, GOLD),
      label(this, 84, facts ? 6 : 28, 'TODAY: ' + WORLDS[today].name, 30),
    ]);
    if (facts) card.c.add(label(this, 84, 44, facts, 28));

    panel(this, hub, mid, 920, 608, 188, 'wood');
    hub.add(label(this, mid, 854, 'TODAY\'S GOALS', 32, GOLD));
    goalRows(this, hub, mid, 898, 530, Save.goals(), { rowH: 40, size: 28 });

    // the collections
    const open = eggList().filter((e) => e.open).length;
    const nestsOpen = nestList().filter((e) => e.open).length - 1; // not counting the world's own
    const tile = (x, name, picture, fresh, onTap) => {
      const t = this.press(hub, x, 1122, 160, 180, { kind: 'wood', onTap });
      t.c.add([picture, label(this, 0, 56, name, 32, CREAM)]);
      if (fresh) {
        const dot = this.add.container(62, -72, [this.add.circle(0, 0, 24, 0xe8492f).setStrokeStyle(4, 0xffffff), label(this, 0, 0, '!', 30, '#ffffff')]);
        t.c.add(dot);
        this.tweens.add({ targets: dot, scale: 1.2, duration: 480, yoyo: true, repeat: -1 });
      }
    };
    tile(102, 'BIRDS', this.add.image(0, -22, 'bird' + Math.min(1, BIRDS.length - 1)).setDisplaySize(100, 100), Save.birds > Save.seenBirds,
      () => this.go('Birds'));
    tile(274, 'EGGS', bigEgg(this, 0, -22, egg.tex, 88).setTint(egg.tint), open > Save.seenEggs || nestsOpen > Save.seenNests,
      () => this.go('Eggs'));
    tile(446, 'LEVELS', this.add.image(0, -22, icon(this, 'map')).setScale(1.0), false, () => this.go('Levels'));
    tile(618, 'STORY', this.add.image(0, -22, icon(this, 'book')).setScale(1.0), false, () => this.go('Storybook'));

    // tapping the egg goes to the eggs too
    const zone = this.add.container(perch.x, 380);
    brand.add(zone);
    tappable(zone, 230, 180, () => this.go('Eggs'));

    this.input.keyboard.on('keydown-D', (e) => { if (!(e && e.repeat)) this.run(true); });
    this.input.keyboard.on('keydown-E', (e) => { if (!(e && e.repeat)) this.go('Eggs'); });
  }

  back() {} // nothing behind home

  rewrite() {
    if (this._words !== undefined && this._words !== words('a', 'b')) this.stale = true;
    this._words = words('a', 'b');
  }
}
