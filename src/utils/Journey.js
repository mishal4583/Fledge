import { GAME_W } from './Constants.js';
import { WORLDS, pickTex } from './Worlds.js';
import { Save } from './SaveStore.js';

// The journey strip: one little egg per world. Worlds reached are in colour, the rest are silhouettes.
export function drawJourney(scene, y) {
  const parts = [scene.add.graphics().fillStyle(0x1f3318, 0.45).fillRoundedRect(GAME_W / 2 - 234, y - 26, 468, 52, 26)];
  WORLDS.forEach((w, i) => {
    const egg = scene.add.image(GAME_W / 2 + (i - (WORLDS.length - 1) / 2) * 54, y, pickTex(scene.textures, w.egg, 'egg'))
      .setDisplaySize(36, 45);
    if (!Save.hasWorld(i)) egg.setTint(0x10180c).setAlpha(0.6);
    parts.push(egg);
  });
  return parts;
}
