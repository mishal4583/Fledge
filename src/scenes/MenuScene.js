import { GAME_W, GAME_H, FONT } from '../utils/Constants.js';
import { YT } from '../utils/YTSdk.js';

export default class MenuScene extends Phaser.Scene {
  constructor() { super('Menu'); }
  create() {
    YT.gameReady(); // waiting for first user interaction
    this.add.image(GAME_W / 2, GAME_H / 2, 'sky');
    this.add.image(150, 180, 'sun').setScale(1.4);
    this.add.tileSprite(GAME_W / 2, GAME_H / 2, GAME_W, GAME_H, 'foliage2');
    this.add.tileSprite(GAME_W / 2, GAME_H / 2, GAME_W, GAME_H, 'foliage1');
    this.add.text(GAME_W / 2, 330, 'FLEDGE', { fontFamily: FONT, fontSize: '128px', fontStyle: '800', color: '#fffdf2' })
      .setOrigin(0.5).setStroke('#5d7a43', 14).setShadow(0, 8, 'rgba(50,60,30,0.35)', 18);
    this.add.text(GAME_W / 2, 432, 'leave the nest · reach the sky', { fontFamily: FONT, fontSize: '30px', fontStyle: '700', color: '#f2f6df' })
      .setOrigin(0.5).setAlpha(0.92);
    this.add.image(GAME_W / 2, 720, 'nestBack');
    const egg = this.add.image(GAME_W / 2, 690, 'egg');
    this.add.image(GAME_W / 2, 720, 'nestFront');
    this.tweens.add({ targets: egg, y: 676, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.add.text(GAME_W / 2, 905, 'HOLD to power up  ·  RELEASE to toss\nland in the next nest!', { fontFamily: FONT, fontSize: '29px', fontStyle: '700', color: '#ffffff', align: 'center', lineSpacing: 10 })
      .setOrigin(0.5).setAlpha(0.92).setShadow(0, 3, 'rgba(50,60,30,0.3)', 6);
    const tap = this.add.text(GAME_W / 2, 1065, 'TAP TO START', { fontFamily: FONT, fontSize: '46px', fontStyle: '800', color: '#ffffff' })
      .setOrigin(0.5).setStroke('#5d7a43', 8);
    this.tweens.add({ targets: tap, alpha: 0.4, duration: 600, yoyo: true, repeat: -1 });
    this.input.once('pointerdown', () => this.registry.get('audio').init());
    this.input.once('pointerup', () => this.start());
    this.input.keyboard.on('keydown-SPACE', () => this.start());
    this.input.keyboard.on('keydown-ENTER', () => this.start());
  }
  start() {
    if (this._started) return;
    this._started = true;
    this.registry.get('audio').init();
    this.scene.start('Game');
    this.scene.launch('UI');
  }
}
