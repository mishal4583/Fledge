import { GAME_W, GAME_H, FONT } from '../utils/Constants.js';
import { YT } from '../utils/YTSdk.js';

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

    // pause button
    const px = GAME_W - 66, py = 168;
    const pg = this.add.graphics();
    pg.fillStyle(0x3a4a2c, 0.55); pg.fillCircle(px, py, 34);
    pg.lineStyle(2, 0xffffff, 0.5); pg.strokeCircle(px, py, 34);
    pg.fillStyle(0xffffff, 0.9);
    pg.fillRoundedRect(px - 12, py - 14, 9, 28, 4);
    pg.fillRoundedRect(px + 3, py - 14, 9, 28, 4);
    // pointerup (not pointerdown): the resume overlay this reveals is itself
    // interactive on pointerup, so triggering on down lets the same press-release
    // gesture that opens it also close it — the game would only "stay" paused
    // while the button was held.
    this.add.zone(px, py, 100, 100).setInteractive().on('pointerup', () => this.pauseGame());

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
    // Pause/resume execution is only ever driven by ytgame.system.onPause/onResume
    // (wired in main.js) — no separate window-focus/visibility signal of our own,
    // per the Playables spec's "SDK is the only sanctioned pause signal" rule.
    // Keyboard: ESC closes modals (resume / restart), ENTER restarts after game over.
    this.input.keyboard.on('keydown-ESC', () => {
      const st = this.registry.get('state');
      if (st === 'paused') this.resumeGame();
      else if (st === 'playing') this.pauseGame();
      else if (st === 'over') this.restart();
    });
    this.input.keyboard.on('keydown-ENTER', () => {
      if (this.registry.get('state') === 'over') this.restart();
    });
  }

  buildPause() {
    this.pausedC = this.add.container(0, 0).setVisible(false).setDepth(50);
    const dim = this.add.rectangle(GAME_W / 2, GAME_H / 2, GAME_W, GAME_H, 0x22301a, 0.55);
    const t1 = this.add.text(GAME_W / 2, GAME_H / 2 - 34, 'PAUSED', { fontFamily: FONT, fontSize: '76px', fontStyle: '800', color: '#ffffff' }).setOrigin(0.5);
    const t2 = this.add.text(GAME_W / 2, GAME_H / 2 + 44, 'tap anywhere to resume', { fontFamily: FONT, fontSize: '30px', fontStyle: '700', color: '#e8f0d8' }).setOrigin(0.5);
    this.pausedC.add([dim, t1, t2]);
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
    // Rewarded ad: one second chance per run (only shown where ads are available).
    const rvG = this.add.graphics();
    rvG.fillStyle(0xd3a65a, 0.9); rvG.fillRoundedRect(GAME_W / 2 - 190, 852, 380, 72, 36);
    rvG.lineStyle(3, 0xffffff, 0.6); rvG.strokeRoundedRect(GAME_W / 2 - 190, 852, 380, 72, 36);
    const rvT = this.add.text(GAME_W / 2, 888, '▶  SECOND CHANCE', { fontFamily: FONT, fontSize: '32px', fontStyle: '800', color: '#3a3028' }).setOrigin(0.5);
    const rvZ = this.add.zone(GAME_W / 2, 888, 400, 92).setInteractive();
    rvZ.on('pointerup', () => this.secondChance());
    this.reviveBtn = [rvG, rvT, rvZ];
    this.overC.add([dim, panel, t1, this.finalTxt, this.overBestTxt, this.newBestTxt, again, rvG, rvT, rvZ]);
    dim.setInteractive().on('pointerup', () => this.restart());
  }

  async secondChance() {
    if (this._adBusy || this.registry.get('reviveUsed')) return;
    this._adBusy = true;
    let earned = false;
    try { earned = await YT.rewarded('fledge-second-chance-v1'); }
    catch (err) { console.warn('Rewarded ad failed or was aborted:', err); }
    finally {
      this._adBusy = false;
      // DEFENSIVE FAILSAFE: the ad overlay's onPause reliably fires, but the SDK
      // does not reliably fire onResume back when the ad dismisses — leaving
      // game.loop asleep and audio suspended forever regardless of whether the
      // reward was earned, skipped, or the ad failed outright. Force both awake
      // unconditionally so the game never gets stuck frozen on the Game Over panel.
      this.game.loop.wake();
      this.registry.get('audio')?.resumeAudio();
    }
    if (!earned) return;
    this.registry.set('reviveUsed', true);
    this.overC.setVisible(false);
    this.scene.get('Game').revive();
  }

  pauseGame() {
    if (this.registry.get('state') !== 'playing') return;
    this.registry.set('state', 'paused');
    this.scene.pause('Game');
    this.registry.get('audio')?.pauseAudio();
    this.pausedC.setVisible(true);
  }

  resumeGame() {
    this.registry.set('state', 'playing');
    this.scene.resume('Game');
    this.registry.get('audio')?.resumeAudio();
    this.pausedC.setVisible(false);
  }

  async restart() {
    if (this._adBusy) return;
    // Interstitial at the natural breakpoint: every 3rd game over, ≥60s apart.
    this._deaths = (this._deaths || 0) + 1;
    if (YT.adsAvailable && this._deaths % 3 === 0 && Date.now() - (this._lastAd || 0) > 60000) {
      this._adBusy = true;
      try { await YT.interstitial(); }
      catch (err) { console.warn('Interstitial ad failed or was aborted:', err); }
      finally {
        this._lastAd = Date.now();
        this._adBusy = false;
        // Same failsafe as secondChance(): guarantee the loop/audio wake even if
        // the SDK never dispatches onResume after this ad dismisses.
        this.game.loop.wake();
        this.registry.get('audio')?.resumeAudio();
      }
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
      const wasBest = this._b > 0 && s > this._b;
      this._s = s;
      this.scoreTxt.setText(String(s));
      this.tweens.add({ targets: this.scoreTxt, scale: 1.18, duration: 90, yoyo: true });
      if (wasBest) this._newBest = true;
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
      this.newBestTxt.setVisible(s >= b && s > 0);
      const showRevive = YT.adsAvailable && !this.registry.get('reviveUsed');
      this.reviveBtn.forEach((el) => { el.setVisible(showRevive); if (el.input) el.input.enabled = showRevive; });
      this.overC.setVisible(true);
      this._newBest = false;
    }
    if (st === 'playing' && this.overC.visible) this.overC.setVisible(false);
  }
}
