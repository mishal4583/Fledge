// The card at the end of a Journey level, won or lost: the three feathers, what moved toward the next bird,
// and one big button to carry on. It lives inside the UI scene, which owns leaving it.
import { GAME_W, GAME_H, FONT } from '../utils/Constants.js';
import { LEVELS } from '../utils/Levels.js';
import { WORLDS } from '../utils/Worlds.js';
import { villainOf } from '../utils/Villains.js';
import { ahead } from '../utils/Story.js';
import { Save } from '../utils/SaveStore.js';
import { YT } from '../utils/YTSdk.js';
import { button, panel, goalRows, label, CREAM, GOLD, INK, ALERT } from '../utils/Ui.js';

const FEATHER_X = [178, 360, 542];
const REVIVE_MIN_NESTS = 2; // a second chance is only worth offering once a level is under way

export default class LevelResults {
  constructor(ui) {
    this.ui = ui;
    const mid = GAME_W / 2;
    this.c = ui.add.container(0, 0).setVisible(false).setDepth(50);
    const dim = ui.add.rectangle(mid, GAME_H / 2, 10000, 10000, 0x14240c, 0.66);
    this.c.add(dim);
    this.dim = ui.tapOn(dim, () => this.primary());
    const top = this.top = ui.add.container(0, 0);
    const low = this.low = ui.add.container(0, 0);
    this.c.add([top, low]);

    panel(ui, top, mid, 140, 600, 108, 'paper', { sprigs: true });
    this.title = label(ui, mid, 140, '', 48, INK);
    panel(ui, top, mid, 376, 600, 326, 'wood', { sprigs: true, radius: 40 });
    top.add(this.title);

    // won: three feathers, each with what it was for
    this.feathers = FEATHER_X.map((x, i) => {
      const pic = ui.add.image(x, i === 1 ? 318 : 334, 'feather_empty');
      const under = label(ui, x, 452, '', 30, CREAM);
      top.add([pic, under]);
      return { pic, under };
    });
    // lost: how far the egg got
    this.far = label(ui, mid, 330, '', 68, CREAM);
    this.farBar = ui.add.graphics();
    this.farNote = label(ui, mid, 478, '', 30, GOLD);
    top.add([this.far, this.farBar, this.farNote]);
    // won: how many of the three, and how to get the rest, so an empty one reads as something still to win
    this.note = label(ui, mid, 502, '', 27, GOLD);
    top.add(this.note);

    panel(ui, top, mid, 628, 600, 132, 'wood');
    this.birdTxt = label(ui, mid + 40, 600, '', 32);
    this.birdBar = ui.add.graphics();
    this.birdIcon = ui.add.image(130, 628, 'bird0').setDisplaySize(96, 96);
    top.add([this.birdTxt, this.birdBar, this.birdIcon]);

    panel(ui, low, mid, 808, 608, 184, 'paper');
    this.goalBox = ui.add.container(0, 0);
    low.add(this.goalBox);

    this.next = button(ui, low, mid, 968, 520, 128, { text: 'NEXT', size: 56, sprigs: true, onTap: () => this.primary() });
    this.ahead = ui.add.text(0, 34, '', { fontFamily: FONT, fontSize: '27px', fontStyle: '800', color: '#4a2a0c' }).setOrigin(0.5);
    this.next.c.add(this.ahead);
    this.again = button(ui, low, mid, 1106, 460, 96, { kind: 'leaf', radius: 46, text: 'PLAY AGAIN', size: 36, onTap: () => this.ui.restart() });
    this.revive = button(ui, low, mid, 1106, 460, 96, { kind: 'leaf', radius: 46, text: '▶  SECOND CHANCE', size: 36, onTap: () => this.ui.secondChance() });
    this.home = button(ui, low, 215, 1212, 270, 96, { text: 'HOME', onTap: () => this.ui.goHome() });
    this.levels = button(ui, low, 505, 1212, 270, 96, { text: 'LEVELS', onTap: () => this.ui.goLevels() });
    [this.next, this.again, this.revive, this.home, this.levels].forEach((b) => b.c.on('pointerup', () => ui.registry.get('audio')?.pop()));
    this.won = false;
  }

  get visible() { return this.c.visible; }
  get index() { return this.ui.registry.get('level'); }

  // what the keyboard can reach, main action first
  items(open) {
    return [this.next, this.again, this.revive, this.home, this.levels]
      .map((b) => ({ box: b.box, act: b.act, on: () => open() && this.c.visible && b.enabled }));
  }

  // the one big button: on to the next level, or the same one again
  primary() {
    if (!this.won) this.ui.restart();
    else if (this.index + 1 < LEVELS.length) this.ui.goLevel(this.index + 1);
    else this.ui.goLevels();
  }

  show(won) {
    const r = this.ui.registry.get('result');
    const i = this.index;
    this.won = won;
    const thief = villainOf(LEVELS[i].world).name;
    const name = 'LEVEL ' + (i + 1);
    this.title.setText(won ? name + (r.clean ? ' COMPLETE! ★' : ' COMPLETE!') : r.cause === 'villain' ? thief + ' GOT THE EGG!' : r.cause === 'flood' ? (WORLDS[LEVELS[i].world].id === 'volcano' ? 'THE LAVA GOT IT!' : 'THE WATER GOT IT!') : this.ui.registry.get('near') ? 'SO CLOSE!' : 'THE EGG GOT AWAY!').setScale(1);
    if (!won && r.cause === 'bolt') this.title.setText('STRUCK BY LIGHTNING!');
    if (this.title.width > 540) this.title.setScale(540 / this.title.width);

    const mask = won ? Save.feathers(i) : 0; // feathers are kept, so one won on an earlier try counts here too
    this.feathers.forEach(({ pic, under }, k) => {
      pic.setVisible(won); under.setVisible(won);
      if (!won) return;
      const has = (mask & (1 << k)) !== 0;
      pic.setTexture(has ? 'feather_full' : 'feather_empty');
      const size = (k === 1 ? 170 : 144) / Math.max(pic.width, pic.height);
      this.ui.tweens.killTweensOf(pic);
      pic.setScale(size);
      if (has) {
        pic.setScale(0);
        this.ui.tweens.add({ targets: pic, scale: size, delay: 200 + k * 220, duration: 380, ease: 'Back.easeOut' });
      }
      under.setText(['ARRIVED', r.gift ? 'GIFT' : has ? 'FEATHER' : 'MISSED', `PERFECT ${has ? r.wanted : Math.min(r.perfects, r.wanted)}/${r.wanted}`][k]).setColor(has ? GOLD : k === 1 ? ALERT : CREAM).setStroke('#ffffff', k === 1 && !has ? 7 : 0);
    });
    this.note.setVisible(won);
    if (won) {
      const caught = (mask & 2) !== 0, perfect = (mask & 4) !== 0;
      this.note.setText(caught && perfect ? (mask & 8 ? 'ALL 3 FEATHERS, AND NO FALLS! ★' : 'ALL 3 FEATHERS! Now win a ★: no falls')
        : !caught ? (LEVELS[i].steal !== undefined ? `Play again! The ★ nest at ${LEVELS[i].steal + 1} wins it from Pinch` : r.prize ? `Play again! The feather is over the ★ nest at ${r.feather}` : `Play again! The feather floats at nest ${r.feather}`)
          : `Play again for ${r.wanted} perfect landing${r.wanted > 1 ? 's' : ''}`).setScale(1);
      if (this.note.width > 470) this.note.setScale(470 / this.note.width); // clear of the corner leaves
    }
    this.far.setVisible(!won); this.farBar.setVisible(!won); this.farNote.setVisible(!won);
    if (!won) {
      const [have, need] = r.boss ? [r.hits, r.boss] : [r.landed, r.total];
      this.far.setText(r.boss ? `${have} OF ${need} HITS` : `${have} OF ${need} NESTS`);
      this.ui.drawBar(this.farBar, 150, 404, 420, 32, Math.min(1, have / need), 0xc8f0a8);
      const left = need - have;
      this.farNote.setText(r.boss ? (left > 0 ? `${left} MORE PERFECT${left > 1 ? 'S' : ''} TO BEAT ${thief}` : thief + ' WAS BEATEN. SO CLOSE!')
        : left === 1 ? 'ONE NEST TO GO' : left + ' NESTS TO GO');
    }

    const perch = this.ui.registry.get('perch')?.index === i; // a new try starts at the retry perch
    this.next.txt.setText(!won ? (perch ? 'RETRY HALFWAY' : 'TRY AGAIN') : i + 1 < LEVELS.length ? 'NEXT LEVEL' : 'ALL LEVELS');
    const way = won ? ahead(i) : r.caught ? 'FREE ' + r.caught + ' AGAIN' : ''; // how far it still is to the family
    this.ahead.setText(way);
    this.next.txt.y = way ? -16 : 0;
    const offer = !won && YT.adsAvailable && !this.ui.registry.get('reviveUsed') && r.landed >= REVIVE_MIN_NESTS;
    this.revive.setEnabled(offer);
    this.again.setEnabled(won);
    this.home.c.y = this.levels.c.y = offer || won ? 1212 : 1140;
    this.showBird();

    this.goalBox.removeAll(true);
    goalRows(this.ui, this.goalBox, GAME_W / 2, 754, 540, Save.goals(), { rowH: 54, size: 29, color: INK });
    this.dim.pressed = false;
    this.c.setVisible(true);
  }

  showBird() { this.ui.fillBird(this.birdTxt, this.birdBar, this.birdIcon, [200, 638, 420, 28]); }

  hide() { this.c.setVisible(false); }

  // two columns on a wide screen
  layout(wide) {
    this.top.setPosition(wide ? -380 : 0, wide ? 240 : 0);
    this.low.setPosition(wide ? 380 : 0, wide ? -340 : 0);
  }
}
