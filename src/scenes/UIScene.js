import { GAME_W, GAME_H, CALM, FONT, REWARD_SECOND_CHANCE, STAGE_NESTS, BIRDS } from '../utils/Constants.js';
import { WORLDS, worldIndexAt } from '../utils/Worlds.js';
import { drawJourney } from '../utils/Journey.js';
import { Save } from '../utils/SaveStore.js';
import { YT } from '../utils/YTSdk.js';
import { makeButton } from '../utils/Button.js';
import { eggList, nestList } from '../utils/Eggs.js';
import { MYSTERY_DAYS } from '../utils/Designs.js';
import { button, panel, goalRows, label, medal, CREAM, GOLD, INK } from '../utils/Ui.js';
import KeyFocus from '../utils/KeyFocus.js';
import LevelResults from './LevelResults.js';
import NestTrail from '../objects/NestTrail.js';
import { LEVELS } from '../utils/Levels.js';
import { villainOf } from '../utils/Villains.js';
import { rankOf } from '../utils/Climb.js';
import { view, isWide, pauseSpot, hudInset, onLayout, centreCamera, LOWER } from '../utils/Layout.js';
import { words, onInputMode } from '../utils/InputMode.js';

const AD_EVERY_N_GAME_OVERS = 3;
const AD_MIN_GAP_MS = 60000;
const AD_FIRST_AFTER_MS = 120000; // no interstitial in a player's first two minutes: let them get hooked first
const REVIVE_MIN_SCORE = 5;       // the rewarded "second chance" is only worth offering once a run has some weight
const SESSION_START = Date.now();
// kept here so that going home and back does not reset the ad spacing
let sinceAd = 0, lastAd = 0;
const OVER_INPUT_LOCK_MS = 400;  // a tap that was still "in flight" when the game-over panel appeared must not skip it
const RESUME_GRACE_MS = 3000;    // how long to wait for the SDK's own onResume after an ad closes

export default class UIScene extends Phaser.Scene {
  constructor() { super('UI'); }

  glass(x, y, w, h, r = 22, fill = 0x3a4a2c, fa = 0.55) {
    const g = this.add.graphics();
    g.fillStyle(fill, fa); g.fillRoundedRect(x, y, w, h, r);
    g.lineStyle(2, 0xffffff, 0.5); g.strokeRoundedRect(x, y, w, h, r);
    return g;
  }

  // A HUD piece that can be placed differently on wide screens.
  piece(w, h) {
    const c = this.add.container(0, 0);
    if (w) c.add(this.glass(0, 0, w, h));
    this.hud.add(c);
    return c;
  }

  create() {
    centreCamera(this);
    const label = { fontFamily: FONT, fontSize: '20px', fontStyle: '700', color: '#ffe9a8' };
    const num = { fontFamily: FONT, fontSize: '42px', fontStyle: '800', color: '#ffffff' };
    this.hud = this.add.container(0, 0); // stays near the top of the screen whatever its shape

    this.scoreP = this.piece(210, 88);
    this.scoreTxt = this.add.text(22, 30, '0', num).setShadow(0, 2, 'rgba(40,50,25,0.6)', 4);
    this.scoreP.add([this.add.text(22, 10, 'SCORE', label), this.scoreTxt]);
    this.bestP = this.piece(210, 88);
    this.bestLbl = this.add.text(22, 10, 'BEST', label);
    this.bestTxt = this.add.text(22, 30, '0', num).setShadow(0, 2, 'rgba(40,50,25,0.6)', 4);
    this.bestP.add([this.bestLbl, this.bestTxt]);
    const scoreLbl = this.scoreP.list[1];

    // stage progress: the run always has a near goal on screen
    this.stageP = this.piece(220, 88);
    this.stageTxt = this.add.text(110, 30, '', { fontFamily: FONT, fontSize: '26px', fontStyle: '800', color: '#ffe9a8' }).setOrigin(0.5);
    this.stageBar = this.add.graphics();
    this.stageP.add([this.stageTxt, this.stageBar]);
    this._n = -1;

    // Journey: the same three panels show the level, how far to home, and the feathers still to win
    this.inLevel = this.registry.get('level') !== null && this.registry.get('level') !== undefined;
    this.featherIcons = [40, 110, 180].map((x) => this.add.image(x, 36, 'feather_empty').setDisplaySize(52, 52));
    this.wasMissed = false;
    this.featherNote = this.add.text(180, 70, '', { fontFamily: FONT, fontSize: '22px', fontStyle: '800', color: '#ffffff' }).setOrigin(0.5);
    this.stageP.add([...this.featherIcons, this.featherNote]);
    [...this.featherIcons, this.featherNote].forEach((o) => o.setVisible(this.inLevel));
    this.stageTxt.setVisible(!this.inLevel);
    this.stageBar.setVisible(!this.inLevel);
    if (this.inLevel) { scoreLbl.setText('LEVEL'); this.bestLbl.setText('NESTS'); }

    // the way through this world
    this.trail = this.inLevel ? new NestTrail(this) : null;
    if (this.trail) this.hud.add(this.trail.c);

    // extra-life indicator (small egg under the score panel)
    this.lifeP = this.piece();
    this.lifeIcon = this.add.image(0, 14, 'egg').setScale(0.55);
    this.lifeTxt = this.add.text(24, 0, '×1', { fontFamily: FONT, fontSize: '26px', fontStyle: '800', color: '#ffffff' }).setShadow(0, 2, 'rgba(40,50,25,0.6)', 4);
    this.lifeP.add([this.lifeIcon, this.lifeTxt]);

    // pause button — distinct enabled / hover / pressed looks
    this.pauseP = this.piece();
    this.pauseG = this.add.graphics();
    this.drawPause('rest');
    // pointerup (not pointerdown): the resume overlay this reveals is itself
    // interactive on pointerup, so triggering on down lets the same press-release
    // gesture that opens it also close it — the game would only "stay" paused
    // while the button was held.
    const pauseZone = this.add.zone(0, 0, 100, 100).setInteractive({ useHandCursor: true })
      .on('pointerover', () => this.drawPause('hover'))
      .on('pointerout', () => this.drawPause('rest'))
      .on('pointerdown', () => this.drawPause('down'))
      .on('pointerup', () => { this.drawPause('hover'); this.pauseGame(); });
    this.pauseP.add([this.pauseG, pauseZone]);

    // combo pill
    this.comboP = this.piece();
    this.comboG = this.glass(-120, -26, 240, 52, 26, 0x5a4a20, 0.6).setVisible(false);
    this.comboTxt = this.add.text(0, 0, '', { fontFamily: FONT, fontSize: '30px', fontStyle: '800', color: '#ffe08a' })
      .setOrigin(0.5).setVisible(false);
    this.comboP.add([this.comboG, this.comboTxt]);

    // wind pill
    this.windP = this.piece();
    this.windG = this.glass(-110, -23, 220, 46, 23).setVisible(false);
    this.windTxt = this.add.text(0, 0, '', { fontFamily: FONT, fontSize: '26px', fontStyle: '800', color: '#ffffff' })
      .setOrigin(0.5).setVisible(false).setShadow(0, 2, 'rgba(40,50,25,0.6)', 4);
    this.windP.add([this.windG, this.windTxt]);

    // the gifts of an endless run that are still working
    this.giftP = this.piece();
    this.giftTxt = this.add.text(0, 0, '', { fontFamily: FONT, fontSize: '25px', fontStyle: '800', color: '#fff3a8' }).setOrigin(0, 0.5).setStroke('#57703f', 6);
    this.giftP.add(this.giftTxt);

    this.buildSides();
    this.buildPause();
    this.buildOver();
    this.levelEnd = new LevelResults(this);
    this.startTally();
    // the scene is reused after a visit home, with new texts: forget what the old ones showed
    this._s = -1; this._b = -1; this._c = -1; this._w = 0; this._n = -1;
    this._world = this._bl = this._lv = this._st = this._lvl = this._ev = this._gf = undefined;
    this.buildKeys();
    onLayout(this, () => this.relayout());
    onInputMode(this, () => this.rewrite());
  }

  // Wide screens only: what a phone has no room for during play.
  buildSides() {
    const heading = { fontFamily: FONT, fontSize: '26px', fontStyle: '800', color: '#ffe9a8' };
    const body = { fontFamily: FONT, fontSize: '21px', fontStyle: '700', color: '#ffffff', lineSpacing: 10, wordWrap: { width: 282 } };
    this.goalsP = this.piece(300, 220);
    this.sideGoalsTxt = this.add.text(12, 60, '', body);
    this.sideGoalsLbl = this.add.text(150, 30, '', heading).setOrigin(0.5);
    this.goalsP.add([this.sideGoalsLbl, this.sideGoalsTxt]);
    this.birdsP = this.piece(300, 140);
    this.sideBirdTxt = this.add.text(150, 32, '', { ...body, wordWrap: null }).setOrigin(0.5);
    this.sideBirdBar = this.add.graphics();
    this.sideBirdIcon = this.add.image(46, 92, 'bird0').setDisplaySize(64, 64);
    this.birdsP.add([this.sideBirdTxt, this.sideBirdBar, this.sideBirdIcon]);
    this.sideJourney = this.piece();
  }

  relayout() {
    const wide = isWide();
    this.hud.y = hudInset() - view.oy / 2;
    const low = this.inLevel ? LOWER : 0; // the nest trail lies between the panels and these
    const at = (c, x, y, scale = 1) => c.setPosition(x, y).setScale(scale);
    at(this.scoreP, wide ? -471 : 24, 24, wide ? 1.36 : 1);
    at(this.bestP, wide ? -471 : GAME_W - 234, wide ? 160 : 24, wide ? 1.36 : 1);
    at(this.stageP, wide ? -478 : 250, wide ? 296 : 24, wide ? 1.36 : 1);
    at(this.lifeP, wide ? -438 : 58, wide ? 450 : 148 + low);
    at(this.giftP, wide ? -372 : 24, wide ? 464 : 214, wide ? 1.2 : 1);
    const p = pauseSpot(this.inLevel);
    at(this.pauseP, p.x, p.y, p.scale);
    at(this.comboP, GAME_W / 2, (wide ? 52 : 154) + low);
    at(this.windP, GAME_W / 2, (wide ? 110 : 217) + low);
    if (this.trail) at(this.trail.c, 0, wide ? 58 : 159);
    at(this.goalsP, 890, 140);
    at(this.birdsP, 890, 376);
    at(this.sideJourney, -328 - (GAME_W / 2) * 0.62, 530, 0.62);
    // game over: two columns on a wide screen
    this.overTop.setPosition(wide ? -380 : 0, wide ? 240 : 0);
    this.overLow.setPosition(wide ? 380 : 0, wide ? -340 : 0);
    this.levelEnd.layout(wide);
    this.showSides();
    this.focus.draw();
  }

  // Hints follow what the player is using.
  rewrite() {
    this.againBtn.txt.setText('FLY AGAIN');
    this.againHint.setText(words('or tap anywhere', 'or press SPACE'));
    this.resumeHint.setText(words('or tap anywhere · Esc', 'or click anywhere · Esc'));
    this.labelMode();
  }

  labelMode() {
    const daily = !!this.registry.get('daily');
    this.modeBtn.txt.setText((daily ? 'ENDLESS' : 'DAILY') + words('', ' (D)'));
  }

  // Side panels are hidden while the game-over screen puts its own things there.
  showSides() {
    const on = isWide() && !['over', 'won'].includes(this.registry.get('state'));
    [this.goalsP, this.birdsP, this.sideJourney].forEach((c) => c.setVisible(on));
    if (on) this.fillSides();
  }

  // an endless run (not the daily one, nor a level)
  get endless() { return !this.inLevel && !this.registry.get('daily'); }

  fillSides() {
    this.sideGoalsLbl.setText(this.endless ? Save.rank.name + (Save.rank.stars ? ' ★' + Save.rank.stars : '') : 'TODAY\'S GOALS');
    this.sideGoalsTxt.setText(this.goalLines());
    this.fillBird(this.sideBirdTxt, this.sideBirdBar, this.sideBirdIcon, [92, 81, 188, 22]);
  }

  goalLines() {
    return (this.endless ? Save.missions() : Save.goals()).map((g) => (g.done ? '✓ ' : '○ ') + g.text + (g.done ? '' : '  ' + g.have + '/' + g.need)).join('\n');
  }

  buildKeys() {
    const state = () => this.registry.get('state');
    const ended = () => state() === 'over' || state() === 'won';
    const open = () => !this.card;
    const run = () => open() && !this.inLevel;                    // the endless / daily results
    const inPause = () => state() === 'paused';                   // retry, and levels or home
    this.focus = new KeyFocus(this, [
      { box: () => this.againBtn.box(), act: () => this.restart(), on: run },
      { box: () => this.reviveBtn.box(), act: () => this.secondChance(), on: () => run() && this.reviveBtn.enabled },
      { box: () => this.homeBtn.box(), act: () => this.goHome(), on: run },
      { box: () => this.modeBtn.box(), act: () => this.switchMode(), on: run },
      ...this.levelEnd.items(() => open() && ended()),
      { box: () => [GAME_W / 2, GAME_H / 2 + 20, 374, 102], act: () => this.resumeGame(), on: inPause },
      ...this.pauseChoices.map((b) => ({ box: b.box, act: b.act, on: inPause })),
      { box: () => this.cardBtn.box(), act: () => this.nextCard(), on: () => !!this.card },
    ]);
    // Pause/resume execution is only ever driven by ytgame.system.onPause/onResume
    // (wired in main.js) — no separate window-focus/visibility signal of our own,
    // per the Playables spec's "SDK is the only sanctioned pause signal" rule.
    // Keyboard: ESC closes modals (resume / unlock card / results); arrows move between buttons.
    // Held keys auto-repeat: ignoring repeats keeps a long ESC press (the browser's exit-fullscreen
    // gesture) from flicking pause on and off, and we never preventDefault on ESC.
    const key = (name, fn) => this.input.keyboard.on('keydown-' + name, (e) => { if (!(e && e.repeat)) fn(); });
    key('ESC', () => {
      if (state() === 'paused') this.resumeGame();
      else if (state() === 'playing') this.pauseGame();
      else if (ended()) { if (this.card) this.nextCard(); else if (this.inLevel) this.goLevels(); else this.restart(); }
    });
    key('ENTER', () => {
      if (state() === 'paused') { if (this.focus.at >= 0) this.focus.press(); else this.resumeGame(); }
      else if (ended()) this.focus.press();
    });
    key('SPACE', () => { if (ended()) this.focus.press(); });
    key('D', () => { if (state() === 'over' && !this.card && !this.inLevel) this.switchMode(); });
    const move = (dir) => { if (ended() || inPause()) this.focus.move(dir); };
    ['LEFT', 'UP'].forEach((n) => key(n, () => move(-1)));
    ['RIGHT', 'DOWN'].forEach((n) => key(n, () => move(1)));
  }

  drawPause(mode) {
    const g = this.pauseG; g.clear();
    const down = mode === 'down', hover = mode === 'hover';
    g.fillStyle(down ? 0x28351d : 0x3a4a2c, down ? 0.8 : hover ? 0.75 : 0.55); g.fillCircle(0, 0, down ? 31 : 34);
    g.lineStyle(hover || down ? 4 : 2, hover || down ? 0xffe9a8 : 0xffffff, hover || down ? 0.95 : 0.5); g.strokeCircle(0, 0, down ? 31 : 34);
    g.fillStyle(0xffffff, 0.9);
    g.fillRoundedRect(-12, -14, 9, 28, 4);
    g.fillRoundedRect(3, -14, 9, 28, 4);
  }

  // Rounded call-to-action button with rest / hover / pressed looks. Returns { gfx, txt, zone }.
  button(cx, cy, w, h, label, opts) { return makeButton(this, cx, cy, w, h, label, opts); }

  // A tap that both starts and ends on the backdrop. A finger that was already down when the panel
  // appeared (holding through the fall, or through a pause) must not dismiss it on release.
  tapOn(obj, fn) {
    obj.setInteractive()
      .on('pointerdown', () => { obj.pressed = true; })
      .on('pointerup', () => { if (!obj.pressed) return; obj.pressed = false; fn(); });
    return obj;
  }

  buildPause() {
    this.pausedC = this.add.container(0, 0).setVisible(false).setDepth(50);
    const dim = this.add.rectangle(GAME_W / 2, GAME_H / 2, 10000, 10000, 0x22301a, 0.55); // covers any screen
    const t1 = this.add.text(GAME_W / 2, GAME_H / 2 - 110, 'PAUSED', { fontFamily: FONT, fontSize: '76px', fontStyle: '800', color: '#ffffff' }).setOrigin(0.5);
    const btn = this.button(GAME_W / 2, GAME_H / 2 + 20, 360, 88, 'RESUME', { size: '40px', onTap: () => this.resumeGame() });
    const t2 = this.resumeHint = this.add.text(GAME_W / 2, GAME_H / 2 + 120, '', { fontFamily: FONT, fontSize: '26px', fontStyle: '700', color: '#e8f0d8' }).setOrigin(0.5);
    this.pausedC.add([dim, t1, btn.gfx, btn.txt, btn.zone, t2]);
    this.pauseDim = this.tapOn(dim, () => this.resumeGame());
    // start over, or leave: for the level path in a level, for home in an endless or daily run
    const choice = (x, text, act) => button(this, this.pausedC, x, GAME_H / 2 + 240, 270, 96, { kind: 'leaf', radius: 46, text, onTap: () => { this.registry.get('audio')?.pop(); act(); } });
    this.pauseChoices = [
      choice(GAME_W / 2 - 145, 'RETRY', () => this.retryFromPause()),
      choice(GAME_W / 2 + 145, this.inLevel ? 'LEVELS' : 'HOME', () => this.levelsFromPause()),
    ];
  }

  // The results screen: what this run moved, then one tap to fly again.
  buildOver() {
    this.overC = this.add.container(0, 0).setVisible(false).setDepth(50);
    const dim = this.add.rectangle(GAME_W / 2, GAME_H / 2, 10000, 10000, 0x14240c, 0.66);
    this.overC.add(dim);
    this.overDim = this.tapOn(dim, () => this.restart());
    const top = this.overTop = this.add.container(0, 0);
    const low = this.overLow = this.add.container(0, 0);
    this.overC.add([top, low]);
    const mid = GAME_W / 2;

    panel(this, top, mid, 140, 520, 108, 'paper', { sprigs: true });
    this.titleTxt = label(this, mid, 140, '', 46, INK);

    panel(this, top, mid, 372, 540, 318, 'wood', { sprigs: true, radius: 40 });
    const scoreLbl = label(this, mid, 252, 'SCORE', 34, GOLD);
    this.finalTxt = label(this, mid, 344, '0', 138);
    this.overBestTxt = label(this, mid, 446, '', 36);
    // Either the NEW BEST banner or, when the run fell short, how close the record is.
    this.newBestTxt = label(this, mid, 494, '', 28);

    // progress toward the next bird: every run moves it, which is the reason to go again
    panel(this, top, mid, 604, 600, 132, 'wood');
    this.birdTxt = label(this, mid + 40, 576, '', 32);
    this.birdBar = this.add.graphics();
    this.birdIcon = this.add.image(130, 604, 'bird0').setDisplaySize(96, 96);
    top.add([this.titleTxt, scoreLbl, this.finalTxt, this.overBestTxt, this.newBestTxt, this.birdTxt, this.birdBar, this.birdIcon]);

    panel(this, low, mid, 808, 608, 184, 'paper');
    this.goalBox = this.add.container(0, 0);
    low.add(this.goalBox);

    this.againBtn = button(this, low, mid, 968, 520, 128, { text: 'FLY AGAIN', size: 56, sprigs: true, onTap: () => this.restart() });
    this.againHint = label(this, mid, 1052, '', 28);
    low.add(this.againHint);
    // Rewarded ad: strictly opt-in, one second chance per run (only shown where ads are available).
    // Declining is always one tap anywhere else — nothing is gated behind watching it.
    this.reviveBtn = button(this, low, mid, 1106, 460, 96, { kind: 'leaf', radius: 46, text: '▶  SECOND CHANCE', size: 36, onTap: () => this.secondChance() });
    this.homeBtn = button(this, low, 215, 1212, 270, 96, { text: 'HOME', onTap: () => this.goHome() });
    // Switch between the endless run and today's daily course.
    this.modeBtn = button(this, low, 505, 1212, 270, 96, { text: 'DAILY', onTap: () => this.switchMode() });
    [this.againBtn, this.reviveBtn, this.homeBtn, this.modeBtn].forEach((b) => b.c.on('pointerup', () => this.registry.get('audio')?.pop()));

    // how close the next world was
    this.nextTxt = label(this, mid, 694, '', 28, CREAM, { stroke: '#2f4a24', strokeThickness: 7 });
    top.add(this.nextTxt);
    this.card = null;
    this.cards = [];
  }

  // Fill the results for the run that just ended.
  fillOver(s, b) {
    const daily = !!this.registry.get('daily');
    this.titleTxt.setText(this.registry.get('near') ? 'SO CLOSE!' : 'THE EGG GOT AWAY!').setScale(1);
    if (this.titleTxt.width > 450) this.titleTxt.setScale(450 / this.titleTxt.width);
    this.overBestTxt.setText((daily ? 'TODAY\'S BEST  ' : 'BEST  ') + b + (daily ? '   ·   MYSTERY EGG  ' + (Save.mysteryN > this.mysteryAtStart ? 'OPEN!' : Save.mysteryDays + '/' + MYSTERY_DAYS)
      : Save.comboBest >= 3 ? '   ·   ' + Save.comboBest + ' PERFECTS IN A ROW' : '')).setScale(1);
    this.overBestTxt.setScale(Math.min(1, 480 / this.overBestTxt.width));
    // Only a strict personal best earns the banner (tying the old record doesn't); otherwise say how far off it is.
    const record = this.registry.get('newBest') && s > 0;
    if (record) this.newBestTxt.setText(daily ? 'NEW BEST TODAY!' : 'NEW BEST!').setColor(GOLD).setFontSize(40);
    else if (b > 0) {
      const need = b - s + 1;
      this.newBestTxt.setText(need + (need === 1 ? ' POINT' : ' POINTS') + ' TO BEAT YOUR BEST').setColor(CREAM).setFontSize(28);
    } else this.newBestTxt.setText('');
    // the score counts up
    const count = { v: 0 };
    this.countTween?.stop();
    this.finalTxt.setText('0');
    this.countTween = this.tweens.add({
      targets: count, v: s, duration: Math.min(700, 90 + s * 20), ease: 'Cubic.easeOut',
      onUpdate: () => this.finalTxt.setText(String(Math.round(count.v))), onComplete: () => this.finalTxt.setText(String(s)),
    });

    this.labelMode();
    const offer = YT.adsAvailable && !this.registry.get('reviveUsed') && s >= REVIVE_MIN_SCORE;
    this.reviveBtn.setEnabled(offer);
    this.homeBtn.c.y = this.modeBtn.c.y = offer ? 1212 : 1140; // close the gap when there is nothing to offer
    this.showBirdRow();

    this.goalBox.removeAll(true);
    goalRows(this, this.goalBox, GAME_W / 2, 754, 540, daily ? Save.goals() : Save.missions(), { rowH: 54, size: 29, color: INK })
      .filter((row) => row.goal.done && !this.goalsSeen.has(this.goalId(row.goal)))
      .forEach((row, i) => {
        this.goalsSeen.add(this.goalId(row.goal));
        this.tweens.add({ targets: row.mark, scale: { from: row.mark.scale * 2.2, to: row.mark.scale }, duration: 320, delay: 350 + i * 180, ease: 'Back.easeOut' });
      });
  }

  // today's goals and the missions of a rank share some names
  goalId(g) { return g.kind ? g.id : `m${Save.rank.n}_${g.id}`; }

  // the bar fills from where it stood when the run began
  showBirdRow() {
    const next = Save.nextBird;
    this.barTween?.stop();
    this.fillBird(this.birdTxt, this.birdBar, this.birdIcon, [200, 614, 420, 28]);
    if (!next) return;
    const prevAt = Save.lastBirdAt;
    const k = { v: Math.max(0, (this.nestsAtStart - prevAt) / (next.at - prevAt)) };
    const to = (Save.nests - prevAt) / (next.at - prevAt);
    const draw = () => this.drawBar(this.birdBar, 200, 614, 420, 28, k.v, 0xffd23f);
    draw();
    this.barTween = this.tweens.add({ targets: k, v: to, duration: 800, delay: 250, ease: 'Sine.easeInOut', onUpdate: draw });
  }

  // ---- unlock cards: a new bird or egg gets its own moment before the results ----

  // what has been earned since the run began
  earned() {
    const out = [];
    for (let n = this.rankAtStart + 1; n <= Save.rank.n; n++) { // each new Endless rank, and what it gives from now on
      const r = rankOf(n);
      out.push({ title: r.stars ? 'NEW STAR!' : 'NEW RANK!', name: r.name + (r.stars ? '  ★' + r.stars : ''), text: r.reward, tex: medal(this, n), tint: 0xffffff, size: 360 });
    }
    Save.ownedBirds().filter((i) => !(this.birdsAtStart || Save.ownedBirds()).includes(i))
      .forEach((i) => out.push({ title: BIRDS[i].friend === undefined ? 'NEW BIRD!' : 'NEW FRIEND!', name: BIRDS[i].name, tex: 'bird' + i, tint: 0xffffff, size: 320 }));
    eggList().forEach((e) => {
      if (e.open && !this.eggsAtStart.has(e.name)) {
        out.push({ title: 'NEW EGG!', name: e.name, tex: [e.tex + '_big', e.tex, 'egg_big'].find((k) => this.textures.exists(k)) || 'egg', tint: e.tint, size: 300 });
      }
    });
    nestList().forEach((e) => {
      if (e.open && !this.nestsOwned.has(e.name)) {
        const tex = 'nestBack' + e.suffix; // the back layer is the whole nest
        out.push({ title: 'NEW NEST!', name: e.name, tex: this.textures.exists(tex) ? tex : 'nestBack', tint: 0xffffff, size: 400 });
      }
    });
    return out;
  }

  nextCard() {
    if (this.card && this.time.now - this._cardAt < OVER_INPUT_LOCK_MS) return;
    this.card?.destroy();
    this.card = null;
    const c = this.cards.shift();
    this.focus.clear();
    if (!c) { this._overAt = this.time.now; if (this.inLevel) this.levelEnd.showBird(); else this.showBirdRow(); return; }
    this._cardAt = this.time.now;
    const card = this.card = this.add.container(0, 0).setDepth(55);
    const dim = this.add.rectangle(GAME_W / 2, GAME_H / 2, 10000, 10000, 0x14240c, 0.9);
    dim.setInteractive().on('pointerdown', () => { dim.pressed = true; }).on('pointerup', () => { if (dim.pressed) this.nextCard(); });
    let rays;
    if (this.textures.exists('kit_burst')) rays = this.add.image(GAME_W / 2, 600, 'kit_burst').setScale(1.25);
    else {
      rays = this.add.graphics().setPosition(GAME_W / 2, 600);
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        rays.fillStyle(0xffe08a, i % 2 ? 0.1 : 0.2);
        rays.slice(0, 0, 430, a, a + Math.PI / 12, false).fillPath();
      }
    }
    this.tweens.add({ targets: rays, angle: 360, duration: 24000, repeat: -1 });
    const pic = this.add.image(GAME_W / 2, 600, c.tex).setTint(c.tint);
    const k = c.size / Math.max(pic.width, pic.height);
    pic.setScale(k * 0.3);
    this.tweens.add({ targets: pic, scale: k, duration: 420, ease: 'Back.easeOut' });
    card.add([dim, rays, pic]);
    panel(this, card, GAME_W / 2, 280, 520, 120, 'paper', { sprigs: true });
    card.add(label(this, GAME_W / 2, 280, c.title, 60, INK));
    card.add(label(this, GAME_W / 2, 860, c.name, 56, GOLD, { stroke: '#2f4a24', strokeThickness: 8 }));
    if (c.text) card.add(label(this, GAME_W / 2, 924, c.text, 34, CREAM, { wordWrap: { width: 620 }, stroke: '#2f4a24', strokeThickness: 6 }));
    this.cardBtn = button(this, card, GAME_W / 2, 1040, 420, 116, { text: this.cards.length ? 'NEXT' : 'NICE!', size: 50, onTap: () => this.nextCard() });
    this.registry.get('audio')?.golden();
  }

  // Taps are ignored for a beat after the panel appears (see OVER_INPUT_LOCK_MS).
  overReady() { return (this.overC.visible || this.levelEnd.visible) && this.time.now - this._overAt >= OVER_INPUT_LOCK_MS; }

  // After an ad request settles, the SDK's own onResume is what un-freezes the game. If it never arrives
  // (observed with some ad types) wait a short grace period and then run that same resume path, so the
  // game can never be left frozen on the game-over panel. The ad itself is already over at this point.
  async settleAfterAd() {
    if (!(await YT.waitForResume(RESUME_GRACE_MS))) YT.forceResume();
  }

  async secondChance() {
    if (this._adBusy || this.registry.get('reviveUsed') || !this.overReady()) return;
    this._adBusy = true;
    let earned = false;
    try { earned = await YT.rewarded(REWARD_SECOND_CHANCE); }
    catch (err) { YT.logWarning(); }
    await this.settleAfterAd();
    this._adBusy = false;
    if (!earned || this.registry.get('state') !== 'over') return;
    this.registry.set('reviveUsed', true);
    this.overC.setVisible(false);
    this.levelEnd.hide();
    this.scene.get('Game').revive();
  }

  pauseGame() {
    if (this.registry.get('state') !== 'playing' || this.restarting) return;
    this.registry.set('state', 'paused');
    this.scene.get('Game')?.cancelCharge();
    this.scene.pause('Game');
    this.registry.get('audio')?.pauseAudio();
    this.pauseDim.pressed = false;
    this.pausedC.setVisible(true);
  }

  resumeGame() {
    if (this.registry.get('state') !== 'paused') return;
    this.registry.set('state', 'playing');
    this.scene.resume('Game');
    this.registry.get('audio')?.resumeAudio();
    this.pausedC.setVisible(false);
  }

  // Flip endless <-> daily and start a fresh run in the other mode.
  switchMode() {
    if (this._adBusy || this.card || !this.overReady()) return;
    this.registry.set('daily', !this.registry.get('daily'));
    this.restart();
  }

  // Interstitial at the natural breakpoint (leaving the results): every 3rd game over, ≥60 s apart.
  // Counting game-overs *since the last ad* means a skipped slot (60 s rule) is simply taken next time.
  // Returns nothing when no ad is due, so that leaving happens at once: a second button pressed in the
  // same instant then finds the results already gone.
  breakpoint() {
    sinceAd++;
    // Not in the first two minutes, and never right after a new best (don't interrupt the celebration).
    const calm = Date.now() - SESSION_START > AD_FIRST_AFTER_MS && !this.registry.get('newBest');
    if (!(YT.adsAvailable && calm && sinceAd >= AD_EVERY_N_GAME_OVERS && Date.now() - lastAd > AD_MIN_GAP_MS)) return null;
    this._adBusy = true;
    sinceAd = 0;
    return (async () => {
      try { await YT.interstitial(); }
      catch (err) { YT.logWarning(); }
      lastAd = Date.now();
      await this.settleAfterAd();
      this._adBusy = false;
    })();
  }

  // Every way off the results goes through here: the ad breakpoint first, then the move.
  async leaveResults(state, go) {
    if (this._adBusy || this.card || !this.overReady()) return;
    const ad = this.breakpoint();
    if (ad) await ad;
    this.registry.set('state', state);
    this.overC.setVisible(false);
    this.levelEnd.hide();
    go();
  }

  // the same run, mode or level again
  restart() { return this.leaveResults('playing', () => this.replay()); }

  goLevel(index) {
    return this.leaveResults('playing', () => { this.registry.set('level', index); this.registry.set('perch', null); this.replay(); });
  }

  goHome() {
    return this.leaveResults('menu', () => { this.scene.stop('Game'); this.scene.start('Menu'); });
  }

  goLevels() {
    const world = LEVELS[this.registry.get('level')]?.world ?? 0;
    return this.leaveResults('menu', () => { this.scene.stop('Game'); this.scene.start('Levels', { world }); });
  }

  replay() {
    this.scene.get('Game').scene.restart();
    this.restarting = true; // until the next frame: a pause in between would freeze the new run for good
    this.startTally();
  }

  retryFromPause() {
    if (this.registry.get('state') !== 'paused') return;
    if (!this.inLevel) this.scene.get('Game')?.quitRun();
    this.registry.set('perch', null); // a retry chosen from the pause menu starts the level afresh
    this.resumeGame();
    this.replay();
  }

  levelsFromPause() {
    if (this.registry.get('state') !== 'paused') return;
    const world = LEVELS[this.registry.get('level')]?.world ?? 0;
    if (!this.inLevel) this.scene.get('Game')?.quitRun();
    this.resumeGame();
    this.registry.set('state', 'menu');
    this.scene.stop('Game');
    if (this.inLevel) this.scene.start('Levels', { world });
    else this.scene.start('Menu');
  }

  // what the player had when the run began, to tell what it added
  startTally() {
    this.nestsAtStart = Save.nests;
    this.birdsAtStart = Save.ownedBirds();
    this.rememberOwned();
    this.goalsSeen = new Set([...Save.goals(), ...Save.missions()].filter((g) => g.done).map((g) => this.goalId(g)));
    this.loadedAtStart = Save.loaded;
  }

  // the eggs and nests already owned, so a later unlock can be told apart
  rememberOwned() {
    this.mysteryAtStart = Save.mysteryN;
    this.rankAtStart = Save.rank.n;
    this.eggsAtStart = new Set(eggList().filter((e) => e.open).map((e) => e.name));
    this.nestsOwned = new Set(nestList().filter((e) => e.open).map((e) => e.name));
  }

  showJourney(landed, world) {
    const start = world - Math.floor(landed / STAGE_NESTS);
    const next = WORLDS[worldIndexAt(((start % WORLDS.length) + WORLDS.length) % WORLDS.length, Math.floor(landed / STAGE_NESTS) + 1)];
    const left = STAGE_NESTS - (landed % STAGE_NESTS);
    this.nextTxt.setText(next.name + ' WAS ' + left + (left === 1 ? ' NEST' : ' NESTS') + ' AWAY');
  }

  drawBar(g, x, y, w, h, k, color) {
    g.clear();
    g.fillStyle(0x1f2a16, 0.6); g.fillRoundedRect(x, y, w, h, h / 2);
    if (k > 0) { g.fillStyle(color, 1); g.fillRoundedRect(x, y, Math.max(h, w * k), h, h / 2); }
  }

  fillBird(txt, bar, icon, [x, y, w, h]) {
    const next = Save.nextBird;
    if (!next) {
      txt.setText('ALL BIRDS HATCHED!').setY(y - 10); // no bar to leave room for
      if (w > 300) txt.setX(GAME_W / 2); // nor a picture
      bar.clear(); icon.setVisible(false);
      return;
    }
    const prevAt = Save.lastBirdAt;
    const left = next.at - Save.nests;
    txt.setText('NEXT BIRD IN ' + left + (left === 1 ? ' NEST' : ' NESTS'));
    this.drawBar(bar, x, y, w, h, (Save.nests - prevAt) / (next.at - prevAt), 0xffd76a);
    const size = icon.displayWidth;
    icon.setTexture('bird' + BIRDS.indexOf(next)).setDisplaySize(size, size).setTint(0x1f2a16).setVisible(true); // a silhouette until it hatches
  }

  // Journey's three panels: level number, nests to home, feathers.
  showLevel(lv) {
    const key = JSON.stringify(lv);
    if (key === this._lvl) return;
    this._lvl = key;
    this.scoreTxt.setText(String(lv.index + 1));
    this.bestLbl.setText(lv.boss ? 'HITS ON ' + villainOf(LEVELS[lv.index].world).name : 'NESTS');
    this.bestTxt.setText(lv.boss ? lv.hits + '/' + lv.boss : lv.landed + '/' + lv.total);
    const has = [lv.boss ? lv.hits >= lv.boss : lv.landed >= lv.total, lv.feather, lv.perfects >= lv.wanted];
    const mid = this.featherIcons[1];
    this.tweens.killTweensOf(mid);
    this.featherIcons.forEach((f, i) => f.setTexture(has[i] ? 'feather_full' : 'feather_empty').setDisplaySize(52, 52).clearTint());
    // a level without a floating feather shows the other two
    mid.setVisible(!lv.gift);
    [0, 2].forEach((i) => this.featherIcons[i].setX(lv.gift ? [66, 0, 154][i] : [40, 0, 180][i]));
    this.featherNote.setX(lv.gift ? 154 : 180);
    if (lv.missed) mid.setTexture('feather_full').setDisplaySize(52, 52).setTint(0xff3b30); // the floating feather got away
    if (lv.missed && !this.wasMissed && !CALM) this.tweens.add({ targets: mid, scale: mid.scale * 1.5, duration: 180, yoyo: true, repeat: 3, ease: 'Sine.easeInOut' });
    this.wasMissed = lv.missed;
    this.featherNote.setText(Math.min(lv.perfects, lv.wanted) + '/' + lv.wanted);
    this.showSides();
  }

  update(time, delta) {
    const r = this.registry;
    this.restarting = false;
    const n = r.get('landed') ?? 0;
    const world = r.get('world') ?? 0;
    const ev = r.get('event') || '';
    if (n !== this._n || world !== this._world || ev !== this._ev) {
      if (ev !== this._ev && ev && !CALM) this.tweens.add({ targets: this.stageTxt, scale: { from: 1.3, to: 1 }, duration: 220, ease: 'Back.easeOut' });
      this._n = n; this._world = world; this._ev = ev;
      this.stageTxt.setText(ev || WORLDS[world].name).setColor(ev ? '#ffd23f' : '#ffe9a8'); // what is going on in an endless run
      this.drawBar(this.stageBar, 20, 54, 180, 16, (n % STAGE_NESTS) / STAGE_NESTS, 0xc8f0a8);
      this.sideJourney.removeAll(true);
      this.sideJourney.add(drawJourney(this, 0));
      this.showSides();
    }
    const gf = r.get('gifts') || '';
    if (gf !== this._gf) { this._gf = gf; this.giftTxt.setText(gf); }
    if (this.inLevel && r.get('lv')) this.showLevel(r.get('lv'));
    if (this.trail && r.get('lv') && r.get('state') === 'playing') this.trail.update(r.get('lv'), Math.min(0.05, delta / 1000));
    const s = r.get('score') ?? 0;
    if (!this.inLevel && s !== this._s) {
      this._s = s;
      this.scoreTxt.setText(String(s));
      this.tweens.add({ targets: this.scoreTxt, scale: 1.18, duration: 90, yoyo: true });
      this.showSides(); // goals and the next bird move with the score
    }
    const b = r.get('best') ?? 0;
    if (!this.inLevel && b !== this._b) { this._b = b; this.bestTxt.setText(String(b)); }
    const bl = r.get('bestLabel') ?? 'BEST';
    if (!this.inLevel && bl !== this._bl) { this._bl = bl; this.bestLbl.setText(bl); }
    const c = r.get('combo') ?? 1;
    if (c !== this._c) {
      this._c = c;
      const show = c >= 2;
      this.comboG.setVisible(show); this.comboTxt.setVisible(show);
      if (show) {
        this.comboTxt.setText('COMBO  ×' + c);
        this.tweens.add({ targets: this.comboTxt, scale: { from: 1.35, to: 1 }, duration: 180, ease: 'Back.easeOut' });
      }
    }
    const w = r.get('wind') ?? 0;
    if (w !== this._w) {
      this._w = w;
      const show = w !== 0;
      this.windG.setVisible(show); this.windTxt.setVisible(show);
      if (show) {
        const n = Math.min(3, Math.ceil(Math.abs(w) / 130));
        const name = r.get('gust') ? 'GUST' : 'WIND';
        this.windTxt.setText(w > 0 ? name + ' ' + '›'.repeat(n) : '‹'.repeat(n) + ' ' + name);
      }
    }
    const lv = r.get('lives') ?? 0;
    if (lv !== this._lv) {
      this._lv = lv;
      const on = lv > 0;
      this.lifeIcon.setAlpha(on ? 1 : 0.3);
      this.lifeTxt.setText('×' + lv).setAlpha(on ? 1 : 0.5);
      if (!on) this.tweens.add({ targets: this.lifeIcon, scale: { from: 0.8, to: 0.55 }, duration: 250, ease: 'Back.easeOut' });
    }
    const st = r.get('state');
    const ended = st === 'over' || st === 'won';
    const shown = this.overC.visible || this.levelEnd.visible;
    if (ended && !shown) {
      if (this.inLevel) this.levelEnd.show(st === 'won');
      else {
        this.fillOver(s, b);
        this.showJourney(n, world);
        this.overDim.pressed = false;
        this.overC.setVisible(true);
      }
      this.showSides();
      this.focus.clear();
      this._overAt = this.time.now;
      // Against a save that had not arrived when the run began, "new" can't be told apart from "already owned".
      this.cards = this.loadedAtStart ? this.earned() : [];
      this.birdsAtStart = Save.ownedBirds(); // a second chance must not show the same cards again
      this.rememberOwned();
      if (this.cards.length) this.nextCard();
    }
    if (st === 'playing' && shown) {
      this.overC.setVisible(false);
      this.levelEnd.hide();
      this.card?.destroy();
      this.card = null;
    }
    if (st !== this._st) {
      this._st = st;
      if (!ended) this.focus.clear();
      this.hud.setVisible(!ended); // the results have the screen to themselves
      this.showSides();
    }
  }
}
