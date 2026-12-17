import { FONT } from './Constants.js';

// Rounded call-to-action button with rest / hover / pressed looks. Returns { gfx, txt, zone }.
// onTap fires on pointerup, for a press that began on the button.
export function makeButton(scene, cx, cy, w, h, label, { fill = 0xd3a65a, ink = '#3a3028', size = '32px', onTap }) {
  const gfx = scene.add.graphics();
  const draw = (mode) => {
    gfx.clear();
    const dy = mode === 'down' ? 3 : 0;
    gfx.fillStyle(mode === 'hover' ? 0xe6bd72 : mode === 'down' ? 0xb98a42 : fill, 0.95);
    gfx.fillRoundedRect(cx - w / 2, cy - h / 2 + dy, w, h, h / 2);
    gfx.lineStyle(mode === 'rest' ? 3 : 5, 0xffffff, mode === 'rest' ? 0.6 : 0.95);
    gfx.strokeRoundedRect(cx - w / 2, cy - h / 2 + dy, w, h, h / 2);
  };
  draw('rest');
  const txt = scene.add.text(cx, cy, label, { fontFamily: FONT, fontSize: size, fontStyle: '800', color: ink }).setOrigin(0.5);
  const zone = scene.add.zone(cx, cy, w + 20, h + 20).setInteractive({ useHandCursor: true });
  // only a press that began on the button counts: not a finger already down when it appeared
  let pressed = false;
  zone.on('pointerover', () => draw('hover'))
    .on('pointerout', () => { pressed = false; draw('rest'); txt.y = cy; })
    .on('pointerdown', () => { pressed = true; draw('down'); txt.y = cy + 3; })
    .on('pointerup', () => { draw('hover'); txt.y = cy; if (pressed) { pressed = false; onTap(); } });
  return { gfx, txt, zone };
}
