import { GAME_W, GAME_H, FONT, SKINS, BIRDS } from '../utils/Constants.js';
import { YT } from '../utils/YTSdk.js';
import { Save } from '../utils/SaveStore.js';
import { makeButton } from '../utils/Button.js';
import { startRun } from '../utils/Run.js';

// Shown to returning players only (a brand-new player goes straight into the first throw).
// It is where the retention hooks live: the daily run, its streak, and the egg colours.
export default class MenuScene extends Phaser.Scene {
  constructor() { super('Menu'); }
  create() {
    YT.gameReady(); // waiting for first user interaction
    this._started = false;
    if (this.textures.exists('bg0')) this.add.image(GAME_W / 2, GAME_H / 2, 'bg0');
    else {
      this.add.image(GAME_W / 2, GAME_H / 2, 'sky');
      this.add.image(150, 180, 'sun').setScale(1.4);
      this.add.tileSprite(GAME_W / 2, GAME_H / 2, GAME_W, GAME_H, 'foliage2');
      this.add.tileSprite(GAME_W / 2, GAME_H / 2, GAME_W, GAME_H, 'foliage1');
    }
    if (this.textures.exists('logo')) this.add.image(GAME_W / 2, 290, 'logo');
    else {
      this.add.text(GAME_W / 2, 300, 'FLEDGE', { fontFamily: FONT, fontSize: '128px', fontStyle: '800', color: '#fffdf2' })
        .setOrigin(0.5).setStroke('#5d7a43', 14).setShadow(0, 8, 'rgba(50,60,30,0.35)', 18);
    }
    this.add.text(GAME_W / 2, 402, 'leave the nest · reach the sky', { fontFamily: FONT, fontSize: '30px', fontStyle: '700', color: '#f2f6df' })
      .setOrigin(0.5).setStroke('#2f4a24', 6);
    // Painted skies are busy low down and bright by the clouds: soft panels keep the small text readable.
    if (this.textures.exists('bg0')) {
      const panel = this.add.graphics().fillStyle(0x1f3318, 0.55);
      panel.fillRoundedRect(150, 706, 420, 72, 22);
      panel.fillRoundedRect(96, 930, 528, 312, 30);
    }

    // The bird collection: hatched birds in colour, the rest as silhouettes still to earn.
    this.add.text(GAME_W / 2, 468, 'BIRDS  ' + Save.birds + ' / ' + BIRDS.length, { fontFamily: FONT, fontSize: '28px', fontStyle: '800', color: '#ffe9a8' })
      .setOrigin(0.5).setStroke('#57703f', 6);
    BIRDS.forEach((b, i) => {
      const bird = this.add.image(GAME_W / 2 + (i - (BIRDS.length - 1) / 2) * 56, 518, 'bird' + i).setDisplaySize(54, 54);
      if (b.at > Save.nests) bird.setTint(0x1f2a16).setAlpha(0.3);
    });

    this.add.image(GAME_W / 2, 650, 'nestBack');
    this.egg = this.add.image(GAME_W / 2, 620, 'egg');
    this.add.image(GAME_W / 2, 650, 'nestFront');
    this.tweens.add({ targets: this.egg, y: 606, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.skinTxt = this.add.text(GAME_W / 2, 742, '', { fontFamily: FONT, fontSize: '26px', fontStyle: '700', color: '#ffffff', align: 'center' })
      .setOrigin(0.5).setShadow(0, 3, 'rgba(50,60,30,0.3)', 6);
    this.eggZone = this.add.zone(GAME_W / 2, 630, 200, 200).setInteractive({ useHandCursor: true });
    this.eggZone.on('pointerup', () => this.cycleSkin());
    this.paintSkin();

    // Daily run: the same course for everyone today — a reason to come back tomorrow.
    const done = Save.doneToday;
    this.dailyBtn = makeButton(this, GAME_W / 2, 880, 440, 96, 'DAILY RUN', {
      fill: done ? 0xb9c98a : 0xe8b24f, size: '44px', onTap: () => this.start(true),
    });
    const bestToday = Save.dailyBest;
    const streak = Save.streak;
    const line = [
      bestToday > 0 ? 'TODAY\'S BEST  ' + bestToday : '',
      streak > 0 ? 'STREAK  ' + streak + (streak === 1 ? ' DAY' : ' DAYS') : '',
    ].filter(Boolean).join('   ·   ') || 'ONE NEW COURSE EVERY DAY';
    const small = { fontFamily: FONT, fontSize: '25px', fontStyle: '700', color: '#ffffff', align: 'center', lineSpacing: 6 };
    this.add.text(GAME_W / 2, 952, line, small).setOrigin(0.5).setShadow(0, 3, 'rgba(50,60,30,0.45)', 6);
    this.add.text(GAME_W / 2, 992, 'TODAY\'S GOALS', { ...small, fontStyle: '800', color: '#ffe9a8' }).setOrigin(0.5).setStroke('#57703f', 5);
    this.add.text(GAME_W / 2, 1014, Save.goals().map((g) => (g.done ? '✓ ' : '○ ') + g.text + (g.done ? '' : '  ' + g.have + '/' + g.need)).join('\n'), small)
      .setOrigin(0.5, 0).setShadow(0, 3, 'rgba(50,60,30,0.45)', 6);

    const tap = this.add.text(GAME_W / 2, 1150, 'TAP TO PLAY', { fontFamily: FONT, fontSize: '50px', fontStyle: '800', color: '#ffffff' })
      .setOrigin(0.5).setStroke('#5d7a43', 8);
    this.tweens.add({ targets: tap, alpha: 0.45, duration: 600, yoyo: true, repeat: -1 });
    this.add.text(GAME_W / 2, 1218, 'HOLD to power up · RELEASE to toss', { fontFamily: FONT, fontSize: '24px', fontStyle: '700', color: '#f2f6df' })
      .setOrigin(0.5).setAlpha(0.85);

    this.input.once('pointerdown', () => this.registry.get('audio').init());
    // Any tap that isn't on the egg or the daily button starts a normal run.
    this.input.on('pointerup', (p, over) => { if (!over || over.length === 0) this.start(false); });
    this.input.keyboard.on('keydown-SPACE', () => this.start(false));
    this.input.keyboard.on('keydown-ENTER', () => this.start(false));
    this.events.once('shutdown', () => { this.input.keyboard.removeAllListeners(); this.input.removeAllListeners(); });
  }

  unlocked() { return SKINS.filter((s) => s.at <= Save.best); }

  paintSkin() {
    const i = Save.skin;
    this.egg.setTint(SKINS[i].tint);
    const next = SKINS.find((s) => s.at > Save.best);
    const owned = this.unlocked().length;
    const parts = [];
    if (owned > 1) parts.push('TAP THE EGG  ·  ' + SKINS[i].name);
    if (next) parts.push('REACH ' + next.at + ' TO UNLOCK ' + next.name);
    this.skinTxt.setText(parts.join('\n'));
  }

  cycleSkin() {
    const owned = this.unlocked();
    if (owned.length < 2) { this.tweens.add({ targets: this.egg, angle: { from: -8, to: 8 }, duration: 90, yoyo: true, repeat: 1, onComplete: () => this.egg.setAngle(0) }); return; }
    const next = owned[(owned.findIndex((s) => s === SKINS[Save.skin]) + 1) % owned.length];
    Save.setSkin(SKINS.indexOf(next));
    this.registry.get('audio')?.init();
    this.registry.get('audio')?.pop();
    this.tweens.add({ targets: this.egg, scale: { from: 1.2, to: 1 }, duration: 160, ease: 'Back.easeOut' });
    this.paintSkin();
  }

  start(daily) {
    if (this._started) return;
    this._started = true;
    this.registry.get('audio').init();
    startRun(this, daily);
  }
}
