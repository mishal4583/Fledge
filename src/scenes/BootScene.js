import { GAME_W, GAME_H, FONT } from '../utils/Constants.js';
import { YT } from '../utils/YTSdk.js';
import { Save } from '../utils/SaveStore.js';
import AudioManager from '../managers/AudioManager.js';

// Generates every texture procedurally — warm storybook palette, zero downloaded art.
export default class BootScene extends Phaser.Scene {
  constructor() { super('Boot'); }
  create() {
    const audio = new AudioManager();
    audio.setEnabled(YT.isAudioEnabled());
    this.registry.set('audio', audio);
    this.makeSky(); this.makeSun(); this.makeFoliage();
    this.makeNest(); this.makeEggs(); this.makeBits(); this.makeFaces();
    // Loading screen: this is what firstFrameReady() has to announce, so it is drawn first and the
    // SDK is only told once that frame has actually been rendered. Boot's whole display list is torn
    // down automatically when Menu starts, so this needs no manual cleanup.
    this.add.image(GAME_W / 2, GAME_H / 2, 'sky');
    this.add.text(GAME_W / 2, GAME_H / 2, 'Loading…', {
      fontFamily: FONT, fontSize: '36px', fontStyle: '700', color: '#5d7a43',
    }).setOrigin(0.5);
    this.game.events.once(Phaser.Core.Events.POST_RENDER, () => YT.firstFrameReady());

    // A late cloud load (slow SDK) must still reach the HUD.
    Save.onChange((best) => this.registry.set('best', best));
    const f = (document.fonts && document.fonts.load) ? document.fonts.load('800 48px "Baloo 2"').catch(() => {}) : Promise.resolve();
    // Save.init resolves when the save has loaded or after a short soft cap, so the menu is never held
    // up; a load that lands later is merged into Save.best and nothing is written before it completes.
    Promise.all([f, Save.init()]).then(() => this.scene.start('Menu'));
  }
  tex(key, w, h, draw) {
    const t = this.textures.createCanvas(key, w, h);
    draw(t.getContext(), w, h);
    t.refresh();
  }
  rgba(hex, a) {
    const n = parseInt(hex.slice(1), 16);
    return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
  }
  blob(c, x, y, r, hex, a) {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, this.rgba(hex, a));
    g.addColorStop(1, this.rgba(hex, 0));
    c.fillStyle = g;
    c.fillRect(x - r, y - r, r * 2, r * 2);
  }
  makeSky() {
    this.tex('sky', GAME_W, GAME_H, (c, w, h) => {
      const g = c.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#f8e8c4'); g.addColorStop(0.35, '#e6e0ab');
      g.addColorStop(0.7, '#b7c98e'); g.addColorStop(1, '#93b076');
      c.fillStyle = g; c.fillRect(0, 0, w, h);
    });
  }
  makeSun() {
    this.tex('sun', 360, 360, (c) => this.blob(c, 180, 180, 175, '#fff4e6', 0.9));
  }
  makeFoliage() {
    // Blobs drawn at y-h, y, y+h so the tileSprite wraps seamlessly.
    const layer = (key, colors, alpha, rMin, rMax, count, branches) => {
      this.tex(key, GAME_W, GAME_H, (c, w, h) => {
        for (let i = 0; i < count; i++) {
          const x = Math.random() * w, y = Math.random() * h;
          const r = rMin + Math.random() * (rMax - rMin);
          const col = colors[(Math.random() * colors.length) | 0];
          for (const dy of [-h, 0, h]) this.blob(c, x, y + dy, r, col, alpha * (0.7 + Math.random() * 0.5));
        }
        if (branches) {
          c.lineCap = 'round';
          c.shadowColor = 'rgba(90,66,42,0.4)'; c.shadowBlur = 6;
          for (let i = 0; i < 4; i++) {
            const y0 = 260 + Math.random() * 760;
            c.strokeStyle = 'rgba(126,90,58,0.42)';
            c.lineWidth = 10 + Math.random() * 10;
            c.beginPath();
            c.moveTo(-60, y0);
            c.quadraticCurveTo(w * (0.3 + Math.random() * 0.4), y0 + (Math.random() * 280 - 140), w + 60, y0 + (Math.random() * 160 - 80));
            c.stroke();
          }
          c.shadowBlur = 0;
        }
      });
    };
    layer('foliage2', ['#dde3ad', '#d0da9d', '#c2d291'], 0.5, 90, 190, 26, false);
    layer('foliage1', ['#9dbd7a', '#8cae6b', '#7ca05f'], 0.55, 60, 150, 30, true);
  }
  makeNest() {
    this.tex('nestBack', 176, 136, (c) => {
      c.fillStyle = '#7e5a3a';
      c.beginPath(); c.ellipse(88, 46, 76, 26, 0, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#4a3420';
      c.beginPath(); c.ellipse(88, 50, 62, 19, 0, 0, Math.PI * 2); c.fill();
      c.strokeStyle = 'rgba(211,166,90,0.55)'; c.lineWidth = 3;
      for (let i = 0; i < 5; i++) {
        c.beginPath(); c.ellipse(88, 44 - i, 74 - i * 3, 25 - i * 1.5, 0, Math.PI * 1.05, Math.PI * 1.95); c.stroke();
      }
    });
    this.tex('nestFront', 176, 136, (c) => {
      const g = c.createLinearGradient(0, 48, 0, 128);
      g.addColorStop(0, '#a97e4e'); g.addColorStop(1, '#6b4a2c');
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(12, 48);
      c.quadraticCurveTo(88, 72, 164, 48);
      c.quadraticCurveTo(150, 120, 88, 126);
      c.quadraticCurveTo(26, 120, 12, 48);
      c.fill();
      c.lineCap = 'round';
      for (let i = 0; i < 10; i++) {
        const y0 = 58 + i * 6.5, bend = 100 + i * 3;
        c.strokeStyle = i % 2 ? 'rgba(74,52,28,0.45)' : 'rgba(211,166,90,0.5)';
        c.lineWidth = 2.5;
        c.beginPath();
        c.moveTo(20 + i * 4, y0);
        c.quadraticCurveTo(88, Math.min(124, bend + Math.random() * 8), 156 - i * 4, y0);
        c.stroke();
      }
      c.strokeStyle = '#d3a65a'; c.lineWidth = 10;
      c.beginPath(); c.moveTo(12, 48); c.quadraticCurveTo(88, 74, 164, 48); c.stroke();
      c.strokeStyle = 'rgba(255,244,230,0.4)'; c.lineWidth = 3;
      c.beginPath(); c.moveTo(30, 54); c.quadraticCurveTo(88, 72, 146, 54); c.stroke();
    });
  }
  makeEggs() {
    const egg = (key, hi, mid, edge, speckle) => {
      this.tex(key, 64, 80, (c) => {
        const g = c.createRadialGradient(24, 28, 4, 32, 42, 44);
        g.addColorStop(0, hi); g.addColorStop(0.6, mid); g.addColorStop(1, edge);
        c.fillStyle = g;
        c.beginPath(); c.ellipse(32, 42, 24, 32, 0, 0, Math.PI * 2); c.fill();
        c.fillStyle = speckle;
        [[18, 60], [44, 58], [48, 40], [16, 42]].forEach(([x, y]) => {
          c.beginPath(); c.arc(x, y, 1.8, 0, Math.PI * 2); c.fill();
        });
        c.fillStyle = 'rgba(255,255,255,0.55)';
        c.beginPath(); c.ellipse(23, 22, 7, 11, -0.5, 0, Math.PI * 2); c.fill();
      });
    };
    egg('egg', '#fff9ee', '#f2e5c4', '#d9c49a', 'rgba(180,150,110,0.5)');
    egg('eggGold', '#fff3c4', '#f4ca62', '#d9a63c', 'rgba(160,110,40,0.5)');
  }
  makeBits() {
    this.tex('leaf', 40, 26, (c) => {
      c.translate(20, 13); c.rotate(0.5);
      const g = c.createLinearGradient(-16, 0, 16, 0);
      g.addColorStop(0, '#a4c87e'); g.addColorStop(1, '#6f9c54');
      c.fillStyle = g;
      c.beginPath(); c.ellipse(0, 0, 15, 7, 0, 0, Math.PI * 2); c.fill();
      c.strokeStyle = 'rgba(79,138,85,0.7)'; c.lineWidth = 1.5;
      c.beginPath(); c.moveTo(-13, 0); c.lineTo(13, 0); c.stroke();
    });
    this.tex('feather', 24, 32, (c) => {
      c.translate(12, 16); c.rotate(0.3);
      c.fillStyle = 'rgba(255,244,230,0.95)';
      c.beginPath(); c.ellipse(0, 0, 6.5, 13, 0, 0, Math.PI * 2); c.fill();
      c.strokeStyle = 'rgba(205,195,180,0.8)'; c.lineWidth = 1.5;
      c.beginPath(); c.moveTo(0, -11); c.lineTo(0, 12); c.stroke();
    });
    this.tex('dot', 28, 28, (c) => this.blob(c, 14, 14, 13, '#ffffff', 1));
    this.tex('petal', 18, 18, (c) => {
      c.fillStyle = '#f2b8c6';
      c.beginPath(); c.ellipse(9, 9, 7, 4.5, 0.6, 0, Math.PI * 2); c.fill();
      c.fillStyle = 'rgba(255,255,255,0.5)';
      c.beginPath(); c.ellipse(7, 7, 2.5, 1.5, 0.6, 0, Math.PI * 2); c.fill();
    });
    this.tex('bee', 18, 14, (c) => {
      c.fillStyle = '#e8c34e';
      c.beginPath(); c.ellipse(9, 7, 6.5, 4.5, 0, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#4a3a20';
      c.fillRect(6, 3, 2.5, 8); c.fillRect(10.5, 3, 2.5, 8);
      c.fillStyle = 'rgba(255,255,255,0.7)';
      c.beginPath(); c.ellipse(9, 2.5, 3.5, 2, 0, 0, Math.PI * 2); c.fill();
    });
    this.tex('drop', 4, 18, (c) => {
      const g = c.createLinearGradient(0, 0, 0, 18);
      g.addColorStop(0, 'rgba(225,238,255,0)'); g.addColorStop(1, 'rgba(225,238,255,0.75)');
      c.fillStyle = g; c.fillRect(1, 0, 2, 18);
    });
  }
  makeFaces() {
    const ink = '#3a3028';
    const eyesOpen = (c, r = 3.2) => {
      [[14, 11], [30, 11]].forEach(([x, y]) => {
        c.fillStyle = ink;
        c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#ffffff';
        c.beginPath(); c.arc(x - 1, y - 1, 1.1, 0, Math.PI * 2); c.fill();
      });
    };
    const smile = (c) => {
      c.strokeStyle = ink; c.lineWidth = 2; c.lineCap = 'round';
      c.beginPath(); c.moveTo(18, 19); c.quadraticCurveTo(22, 23, 26, 19); c.stroke();
    };
    this.tex('faceIdle', 44, 30, (c) => { eyesOpen(c); smile(c); });
    this.tex('faceBlink', 44, 30, (c) => {
      c.strokeStyle = ink; c.lineWidth = 2.4; c.lineCap = 'round';
      [[14, 11], [30, 11]].forEach(([x, y]) => {
        c.beginPath(); c.moveTo(x - 3.5, y); c.quadraticCurveTo(x, y + 2.5, x + 3.5, y); c.stroke();
      });
      smile(c);
    });
    this.tex('faceWow', 44, 30, (c) => {
      eyesOpen(c, 4);
      c.fillStyle = ink;
      c.beginPath(); c.ellipse(22, 21.5, 3.2, 4, 0, 0, Math.PI * 2); c.fill();
    });
    this.tex('faceHappy', 44, 30, (c) => {
      c.strokeStyle = ink; c.lineWidth = 2.6; c.lineCap = 'round';
      [[14, 11], [30, 11]].forEach(([x, y]) => {
        c.beginPath(); c.moveTo(x - 4, y + 1); c.quadraticCurveTo(x, y - 3.5, x + 4, y + 1); c.stroke();
      });
      c.lineWidth = 2.2;
      c.beginPath(); c.moveTo(16, 18); c.quadraticCurveTo(22, 25, 28, 18); c.stroke();
    });
    this.tex('faceScared', 44, 30, (c) => {
      eyesOpen(c, 2.4);
      c.fillStyle = ink;
      c.beginPath(); c.ellipse(22, 22, 4.5, 3, 0, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#e89a9a';
      c.beginPath(); c.ellipse(22, 22.8, 2.4, 1.4, 0, 0, Math.PI * 2); c.fill();
    });
  }
}
