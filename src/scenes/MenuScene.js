import { GAME_W, FONT, SKINS, BIRDS } from '../utils/Constants.js';
import { dayNumber } from '../utils/SaveStore.js';
import { WORLDS, dailyStartWorld, pickTex } from '../utils/Worlds.js';
import { drawJourney } from '../utils/Journey.js';
import { YT } from '../utils/YTSdk.js';
import { Save } from '../utils/SaveStore.js';
import { makeButton } from '../utils/Button.js';
import { startRun } from '../utils/Run.js';
import Backdrop from '../objects/Backdrop.js';
import KeyFocus from '../utils/KeyFocus.js';
import { view, isWide, onLayout, centreCamera } from '../utils/Layout.js';
import { words, onInputMode } from '../utils/InputMode.js';

// Shown to returning players only (a brand-new player goes straight into the first throw).
// It is where the retention hooks live: the daily run, its streak, and the egg colours.
export default class MenuScene extends Phaser.Scene {
  constructor() { super('Menu'); }
  create() {
    YT.gameReady(); // waiting for first user interaction
    this._started = false;
    centreCamera(this);
    this.backdrop = new Backdrop(this, { pillars: false });
    this.backdrop.setWorld(WORLDS[0]);
    this.drawn = [];
    if (!this.textures.exists('bg_meadow')) {
      this.add.image(150, 180, 'sun').setScrollFactor(0).setScale(1.4).setDepth(0.6);
      this.drawn = ['foliage2', 'foliage1'].map((k) => this.add.tileSprite(0, 0, view.w, view.h, k).setScrollFactor(0).setDepth(0.6));
    }
    // Three groups, so a wide screen can put the name on the left and everything else on the right.
    const brand = this.brand = this.add.container(0, 0).setDepth(1);
    const hub = this.hub = this.add.container(0, 0).setDepth(1);
    const play = this.playC = this.add.container(0, 0).setDepth(1);
    this.shade = this.add.graphics();
    hub.add(this.shade);

    if (this.textures.exists('logo')) brand.add(this.add.image(GAME_W / 2, 290, 'logo'));
    else {
      brand.add(this.add.text(GAME_W / 2, 300, 'FLEDGE', { fontFamily: FONT, fontSize: '128px', fontStyle: '800', color: '#fffdf2' })
        .setOrigin(0.5).setStroke('#5d7a43', 14).setShadow(0, 8, 'rgba(50,60,30,0.35)', 18));
    }
    brand.add(this.add.text(GAME_W / 2, 402, 'leave the nest · reach the sky', { fontFamily: FONT, fontSize: '30px', fontStyle: '700', color: '#f2f6df' })
      .setOrigin(0.5).setStroke('#2f4a24', 6));

    // The bird collection: hatched birds in colour, the rest as silhouettes still to earn.
    hub.add(this.add.text(GAME_W / 2, 468, 'BIRDS  ' + Save.birds + ' / ' + BIRDS.length, { fontFamily: FONT, fontSize: '28px', fontStyle: '800', color: '#ffe9a8' })
      .setOrigin(0.5).setStroke('#57703f', 6));
    BIRDS.forEach((b, i) => {
      const bird = this.add.image(GAME_W / 2 + (i - (BIRDS.length - 1) / 2) * 56, 518, 'bird' + i).setDisplaySize(54, 54);
      if (b.at > Save.nests) bird.setTint(0x1f2a16).setAlpha(0.3);
      hub.add(bird);
    });

    hub.add(this.add.image(GAME_W / 2, 650, 'nestBack'));
    this.egg = this.add.image(GAME_W / 2, 620, 'egg');
    hub.add([this.egg, this.add.image(GAME_W / 2, 650, 'nestFront')]);
    this.tweens.add({ targets: this.egg, y: 606, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.skinTxt = this.add.text(GAME_W / 2, 730, '', { fontFamily: FONT, fontSize: '23px', fontStyle: '700', color: '#ffffff', align: 'center' })
      .setOrigin(0.5).setShadow(0, 3, 'rgba(50,60,30,0.3)', 6);
    this.eggZone = this.add.zone(GAME_W / 2, 630, 200, 200).setInteractive({ useHandCursor: true });
    this.eggZone.on('pointerover', () => this.egg.setScale(1.12)).on('pointerout', () => this.egg.setScale(1));
    this.eggZone.on('pointerup', () => this.cycleSkin());
    hub.add([this.skinTxt, this.eggZone, ...drawJourney(this, 798)]);

    // Daily run: the same course for everyone today — a reason to come back tomorrow.
    const done = Save.doneToday;
    this.dailyBtn = makeButton(this, GAME_W / 2, 880, 440, 96, 'DAILY RUN', {
      fill: done ? 0xb9c98a : 0xe8b24f, size: '44px', onTap: () => this.start(true),
    });
    hub.add([this.dailyBtn.gfx, this.dailyBtn.txt, this.dailyBtn.zone]);
    const bestToday = Save.dailyBest;
    const streak = Save.streak;
    const line = [
      'TODAY: ' + WORLDS[dailyStartWorld(dayNumber())].name,
      bestToday > 0 ? 'TODAY\'S BEST  ' + bestToday : '',
      streak > 0 ? 'STREAK  ' + streak + (streak === 1 ? ' DAY' : ' DAYS') : '',
    ].filter(Boolean).join('   ·   ');
    const small = { fontFamily: FONT, fontSize: '25px', fontStyle: '700', color: '#ffffff', align: 'center', lineSpacing: 6 };
    hub.add(this.add.text(GAME_W / 2, 952, line, small).setOrigin(0.5).setShadow(0, 3, 'rgba(50,60,30,0.45)', 6));
    hub.add(this.add.text(GAME_W / 2, 992, 'TODAY\'S GOALS', { ...small, fontStyle: '800', color: '#ffe9a8' }).setOrigin(0.5).setStroke('#57703f', 5));
    hub.add(this.add.text(GAME_W / 2, 1014, Save.goals().map((g) => (g.done ? '✓ ' : '○ ') + g.text + (g.done ? '' : '  ' + g.have + '/' + g.need)).join('\n'), small)
      .setOrigin(0.5, 0).setShadow(0, 3, 'rgba(50,60,30,0.45)', 6));

    const tap = this.tapTxt = this.add.text(GAME_W / 2, 1150, '', { fontFamily: FONT, fontSize: '50px', fontStyle: '800', color: '#ffffff' })
      .setOrigin(0.5).setStroke('#5d7a43', 8);
    this.tweens.add({ targets: tap, alpha: 0.45, duration: 600, yoyo: true, repeat: -1 });
    this.holdTxt = this.add.text(GAME_W / 2, 1218, '', { fontFamily: FONT, fontSize: '24px', fontStyle: '700', color: '#f2f6df' })
      .setOrigin(0.5).setStroke('#2f4a24', 6);
    play.add([tap, this.holdTxt]);

    this.input.once('pointerdown', () => this.registry.get('audio').init());
    // Any tap that isn't on the egg or the daily button starts a normal run.
    this.input.on('pointerup', (p, over) => { if (!over || over.length === 0) this.start(false); });
    this.buildKeys();
    onLayout(this, () => this.relayout());
    onInputMode(this, () => this.rewrite());
    this.events.once('shutdown', () => { this.input.keyboard.removeAllListeners(); this.input.removeAllListeners(); });
  }

  // Enter or Space plays; arrows move to the egg and the daily run; D and E are shortcuts to them.
  buildKeys() {
    const at = (group, x, y, w, h) => () => [group.x + x, group.y + y, w, h];
    this.focus = new KeyFocus(this, [
      { box: at(this.playC, GAME_W / 2, 1150, 440, 78), act: () => this.start(false) },
      { box: at(this.hub, GAME_W / 2, 626, 210, 150), act: () => this.cycleSkin() },
      { box: at(this.hub, GAME_W / 2, 880, 470, 122), act: () => this.start(true) },
    ]);
    const key = (name, fn) => this.input.keyboard.on('keydown-' + name, (e) => { if (!(e && e.repeat)) fn(); });
    key('SPACE', () => this.focus.press());
    key('ENTER', () => this.focus.press());
    key('D', () => this.start(true));
    key('E', () => this.cycleSkin());
    ['LEFT', 'UP'].forEach((n) => key(n, () => this.focus.move(-1)));
    ['RIGHT', 'DOWN'].forEach((n) => key(n, () => this.focus.move(1)));
  }

  update() {
    this.backdrop.sync(); // a wide sky that was still loading
  }

  relayout() {
    const wide = isWide();
    this.brand.setPosition(wide ? -380 : 0, wide ? 150 : 0);
    this.playC.setPosition(wide ? -380 : 0, wide ? -330 : 0);
    this.hub.setPosition(wide ? 380 : 0, wide ? -170 : 0);
    // Painted skies are busy low down and bright by the clouds: soft panels keep the small text readable.
    const g = this.shade.clear();
    if (wide) g.fillStyle(0x1f3318, 0.32).fillRoundedRect(20, 426, 680, 722, 36);
    if (this.textures.exists('bg_meadow')) {
      g.fillStyle(0x1f3318, 0.55);
      g.fillRoundedRect(90, 696, 540, 68, 22);
      g.fillRoundedRect(96, 930, 528, wide ? 196 : 312, 30);
    }
    this.drawn.forEach((f) => f.setPosition(view.w / 2, view.h / 2).setSize(view.w, view.h));
    this.backdrop.layout();
    this.focus.draw();
  }

  rewrite() {
    this.tapTxt.setText(words('TAP TO PLAY', 'CLICK TO PLAY'));
    this.holdTxt.setText(words('HOLD to power up · RELEASE to toss', 'HOLD click or SPACE · RELEASE to toss'));
    this.dailyBtn.txt.setText(words('DAILY RUN', 'DAILY RUN  (D)'));
    this.paintSkin();
  }

  // Everything the egg can be: following the world, the cream egg in each colour earned, and the
  // shell of every world travelled to.
  eggChoices() {
    return [
      { egg: 0, name: 'AUTO', world: WORLDS[0], tint: 0xffffff },
      ...SKINS.map((k, i) => ({ egg: 1, skin: i, at: k.at, name: k.name, world: WORLDS[0], tint: k.tint })).filter((c) => c.at <= Save.best),
      ...WORLDS.map((w, i) => ({ egg: 1 + i, name: w.name + ' EGG', world: w, tint: 0xffffff, i })).filter((c) => c.i > 0 && Save.hasWorld(c.i)),
    ];
  }
  currentChoice(list) {
    const at = list.findIndex((c) => c.egg === Save.eggPick && (c.egg !== 1 || c.skin === Save.skin));
    return at < 0 ? 0 : at;
  }
  paintSkin() {
    const list = this.eggChoices(), c = list[this.currentChoice(list)];
    this.egg.setTexture(pickTex(this.textures, c.world.egg, 'egg'));
    this.egg.setTint(c.tint);
    const next = SKINS.find((k) => k.at > Save.best);
    const parts = [words('TAP THE EGG', 'CLICK THE EGG') + '  ·  ' + (c.egg === 0 ? 'AUTO (MATCHES WORLD)' : c.name)];
    if (next) parts.push('REACH ' + next.at + ' TO UNLOCK ' + next.name);
    this.skinTxt.setText(parts.join('\n'));
  }
  cycleSkin() {
    const list = this.eggChoices();
    const c = list[(this.currentChoice(list) + 1) % list.length];
    if (c.egg === 1) Save.setSkin(c.skin);
    Save.setEgg(c.egg);
    this.registry.get('audio')?.pop();
    this.paintSkin();
    this.tweens.add({ targets: this.egg, scale: { from: 1.2, to: 1 }, duration: 160, ease: 'Back.easeOut' });
  }

  start(daily) {
    if (this._started) return;
    this._started = true;
    this.registry.get('audio').init();
    startRun(this, daily);
  }
}
