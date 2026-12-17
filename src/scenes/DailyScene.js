// Today's course: the same for everyone, with the run of days you have flown it.
import { Save, dayNumber } from '../utils/SaveStore.js';
import { WORLDS, dailyStartWorld, pickTex } from '../utils/Worlds.js';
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
    left.add(label(this, 212, 238, 'TODAY\'S\nWORLD', 44, INK));
    panel(this, left, 212, 362, 260, 72, 'wood', { radius: 24 });
    left.add(label(this, 212, 362, w.name, 32, CREAM));
    const view = this.have('bg_' + w.id) ? scenery(this, w.id, 290, 232, false) : null;
    if (view) left.add(this.add.image(512, 292, view));

    panel(this, left, 360, 498, 632, 96, 'wood', { sprigs: true });
    left.add(label(this, 360, 498, 'BEST TODAY ' + Save.dailyBest + '   ·   STREAK ' + Save.streak, 34, GOLD));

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
