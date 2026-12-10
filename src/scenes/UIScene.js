import { GAME_W, GAME_H, FONT, PAUSE_BTN, REWARD_SECOND_CHANCE } from '../utils/Constants.js';
import { YT } from '../utils/YTSdk.js';

const AD_EVERY_N_GAME_OVERS = 3;
const AD_MIN_GAP_MS = 60000;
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

  create() {
    this.glass(24, 24, 210, 88);
    this.glass(GAME_W - 234, 24, 210, 88);
    const label = { fontFamily: FONT, fontSize: '20px', fontStyle: '700', color: '#ffe9a8' };
    const num = { fontFamily: FONT, fontSize: '42px', fontStyle: '800', color: '#ffffff' };
    this.add.text(46, 34, 'SCORE', label);
    this.scoreTxt = this.add.text(46, 54, '0', num).setShadow(0, 2, 'rgba(40,50,25,0.6)', 4);
    this.add.text(GAME_W - 212, 34, 'BEST', label);
    this.bestTxt = this.add.text(GAME_W - 212, 54, '0', num).setShadow(0, 2, 'rgba(40,50,25,0.6)', 4);

    // extra-life indicator (small egg under the score panel)
    this.lifeIcon = this.add.image(58, 148, 'egg').setScale(0.55);
    this.lifeTxt = this.add.text(82, 134, '×1', { fontFamily: FONT, fontSize: '26px', fontStyle: '800', color: '#ffffff' }).setShadow(0, 2, 'rgba(40,50,25,0.6)', 4);

    // pause button — distinct enabled / hover / pressed looks
    this.pauseG = this.add.graphics();
    this.drawPause('rest');
    // pointerup (not pointerdown): the resume overlay this reveals is itself
    // interactive on pointerup, so triggering on down lets the same press-release
    // gesture that opens it also close it — the game would only "stay" paused
    // while the button was held.
    this.add.zone(PAUSE_BTN.x, PAUSE_BTN.y, PAUSE_BTN.size, PAUSE_BTN.size).setInteractive({ useHandCursor: true })
      .on('pointerover', () => this.drawPause('hover'))
      .on('pointerout', () => this.drawPause('rest'))
      .on('pointerdown', () => this.drawPause('down'))
      .on('pointerup', () => { this.drawPause('hover'); this.pauseGame(); });

    // combo pill
    this.comboG = this.glass(GAME_W / 2 - 120, 128, 240, 52, 26, 0x5a4a20, 0.6).setVisible(false);
    this.comboTxt = this.add.text(GAME_W / 2, 154, '', { fontFamily: FONT, fontSize: '30px', fontStyle: '800', color: '#ffe08a' })
      .setOrigin(0.5).setVisible(false);

    // wind pill
    this.windG = this.glass(GAME_W / 2 - 110, 194, 220, 46, 23).setVisible(false);
    this.windTxt = this.add.text(GAME_W / 2, 217, '', { fontFamily: FONT, fontSize: '26px', fontStyle: '800', color: '#ffffff' })
      .setOrigin(0.5).setVisible(false).setShadow(0, 2, 'rgba(40,50,25,0.6)', 4);

    this.buildPause();
    this.buildOver();
    this._s = -1; this._b = -1; this._c = -1; this._w = 0;
    this._sinceAd = 0; this._lastAd = 0;
    // Pause/resume execution is only ever driven by ytgame.system.onPause/onResume
    // (wired in main.js) — no separate window-focus/visibility signal of our own,
    // per the Playables spec's "SDK is the only sanctioned pause signal" rule.
    // Keyboard: ESC closes modals (resume / restart), ENTER restarts after game over.
    // Held keys auto-repeat: ignoring repeats keeps a long ESC press (the browser's exit-fullscreen
    // gesture) from flicking pause on and off, and we never preventDefault on ESC.
    this.input.keyboard.on('keydown-ESC', (e) => {
      if (e && e.repeat) return;
      const st = this.registry.get('state');
      if (st === 'paused') this.resumeGame();
      else if (st === 'playing') this.pauseGame();
      else if (st === 'over') this.restart();
    });
    this.input.keyboard.on('keydown-ENTER', (e) => {
      if (e && e.repeat) return;
      if (this.registry.get('state') === 'over') this.restart();
    });
  }

  drawPause(mode) {
    const { x, y } = PAUSE_BTN;
    const g = this.pauseG; g.clear();
    const down = mode === 'down', hover = mode === 'hover';
    g.fillStyle(down ? 0x28351d : 0x3a4a2c, down ? 0.8 : hover ? 0.75 : 0.55); g.fillCircle(x, y, down ? 31 : 34);
    g.lineStyle(hover || down ? 4 : 2, hover || down ? 0xffe9a8 : 0xffffff, hover || down ? 0.95 : 0.5); g.strokeCircle(x, y, down ? 31 : 34);
    g.fillStyle(0xffffff, 0.9);
    g.fillRoundedRect(x - 12, y - 14, 9, 28, 4);
    g.fillRoundedRect(x + 3, y - 14, 9, 28, 4);
  }

  // Rounded call-to-action button with rest / hover / pressed looks. Returns { gfx, txt, zone }.
  button(cx, cy, w, h, label, { fill = 0xd3a65a, ink = '#3a3028', size = '32px', onTap }) {
    const gfx = this.add.graphics();
    const draw = (mode) => {
      gfx.clear();
      const dy = mode === 'down' ? 3 : 0;
      gfx.fillStyle(mode === 'hover' ? 0xe6bd72 : mode === 'down' ? 0xb98a42 : fill, 0.95);
      gfx.fillRoundedRect(cx - w / 2, cy - h / 2 + dy, w, h, h / 2);
      gfx.lineStyle(mode === 'rest' ? 3 : 5, 0xffffff, mode === 'rest' ? 0.6 : 0.95);
      gfx.strokeRoundedRect(cx - w / 2, cy - h / 2 + dy, w, h, h / 2);
    };
    draw('rest');
    const txt = this.add.text(cx, cy, label, { fontFamily: FONT, fontSize: size, fontStyle: '800', color: ink }).setOrigin(0.5);
    const zone = this.add.zone(cx, cy, w + 20, h + 20).setInteractive({ useHandCursor: true });
    zone.on('pointerover', () => draw('hover')).on('pointerout', () => draw('rest'))
      .on('pointerdown', () => { draw('down'); txt.y = cy + 3; })
      .on('pointerup', () => { draw('hover'); txt.y = cy; onTap(); });
    return { gfx, txt, zone };
  }

  buildPause() {
    this.pausedC = this.add.container(0, 0).setVisible(false).setDepth(50);
    const dim = this.add.rectangle(GAME_W / 2, GAME_H / 2, GAME_W, GAME_H, 0x22301a, 0.55);
    const t1 = this.add.text(GAME_W / 2, GAME_H / 2 - 110, 'PAUSED', { fontFamily: FONT, fontSize: '76px', fontStyle: '800', color: '#ffffff' }).setOrigin(0.5);
    const btn = this.button(GAME_W / 2, GAME_H / 2 + 20, 360, 88, 'RESUME', { size: '40px', onTap: () => this.resumeGame() });
    const t2 = this.add.text(GAME_W / 2, GAME_H / 2 + 120, 'or tap anywhere · Esc', { fontFamily: FONT, fontSize: '26px', fontStyle: '700', color: '#e8f0d8' }).setOrigin(0.5);
    this.pausedC.add([dim, t1, btn.gfx, btn.txt, btn.zone, t2]);
    dim.setInteractive().on('pointerup', () => this.resumeGame());
  }

  buildOver() {
    this.overC = this.add.container(0, 0).setVisible(false).setDepth(50);
    const dim = this.add.rectangle(GAME_W / 2, GAME_H / 2, GAME_W, GAME_H, 0x22301a, 0.5);
    const panel = this.add.graphics();
    panel.fillStyle(0x3a4a2c, 0.78); panel.fillRoundedRect(100, 370, 520, 470, 34);
    panel.lineStyle(3, 0xffffff, 0.35); panel.strokeRoundedRect(100, 370, 520, 470, 34);
    const t1 = this.add.text(GAME_W / 2, 445, 'THE EGG GOT AWAY!', { fontFamily: FONT, fontSize: '40px', fontStyle: '800', color: '#ffe9a8' }).setOrigin(0.5);
    this.finalTxt = this.add.text(GAME_W / 2, 570, '0', { fontFamily: FONT, fontSize: '128px', fontStyle: '800', color: '#ffffff' }).setOrigin(0.5);
    this.overBestTxt = this.add.text(GAME_W / 2, 675, 'BEST 0', { fontFamily: FONT, fontSize: '34px', fontStyle: '700', color: '#dfe9c8' }).setOrigin(0.5);
    this.newBestTxt = this.add.text(GAME_W / 2, 723, 'NEW BEST!', { fontFamily: FONT, fontSize: '32px', fontStyle: '800', color: '#ffd76a' }).setOrigin(0.5).setVisible(false);
    const again = this.add.text(GAME_W / 2, 786, 'TAP TO FLY AGAIN', { fontFamily: FONT, fontSize: '38px', fontStyle: '800', color: '#ffffff' }).setOrigin(0.5);
    this.tweens.add({ targets: again, alpha: 0.45, duration: 600, yoyo: true, repeat: -1 });
    // Rewarded ad: strictly opt-in, one second chance per run (only shown where ads are available).
    // Declining is always one tap anywhere else — nothing is gated behind watching it.
    const rv = this.button(GAME_W / 2, 888, 380, 72, '▶  SECOND CHANCE', { onTap: () => this.secondChance() });
    this.reviveBtn = [rv.gfx, rv.txt, rv.zone];
    this.overC.add([dim, panel, t1, this.finalTxt, this.overBestTxt, this.newBestTxt, again, rv.gfx, rv.txt, rv.zone]);
    dim.setInteractive().on('pointerup', () => this.restart());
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
    this.pausedC.setVisible(true);
  }

  resumeGame() {
    if (this.registry.get('state') !== 'paused') return;
    this.registry.set('state', 'playing');
    this.scene.resume('Game');
    this.registry.get('audio')?.resumeAudio();
    this.pausedC.setVisible(false);
  }

  async restart() {
    if (this._adBusy || !this.overReady()) return;
    // Interstitial at the natural breakpoint (game over → next run): every 3rd game over, ≥60 s apart.
    // Counting game-overs *since the last ad* means a skipped slot (60 s rule) is simply taken next time.
    this._sinceAd++;
    if (YT.adsAvailable && this._sinceAd >= AD_EVERY_N_GAME_OVERS && Date.now() - this._lastAd > AD_MIN_GAP_MS) {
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

  update() {
    const r = this.registry;
    const s = r.get('score') ?? 0;
    if (s !== this._s) {
      this._s = s;
      this.scoreTxt.setText(String(s));
      this.tweens.add({ targets: this.scoreTxt, scale: 1.18, duration: 90, yoyo: true });
    }
    const b = r.get('best') ?? 0;
    if (b !== this._b) { this._b = b; this.bestTxt.setText(String(b)); }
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
      this.finalTxt.setText(String(s));
      this.overBestTxt.setText('BEST  ' + b);
      // Only a strict personal best earns the banner (tying the old record doesn't).
      this.newBestTxt.setVisible(!!r.get('newBest') && s > 0);
      const showRevive = YT.adsAvailable && !this.registry.get('reviveUsed');
      this.reviveBtn.forEach((el) => { el.setVisible(showRevive); if (el.input) el.input.enabled = showRevive; });
      this._overAt = this.time.now;
      this.overC.setVisible(true);
    }
    if (st === 'playing' && this.overC.visible) this.overC.setVisible(false);
  }
}
