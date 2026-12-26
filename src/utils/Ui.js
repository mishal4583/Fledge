// The look of the menu screens: carved green wood, cream paper and honey buttons, with leaf sprigs.
// The painted pieces (kit_*) are cut to the size asked for; without them the same things are drawn here.
import { FONT, mulberry32 } from './Constants.js';

export const INK = '#4a2a0c';
export const CREAM = '#fff3d0';
export const GOLD = '#ffe08a';
export const ALERT = '#e8261c'; // something went wrong: always on a white outline

export const label = (scene, x, y, str, size, color = CREAM, extra = {}) => scene.add
  .text(x, y, str, { fontFamily: FONT, fontSize: size + 'px', fontStyle: '800', color, align: 'center', ...extra })
  .setOrigin(0.5);

const KINDS = {
  wood: { top: '#557f2a', bottom: '#365c1a', edge: '#a9c45a', rim: '#294510', grain: 'rgba(15,40,0,0.22)' },
  paper: { top: '#fff6da', bottom: '#f2dca8', edge: '#dcab62', rim: '#8a5a2b', grain: 'rgba(150,100,40,0.10)' },
  honey: { top: '#ffdc55', bottom: '#f2a216', edge: '#ffeca6', rim: '#8a4f12', grain: 'rgba(150,75,0,0.14)' },
  leaf: { top: '#8cbc40', bottom: '#5c8d22', edge: '#c9e082', rim: '#2f5212', grain: 'rgba(25,55,0,0.15)' },
  locked: { top: '#767e6c', bottom: '#565d4e', edge: '#a2a896', rim: '#383d30', grain: 'rgba(0,0,0,0.14)' },
};
const SHADOW = 8;

const round = (c, x, y, w, h, r) => {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
};

function canvas(scene, key, w, h, draw) {
  if (!scene.textures.exists(key)) {
    const t = scene.textures.createCanvas(key, w, h);
    draw(t.getContext());
    t.refresh();
  }
  return key;
}

// A painted pill: the two round ends keep their shape and the middle stretches.
function pill(c, img, w, h) {
  const cap = 72, sw = img.width, sh = img.height, d = Math.min(Math.round((cap * h) / sh), Math.floor(w / 2));
  c.drawImage(img, 0, 0, cap, sh, 0, 0, d, h);
  c.drawImage(img, cap, 0, sw - 2 * cap, sh, d, 0, w - 2 * d, h);
  c.drawImage(img, sw - cap, 0, cap, sh, w - d, 0, d, h);
}

// A painted panel cut in nine: corners keep their shape, edges and middle stretch.
function sliced(c, img, w, h, d) {
  const s = 64, sw = img.width, sh = img.height;
  const from = (size) => [[0, s], [s, size - 2 * s], [size - s, s]];
  const to = (size) => [[0, d], [d, size - 2 * d], [size - d, d]];
  const xs = from(sw), ys = from(sh), xd = to(w), yd = to(h);
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 3; j++) {
      if (xd[i][1] > 0 && yd[j][1] > 0) c.drawImage(img, xs[i][0], ys[j][0], xs[i][1], ys[j][1], xd[i][0], yd[j][0], xd[i][1], yd[j][1]);
    }
  }
}

// A board of one kind, w x h (plus its shadow underneath).
export function board(scene, kind, w, h, radius = 30) {
  const k = KINDS[kind], r = Math.min(radius, h / 2, w / 2);
  const isPill = r >= h / 2 - 1 && scene.textures.exists('kit_btn_' + kind);
  const art = isPill ? 'kit_btn_' + kind : 'kit_' + kind;
  if (scene.textures.exists(art)) {
    return canvas(scene, `ui_${art}_${w}x${h}_${r}`, w, h + SHADOW, (c) => {
      const img = scene.textures.get(art).getSourceImage();
      // the painted corner has a radius of 42 in a 64 px slice
      const d = isPill ? 0 : Math.min(Math.round((64 * r) / 42), Math.floor(Math.min(w, h) / 2));
      c.fillStyle = 'rgba(20,30,5,0.34)'; round(c, 1, SHADOW, w - 2, h, isPill ? h / 2 : (d * 42) / 64); c.fill();
      if (isPill) pill(c, img, w, h); else sliced(c, img, w, h, d);
    });
  }
  return canvas(scene, `ui_${kind}_${w}x${h}_${r}`, w, h + SHADOW, (c) => {
    c.fillStyle = 'rgba(20,30,5,0.34)'; round(c, 0, SHADOW, w, h, r); c.fill();
    c.fillStyle = k.rim; round(c, 0, 0, w, h, r); c.fill();
    c.fillStyle = k.edge; round(c, 4, 4, w - 8, h - 8, r - 3); c.fill();
    const g = c.createLinearGradient(0, 8, 0, h - 8);
    g.addColorStop(0, k.top); g.addColorStop(1, k.bottom);
    c.fillStyle = g; round(c, 9, 9, w - 18, h - 18, r - 7); c.fill();
    c.save(); c.clip();
    const rnd = mulberry32(w * 131 + h);
    c.strokeStyle = k.grain; c.lineCap = 'round';
    for (let y = 16; y < h; y += 15) {
      c.lineWidth = 1 + rnd() * 2.5;
      c.beginPath();
      const x0 = rnd() * w * 0.4, x1 = x0 + w * (0.3 + rnd() * 0.6);
      c.moveTo(x0, y);
      c.bezierCurveTo(x0 + (x1 - x0) * 0.3, y - 5 + rnd() * 10, x0 + (x1 - x0) * 0.7, y - 5 + rnd() * 10, x1, y);
      c.stroke();
    }
    c.fillStyle = 'rgba(255,255,255,0.14)'; // light from above
    round(c, 16, 13, w - 32, Math.min(h * 0.32, 44), Math.min(20, r - 8)); c.fill();
    c.restore();
  });
}

// A little spray of leaves, drawn pointing to the right.
export function sprig(scene) {
  return canvas(scene, 'ui_sprig', 76, 64, (c) => {
    [[30, 20, -0.7, 24], [44, 34, 0.05, 28], [28, 45, 0.8, 22]].forEach(([x, y, rot, len]) => {
      c.save(); c.translate(x, y); c.rotate(rot);
      const g = c.createLinearGradient(-len, -8, len, 8);
      g.addColorStop(0, '#4f8a1e'); g.addColorStop(1, '#a8d44a');
      c.fillStyle = g; c.strokeStyle = '#2f5212'; c.lineWidth = 2;
      c.beginPath(); c.moveTo(-len, 0); c.quadraticCurveTo(0, -len * 0.62, len, 0); c.quadraticCurveTo(0, len * 0.62, -len, 0);
      c.fill(); c.stroke();
      c.beginPath(); c.moveTo(-len, 0); c.lineTo(len * 0.7, 0); c.stroke();
      c.restore();
    });
  });
}

export function icon(scene, name) {
  return canvas(scene, 'ui_icon_' + name, 96, 96, (c) => {
    c.lineJoin = 'round'; c.lineCap = 'round';
    const fill = (style, path) => { c.fillStyle = style; c.beginPath(); path(); c.closePath(); c.fill(); c.stroke(); };
    c.strokeStyle = INK; c.lineWidth = 4;
    if (name === 'map') {
      fill('#f6e3b0', () => { c.moveTo(8, 22); c.lineTo(34, 12); c.lineTo(62, 24); c.lineTo(88, 14); c.lineTo(88, 74); c.lineTo(62, 84); c.lineTo(34, 72); c.lineTo(8, 82); });
      c.beginPath(); c.moveTo(34, 12); c.lineTo(34, 72); c.moveTo(62, 24); c.lineTo(62, 84); c.stroke();
      c.strokeStyle = '#d6452f'; c.lineWidth = 5; c.setLineDash([6, 8]);
      c.beginPath(); c.moveTo(20, 64); c.quadraticCurveTo(44, 30, 74, 46); c.stroke(); c.setLineDash([]);
    } else if (name === 'lock') {
      c.lineWidth = 9; c.beginPath(); c.arc(48, 38, 19, Math.PI, 0); c.lineTo(67, 50); c.moveTo(29, 38); c.lineTo(29, 50); c.stroke();
      c.lineWidth = 4; fill('#f2c14a', () => { round(c, 20, 46, 56, 40, 10); });
      c.fillStyle = INK; c.beginPath(); c.arc(48, 62, 7, 0, Math.PI * 2); c.fill(); c.fillRect(45, 64, 6, 12);
    } else if (name === 'tick') {
      fill('#7ab52e', () => { round(c, 12, 12, 72, 72, 16); });
      c.strokeStyle = '#ffffff'; c.lineWidth = 11; c.beginPath(); c.moveTo(29, 49); c.lineTo(43, 63); c.lineTo(68, 35); c.stroke();
    } else if (name === 'box') {
      fill('#fff8e4', () => { round(c, 14, 14, 68, 68, 14); });
    } else if (name === 'book') { // an open storybook
      fill('#f6e3b0', () => { c.moveTo(48, 26); c.quadraticCurveTo(30, 16, 8, 20); c.lineTo(8, 76); c.quadraticCurveTo(30, 72, 48, 82); c.quadraticCurveTo(66, 72, 88, 76); c.lineTo(88, 20); c.quadraticCurveTo(66, 16, 48, 26); });
      c.beginPath(); c.moveTo(48, 26); c.lineTo(48, 82); c.stroke();
      c.strokeStyle = '#b08a52'; c.lineWidth = 3;
      [36, 48, 60].forEach((y) => { c.beginPath(); c.moveTo(16, y); c.quadraticCurveTo(30, y - 4, 40, y + 2); c.moveTo(56, y + 2); c.quadraticCurveTo(66, y - 4, 80, y); c.stroke(); });
      c.fillStyle = '#e8492f'; c.beginPath(); c.moveTo(62, 18); c.lineTo(72, 18); c.lineTo(72, 40); c.lineTo(67, 35); c.lineTo(62, 40); c.closePath(); c.fill();
    } else if (name === 'flame') {
      fill('#ff8a1f', () => { c.moveTo(48, 8); c.quadraticCurveTo(84, 44, 74, 66); c.quadraticCurveTo(64, 92, 42, 88); c.quadraticCurveTo(16, 80, 22, 52); c.quadraticCurveTo(28, 36, 36, 34); c.quadraticCurveTo(36, 50, 44, 50); c.quadraticCurveTo(56, 36, 48, 8); });
      c.fillStyle = '#ffd83a'; c.beginPath(); c.ellipse(47, 70, 13, 17, 0, 0, Math.PI * 2); c.fill();
    }
  });
}

// The medal of an Endless rank (utils/Climb.js): wood, then silver, then gold, with a wing for every three ranks, and a
// star in the middle that grows a point with each rank.
export function medal(scene, n) {
  const k = Math.min(9, n), [light, dark, rim] = k >= 9 ? ['#fff3a8', '#f06ad0', '#7a2a8f'] : k >= 6 ? ['#ffe98a', '#e8a21c', '#8a4f12'] : k >= 3 ? ['#f4f8ff', '#9fb4c8', '#4a5a70'] : ['#e8b98a', '#a8683a', '#5a3014'];
  return canvas(scene, 'ui_medal_' + k, 192, 192, (c) => {
    c.lineJoin = 'round';
    const feathers = 1 + Math.floor(k / 3);
    [-1, 1].forEach((side) => {
      c.save(); c.translate(96, 104); c.scale(side, 1);
      for (let i = 0; i < feathers; i++) {
        c.save(); c.rotate(-0.5 + i * 0.34);
        c.beginPath(); c.moveTo(40, -12); c.quadraticCurveTo(74, -30, 92 - i * 7, -8); c.quadraticCurveTo(76, 14, 40, 12); c.closePath();
        c.fillStyle = '#ffffff'; c.strokeStyle = rim; c.lineWidth = 4; c.fill(); c.stroke();
        c.restore();
      }
      c.restore();
    });
    const g = c.createLinearGradient(0, 46, 0, 150);
    g.addColorStop(0, light); g.addColorStop(1, dark);
    c.beginPath(); c.arc(96, 98, 56, 0, Math.PI * 2); c.fillStyle = g; c.strokeStyle = rim; c.lineWidth = 6; c.fill(); c.stroke();
    c.beginPath(); c.arc(96, 98, 44, 0, Math.PI * 2); c.strokeStyle = 'rgba(255,255,255,0.65)'; c.lineWidth = 3; c.stroke();
    const points = 4 + Math.ceil(k / 2);
    c.beginPath();
    for (let i = 0; i < points * 2; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / points, r = i % 2 ? 15 : 34;
      c.lineTo(96 + Math.cos(a) * r, 98 + Math.sin(a) * r);
    }
    c.closePath(); c.fillStyle = '#fffdf2'; c.strokeStyle = rim; c.lineWidth = 4; c.fill(); c.stroke();
  });
}

// A board placed in a container, optionally with leaf sprigs at its sides.
export function panel(scene, parent, x, y, w, h, kind = 'wood', { sprigs = false, radius = 30 } = {}) {
  const img = scene.add.image(x, y + SHADOW / 2, board(scene, kind, w, h, radius));
  parent.add(img);
  if (sprigs) {
    const key = sprig(scene);
    parent.add([
      scene.add.image(x - w / 2 + 8, y + h / 2 - 20, key).setAngle(165),
      scene.add.image(x + w / 2 - 8, y - h / 2 + 18, key).setAngle(-15),
    ]);
  }
  return img;
}

// Did this press begin here, on the same button as it was before its screen was drawn again (ScreenScene.create)?
function carried(c, w, h, p) {
  if (c.scene.carried == null || c.scene.carried !== p.downTime) return false;
  const at = c.scene.cameras.main.getWorldPoint(p.downX, p.downY), m = c.getWorldTransformMatrix();
  return Math.abs(at.x - m.tx) <= w / 2 && Math.abs(at.y - m.ty) <= h / 2;
}

// Makes a container react like a button: hover, pressed, and only to a press that began on it.
export function tappable(c, w, h, onTap, { enabled = () => true, tint = () => {} } = {}) {
  let pressed = false;
  const look = (scale, colour) => { c.setScale(scale); tint(colour); };
  c.setSize(Math.max(w, 96), Math.max(h, 96)).setInteractive({ useHandCursor: true })
    .on('pointerover', () => { if (enabled()) look(1.03, 0xfff2cc); })
    .on('pointerout', () => { pressed = false; look(1); })
    .on('pointerdown', () => { if (enabled()) { pressed = true; look(0.96, 0xd9c49a); } })
    .on('pointerup', (p) => { if (!pressed && !(enabled() && carried(c, w, h, p))) return; pressed = false; look(1); onTap?.(); });
  return c;
}

// A button with its own resting, hover, pressed, locked and (through KeyFocus) focused looks.
// Returns { c, txt, box, act, setEnabled }.
export function button(scene, parent, x, y, w, h, { kind = 'honey', text = '', size = 40, onTap, sprigs = false, radius, locked = false } = {}) {
  const c = scene.add.container(x, y);
  const r = radius ?? (kind === 'honey' ? Math.round(h / 2) : 30);
  const bg = scene.add.image(0, SHADOW / 2, board(scene, locked ? 'locked' : kind, w, h, r));
  c.add(bg);
  if (sprigs) {
    const key = sprig(scene);
    c.add([scene.add.image(-w / 2 + 6, h / 2 - 24, key).setAngle(165), scene.add.image(w / 2 - 6, -h / 2 + 24, key).setAngle(-15)]);
  }
  const txt = label(scene, 0, 0, text, size, kind === 'honey' || kind === 'paper' ? INK : CREAM);
  c.add(txt);
  parent.add(c);
  let enabled = true;
  tappable(c, w, h, onTap, { enabled: () => enabled, tint: (col) => (col ? bg.setTint(col) : bg.clearTint()) });
  return {
    c, txt, bg,
    box: () => [c.x + (c.parentContainer?.x || 0), c.y + (c.parentContainer?.y || 0), w + 14, h + 14],
    act: () => { if (enabled) onTap?.(); },
    setEnabled(on) {
      enabled = on;
      c.setVisible(on);
      if (c.input) c.input.enabled = on;
    },
    get enabled() { return enabled; },
  };
}

// Today's goals, one row each: a tick or an empty box, the goal, and how far along it is.
// Returns the rows, so a screen can draw attention to the ones just finished.
export function goalRows(scene, parent, cx, top, w, goals, { rowH = 50, size = 28, color = CREAM, strip = false } = {}) {
  return goals.map((g, i) => {
    const y = top + i * rowH, left = cx - w / 2;
    if (strip) panel(scene, parent, cx, y, w + 16, rowH - 10, 'paper', { radius: 18 });
    const ink = strip ? INK : color;
    const mark = scene.add.image(left + 24, y, icon(scene, g.done ? 'tick' : 'box')).setDisplaySize(40, 40);
    const text = label(scene, left + 54, y, g.text, size, ink).setOrigin(0, 0.5);
    const count = label(scene, cx + w / 2 - 8, y, g.done ? '' : g.have + '/' + g.need, size, ink).setOrigin(1, 0.5);
    const room = w - 62 - (g.done ? 0 : count.width + 14);
    if (text.width > room) text.setScale(room / text.width);
    parent.add([mark, text, count]);
    return { goal: g, mark, text };
  });
}

// A rounded or oval picture cut from a world's painted sky (its scenery is in the lower part).
export function scenery(scene, worldId, w, h, oval = true) {
  const src = 'bg_' + worldId;
  if (!scene.textures.exists(src)) return null;
  return canvas(scene, `ui_view_${worldId}_${w}x${h}_${oval ? 'o' : 'r'}`, w, h, (c) => {
    const img = scene.textures.get(src).getSourceImage();
    if (oval) { c.beginPath(); c.ellipse(w / 2, h / 2, w / 2, h / 2, 0, 0, Math.PI * 2); c.closePath(); } else round(c, 0, 0, w, h, 26);
    c.clip();
    const cw = img.width, ch = Math.min(img.height, (cw * h) / w);
    c.drawImage(img, 0, Math.max(0, Math.min(img.height - ch, img.height * 0.76 - ch / 2)), cw, ch, 0, 0, w, h);
  });
}
