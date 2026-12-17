import { GAME_W, GAME_H, FONT, REWARD_SECOND_CHANCE, STAGE_NESTS, BIRDS } from '../utils/Constants.js';
import { WORLDS, worldIndexAt } from '../utils/Worlds.js';
import { drawJourney } from '../utils/Journey.js';
import { Save } from '../utils/SaveStore.js';
import { YT } from '../utils/YTSdk.js';
import { makeButton } from '../utils/Button.js';
import KeyFocus from '../utils/KeyFocus.js';
import { view, isWide, pauseSpot, hudInset, onLayout, centreCamera } from '../utils/Layout.js';
import { words, onInputMode } from '../utils/InputMode.js';

const AD_EVERY_N_GAME_OVERS = 3;
const AD_MIN_GAP_MS = 60000;
const AD_FIRST_AFTER_MS = 120000; // no interstitial in a player's first two minutes: let them get hooked first
const REVIVE_MIN_SCORE = 5;       // the rewarded "second chance" is only worth offering once a run has some weight
const SESSION_START = Date.now();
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

    // stage progress: the run always has a near goal on screen
    this.stageP = this.piece(220, 88);
    this.stageTxt = this.add.text(110, 30, '', { fontFamily: FONT, fontSize: '26px', fontStyle: '800', color: '#ffe9a8' }).setOrigin(0.5);
    this.stageBar = this.add.graphics();
    this.stageP.add([this.stageTxt, this.stageBar]);
    this._n = -1;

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

    this.buildSides();
    this.buildPause();
    this.buildOver();
    this._s = -1; this._b = -1; this._c = -1; this._w = 0;
    this._sinceAd = 0; this._lastAd = 0;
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
    this.goalsP.add([this.add.text(150, 30, 'TODAY\'S GOALS', heading).setOrigin(0.5), this.sideGoalsTxt]);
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
    const at = (c, x, y, scale = 1) => c.setPosition(x, y).setScale(scale);
    at(this.scoreP, wide ? -471 : 24, 24, wide ? 1.36 : 1);
    at(this.bestP, wide ? -471 : GAME_W - 234, wide ? 160 : 24, wide ? 1.36 : 1);
    at(this.stageP, wide ? -478 : 250, wide ? 296 : 24, wide ? 1.36 : 1);
    at(this.lifeP, wide ? -438 : 58, wide ? 450 : 148);
    const p = pauseSpot();
    at(this.pauseP, p.x, p.y, p.scale);
    at(this.comboP, GAME_W / 2, wide ? 52 : 154);
    at(this.windP, GAME_W / 2, wide ? 110 : 217);
    at(this.goalsP, 890, 140);
    at(this.birdsP, 890, 376);
    at(this.sideJourney, -328 - (GAME_W / 2) * 0.62, 530, 0.62);
    // game over: the extras move beside the result panel
    this.overBirds.setPosition(wide ? 590 : 0, wide ? -590 : 0);
    this.overNext.setPosition(wide ? -590 : 0, wide ? 300 : 0);
    this.overBacks.forEach((g) => g.setVisible(wide));
    this.showSides();
    this.focus.draw();
  }

  // Hints follow what the player is using.
  rewrite() {
    this.againTxt.setText(words('TAP TO FLY AGAIN', 'CLICK or SPACE to fly again'));
    this.resumeHint.setText(words('or tap anywhere · Esc', 'or click anywhere · Esc'));
    this.labelMode();
  }

  labelMode() {
    const daily = !!this.registry.get('daily');
    this.modeBtn.txt.setText((daily ? 'ENDLESS' : 'DAILY RUN') + words('', '  (D)'));
  }

  // Side panels are hidden while the game-over screen puts its own things there.
  showSides() {
    const on = isWide() && this.registry.get('state') !== 'over';
    [this.goalsP, this.birdsP, this.sideJourney].forEach((c) => c.setVisible(on));
    if (on) this.fillSides();
  }

  fillSides() {
    this.sideGoalsTxt.setText(this.goalLines());
    this.fillBird(this.sideBirdTxt, this.sideBirdBar, this.sideBirdIcon, [92, 81, 188, 22]);
  }

  goalLines() {
    return Save.goals().map((g) => (g.done ? '✓ ' : '○ ') + g.text + (g.done ? '' : '  ' + g.have + '/' + g.need)).join('\n');
  }

  buildKeys() {
    const over = () => this.registry.get('state') === 'over';
    this.focus = new KeyFocus(this, [
      { box: () => [GAME_W / 2, 786, 480, 66], act: () => this.restart() },
      { box: () => [GAME_W / 2, 888, 404, 94], act: () => this.secondChance(), on: () => !!this.reviveOn },
      { box: () => [GAME_W / 2, 985, 364, 86], act: () => this.switchMode() },
    ]);
    // Pause/resume execution is only ever driven by ytgame.system.onPause/onResume
    // (wired in main.js) — no separate window-focus/visibility signal of our own,
    // per the Playables spec's "SDK is the only sanctioned pause signal" rule.
    // Keyboard: ESC closes modals (resume / restart); arrows move between the game-over buttons.
    // Held keys auto-repeat: ignoring repeats keeps a long ESC press (the browser's exit-fullscreen
    // gesture) from flicking pause on and off, and we never preventDefault on ESC.
    const key = (name, fn) => this.input.keyboard.on('keydown-' + name, (e) => { if (!(e && e.repeat)) fn(); });
    key('ESC', () => {
      const st = this.registry.get('state');
      if (st === 'paused') this.resumeGame();
      else if (st === 'playing') this.pauseGame();
      else if (st === 'over') this.restart();
    });
    key('ENTER', () => {
      if (this.registry.get('state') === 'paused') this.resumeGame();
      else if (over()) this.focus.press();
    });
    key('SPACE', () => { if (over()) this.focus.press(); });
    key('D', () => { if (over()) this.switchMode(); });
    ['LEFT', 'UP'].forEach((n) => key(n, () => { if (over()) this.focus.move(-1); }));
    ['RIGHT', 'DOWN'].forEach((n) => key(n, () => { if (over()) this.focus.move(1); }));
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
  }

  buildOver() {
    this.overC = this.add.container(0, 0).setVisible(false).setDepth(50);
    const dim = this.add.rectangle(GAME_W / 2, GAME_H / 2, 10000, 10000, 0x22301a, 0.5);
    const panel = this.add.graphics();
    panel.fillStyle(0x3a4a2c, 0.78); panel.fillRoundedRect(100, 370, 520, 470, 34);
    panel.lineStyle(3, 0xffffff, 0.35); panel.strokeRoundedRect(100, 370, 520, 470, 34);
    this.titleTxt = this.add.text(GAME_W / 2, 445, 'THE EGG GOT AWAY!', { fontFamily: FONT, fontSize: '40px', fontStyle: '800', color: '#ffe9a8' }).setOrigin(0.5);
    this.finalTxt = this.add.text(GAME_W / 2, 570, '0', { fontFamily: FONT, fontSize: '128px', fontStyle: '800', color: '#ffffff' }).setOrigin(0.5);
    this.overBestTxt = this.add.text(GAME_W / 2, 675, 'BEST 0', { fontFamily: FONT, fontSize: '34px', fontStyle: '700', color: '#dfe9c8' }).setOrigin(0.5);
    // Either the NEW BEST banner or, when the run fell short, how close the record is.
    this.newBestTxt = this.add.text(GAME_W / 2, 723, 'NEW BEST!', { fontFamily: FONT, fontSize: '32px', fontStyle: '800', color: '#ffd76a' }).setOrigin(0.5).setVisible(false);
    const again = this.againTxt = this.add.text(GAME_W / 2, 786, '', { fontFamily: FONT, fontSize: '34px', fontStyle: '800', color: '#ffffff' }).setOrigin(0.5);
    this.tweens.add({ targets: again, alpha: 0.45, duration: 600, yoyo: true, repeat: -1 });
    // Rewarded ad: strictly opt-in, one second chance per run (only shown where ads are available).
    // Declining is always one tap anywhere else — nothing is gated behind watching it.
    const rv = this.button(GAME_W / 2, 888, 380, 72, '▶  SECOND CHANCE', { onTap: () => this.secondChance() });
    this.reviveBtn = [rv.gfx, rv.txt, rv.zone];
    // Switch between the endless run and today's daily course.
    this.modeBtn = makeButton(this, GAME_W / 2, 985, 340, 64, 'DAILY RUN', { fill: 0xb9c98a, size: '30px', onTap: () => this.switchMode() });
    this.overC.add([dim, panel, this.titleTxt, this.finalTxt, this.overBestTxt, this.newBestTxt, again, rv.gfx, rv.txt, rv.zone,
      this.modeBtn.gfx, this.modeBtn.txt, this.modeBtn.zone]);
    this.overDim = this.tapOn(dim, () => this.restart());

    // progress toward the next bird: every run moves it, which is the reason to go again
    this.birdTxt = this.add.text(GAME_W / 2, 1070, '', { fontFamily: FONT, fontSize: '28px', fontStyle: '800', color: '#ffffff' }).setOrigin(0.5);
    this.birdBar = this.add.graphics();
    this.birdIcon = this.add.image(132, 1095, 'bird0').setDisplaySize(80, 80);
    this.goalTxt = this.add.text(GAME_W / 2, 1135, '', { fontFamily: FONT, fontSize: '24px', fontStyle: '700', color: '#e6efd0', align: 'center', lineSpacing: 4 }).setOrigin(0.5, 0);
    const back = (x, y, w, h) => this.add.graphics().fillStyle(0x22301a, 0.6).fillRoundedRect(x, y, w, h, 28);
    this.overBacks = [back(80, 1030, 540, 230), back(110, 228, 500, 130)];
    this.overBirds = this.add.container(0, 0, [this.overBacks[0], this.birdTxt, this.birdBar, this.birdIcon, this.goalTxt]);
    // how close the next world was
    this.nextTxt = this.add.text(GAME_W / 2, 262, '', { fontFamily: FONT, fontSize: '30px', fontStyle: '800', color: '#ffffff' }).setOrigin(0.5).setStroke('#2f4a24', 7);
    this.journey = [];
    this.overNext = this.add.container(0, 0, [this.overBacks[1], this.nextTxt]);
    this.overC.add([this.overBirds, this.overNext]);
  }

  // Taps are ignored for a beat after the panel appears (see OVER_INPUT_LOCK_MS).
  overReady() { return this.overC.visible && this.time.now - this._overAt >= OVER_INPUT_LOCK_MS; }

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
    this.scene.get('Game').revive();
  }

  pauseGame() {
    if (this.registry.get('state') !== 'playing') return;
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
    if (this._adBusy || !this.overReady()) return;
    this.registry.set('daily', !this.registry.get('daily'));
    this.restart();
  }

  async restart() {
    if (this._adBusy || !this.overReady()) return;
    // Interstitial at the natural breakpoint (game over → next run): every 3rd game over, ≥60 s apart.
    // Counting game-overs *since the last ad* means a skipped slot (60 s rule) is simply taken next time.
    this._sinceAd++;
    // Not in the first two minutes, and never right after a new best (don't interrupt the celebration).
    const calm = Date.now() - SESSION_START > AD_FIRST_AFTER_MS && !this.registry.get('newBest');
    if (YT.adsAvailable && calm && this._sinceAd >= AD_EVERY_N_GAME_OVERS && Date.now() - this._lastAd > AD_MIN_GAP_MS) {
      this._adBusy = true;
      this._sinceAd = 0;
      try { await YT.interstitial(); }
      catch (err) { YT.logWarning(); }
      this._lastAd = Date.now();
      await this.settleAfterAd();
      this._adBusy = false;
    }
    this.registry.set('state', 'playing');
    this.overC.setVisible(false);
    this.newBestTxt.setVisible(false);
    this.scene.get('Game').scene.restart();
  }

  showJourney(landed, world) {
    const start = world - Math.floor(landed / STAGE_NESTS);
    const next = WORLDS[worldIndexAt(((start % WORLDS.length) + WORLDS.length) % WORLDS.length, Math.floor(landed / STAGE_NESTS) + 1)];
    const left = STAGE_NESTS - (landed % STAGE_NESTS);
    this.nextTxt.setText(next.name + ' WAS ' + left + (left === 1 ? ' NEST' : ' NESTS') + ' AWAY');
    this.journey.forEach((o) => o.destroy());
    this.journey = drawJourney(this, 318);
    this.overNext.add(this.journey);
  }

  drawBar(g, x, y, w, h, k, color) {
    g.clear();
    g.fillStyle(0x1f2a16, 0.6); g.fillRoundedRect(x, y, w, h, h / 2);
    if (k > 0) { g.fillStyle(color, 1); g.fillRoundedRect(x, y, Math.max(h, w * k), h, h / 2); }
  }

  fillBird(txt, bar, icon, [x, y, w, h]) {
    const next = Save.nextBird;
    if (!next) {
      txt.setText('ALL BIRDS HATCHED!');
      bar.clear(); icon.setVisible(false);
      return;
    }
    const owned = Save.birds;
    const prevAt = owned ? BIRDS[owned - 1].at : 0;
    const left = next.at - Save.nests;
    txt.setText('NEXT BIRD IN ' + left + (left === 1 ? ' NEST' : ' NESTS'));
    this.drawBar(bar, x, y, w, h, (Save.nests - prevAt) / (next.at - prevAt), 0xffd76a);
    const size = icon.displayWidth;
    icon.setTexture('bird' + owned).setDisplaySize(size, size).setTint(0x1f2a16).setVisible(true); // a silhouette until it hatches
  }

  update() {
    const r = this.registry;
    const n = r.get('landed') ?? 0;
    const world = r.get('world') ?? 0;
    if (n !== this._n || world !== this._world) {
      this._n = n; this._world = world;
      this.stageTxt.setText(WORLDS[world].name);
      this.drawBar(this.stageBar, 20, 54, 180, 16, (n % STAGE_NESTS) / STAGE_NESTS, 0xc8f0a8);
      this.sideJourney.removeAll(true);
      this.sideJourney.add(drawJourney(this, 0));
      this.showSides();
    }
    const s = r.get('score') ?? 0;
    if (s !== this._s) {
      this._s = s;
      this.scoreTxt.setText(String(s));
      this.tweens.add({ targets: this.scoreTxt, scale: 1.18, duration: 90, yoyo: true });
      this.showSides(); // goals and the next bird move with the score
    }
    const b = r.get('best') ?? 0;
    if (b !== this._b) { this._b = b; this.bestTxt.setText(String(b)); }
    const bl = r.get('bestLabel') ?? 'BEST';
    if (bl !== this._bl) { this._bl = bl; this.bestLbl.setText(bl); }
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
        this.windTxt.setText(w > 0 ? 'WIND ' + '›'.repeat(n) : '‹'.repeat(n) + ' WIND');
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
    if (st === 'over' && !this.overC.visible) {
      const daily = !!r.get('daily');
      this.finalTxt.setText(String(s));
      this.titleTxt.setText(r.get('near') ? 'SO CLOSE!' : 'THE EGG GOT AWAY!');
      this.overBestTxt.setText((daily ? 'TODAY\'S BEST  ' : 'BEST  ') + b);
      // Only a strict personal best earns the banner (tying the old record doesn't); otherwise say how far off it is.
      if (r.get('newBest') && s > 0) {
        this.newBestTxt.setText(daily ? 'NEW BEST TODAY!' : 'NEW BEST!').setColor('#ffd76a').setVisible(true);
      } else if (b > 0) {
        const need = b - s + 1;
        this.newBestTxt.setText(need + (need === 1 ? ' POINT' : ' POINTS') + ' TO BEAT YOUR BEST').setColor('#e6efd0').setVisible(true);
      } else this.newBestTxt.setVisible(false);
      this.labelMode();
      const showRevive = YT.adsAvailable && !this.registry.get('reviveUsed') && s >= REVIVE_MIN_SCORE;
      this.reviveBtn.forEach((el) => { el.setVisible(showRevive); if (el.input) el.input.enabled = showRevive; });
      this.reviveOn = showRevive;
      this.fillBird(this.birdTxt, this.birdBar, this.birdIcon, [190, 1096, 400, 22]);
      this.showJourney(n, world);
      this.goalTxt.setText(this.goalLines());
      this.showSides();
      this.focus.clear();
      this._overAt = this.time.now;
      this.overDim.pressed = false;
      this.overC.setVisible(true);
    }
    if (st === 'playing' && this.overC.visible) this.overC.setVisible(false);
    if (st !== this._st) {
      this._st = st;
      if (st !== 'over') this.focus.clear();
      this.showSides();
    }
  }
}
