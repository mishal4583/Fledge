// Today's course: the same for everyone, with the run of days you have flown it.
import { Save, dayNumber, MYSTERY_NESTS } from '../utils/SaveStore.js';
import { WORLDS, dailyStartWorld, pickTex, bigEgg } from '../utils/Worlds.js';
import { EGG_DESIGNS, MYSTERY_DAYS } from '../utils/Designs.js';
import { twistOf } from '../utils/Twists.js';
import { words } from '../utils/InputMode.js';
import { label, panel, icon, scenery, goalRows, GOLD, INK, CREAM } from '../utils/Ui.js';
import ScreenScene from './ScreenScene.js';

const WEEKDAYS = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];

export default class DailyScene extends ScreenScene {
  constructor() { super('Daily'); }

  build() {
    const today = dayNumber(), w = WORLDS[dailyStartWorld(today)];
    const left = this.group(-380, 208), right = this.group(380, -321); // two columns on a wide screen
    this.header('DAILY RUN', String(Save.streak), icon(this, 'flame'));

    panel(this, left, 360, 292, 632, 280, 'paper', { sprigs: true, radius: 40 });
    left.add(label(this, 212, 216, 'TODAY\'S\nWORLD', 40, INK));
    panel(this, left, 212, 302, 260, 60, 'wood', { radius: 24 });
    left.add(label(this, 212, 302, w.name, 32, CREAM));
    const twist = twistOf(today), fitted = (t, max) => t.setScale(Math.min(1, max / t.width));
    left.add([fitted(label(this, 222, 354, twist.name, 28, INK), 280), fitted(label(this, 222, 386, twist.text, 24, INK), 280)]);
    const view = this.have('bg_' + w.id) ? scenery(this, w.id, 290, 232, false) : null;
    if (view) left.add(this.add.image(512, 292, view));

    panel(this, left, 360, 498, 632, 96, 'wood', { sprigs: true });
    left.add(fitted(label(this, 176, 498, 'BEST TODAY ' + Save.dailyBest, 30, GOLD), 216));
    // the mystery egg: a lamp for each day flown of the last seven; five open it
    const opened = Save.mysteryN, next = EGG_DESIGNS.filter((d) => d.extra)[opened];
    left.add(fitted(label(this, 436, 478, (next ? 'MYSTERY EGG' : `GIFT: ${MYSTERY_NESTS} NESTS`) + `:  ${MYSTERY_DAYS} DAYS OF 7`, 26, CREAM), 292));
    const lamps = this.add.graphics();
    for (let i = 0; i < MYSTERY_DAYS; i++) {
      const lit = i < Save.mysteryDays;
      lamps.fillStyle(lit ? 0xffd23f : 0x1c2e0e, lit ? 1 : 0.8).fillCircle(436 + (i - 2) * 38, 518, 13).lineStyle(3, 0xf6e2ae, lit ? 1 : 0.5).strokeCircle(436 + (i - 2) * 38, 518, 13);
    }
    left.add(lamps);
    const shell = bigEgg(this, 612, 496, next ? 'egg_' + next.id : 'egg', 74); // only its outline shows until it opens
    left.add([next ? shell.setTint(0x10180c) : shell, label(this, 612, 500, next ? '?' : '', 40, GOLD)]);

    // the last seven days; the ones in the current streak have a happy egg
    const first = Save.streakLast - Save.streakN + 1;
    for (let i = 0; i < 7; i++) {
      const day = today - 6 + i, x = 360 + (i - 3) * 90, flown = Save.streak > 0 && day >= first && day <= Save.streakLast;
      panel(this, left, x, 650, 84, 138, day === today ? 'honey' : 'paper', { radius: 22 });
      left.add(label(this, x, 606, WEEKDAYS[(day + 4) % 7], 28, INK)); // day 0 of the calendar was a Thursday
      const egg = this.add.image(x, 670, pickTex(this.textures, flown ? 'eggHappy' : 'egg', 'egg')).setScale(0.95);
      if (!flown) egg.setTint(0x8a8468).setAlpha(day === today ? 0.6 : 0.35);
      left.add(egg);
    }

    panel(this, right, 360, 874, 632, 262, 'wood', { sprigs: true });
    right.add(label(this, 360, 778, 'TODAY\'S GOALS', 34, GOLD));
    goalRows(this, right, 360, 830, 548, Save.goals(), { rowH: 62, size: 30, strip: true });

    this.press(right, 360, 1108, 560, 144, {
      text: words(Save.doneToday ? 'FLY AGAIN' : 'FLY TODAY', Save.doneToday ? 'FLY AGAIN  (D)' : 'FLY TODAY  (D)'), size: 54, sprigs: true,
      onTap: () => this.run(true),
    });
    // Enter flies: it comes before the back button for the keyboard
    this.items.unshift(this.items.pop());
    this.input.keyboard.on('keydown-D', (e) => { if (!(e && e.repeat)) this.run(true); });
  }
}
