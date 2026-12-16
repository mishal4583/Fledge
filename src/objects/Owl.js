import { GAME_W } from '../utils/Constants.js';

// An owl that patrols the gap between two nests. Its path is a plain sine on the game clock, so it is
// fully readable (and freezes with a pause): wait for it to pass, then throw.
export const OWL_RADIUS = 46;
export default class Owl {
  constructor(scene, y, speed, phase) {
    this.y = y; this.speed = speed; this.phase = phase;
    this.sprite = scene.add.image(GAME_W / 2, y, 'owl').setDepth(6.8);
  }
  update(t) {
    const a = t * this.speed + this.phase;
    this.sprite.x = GAME_W / 2 + Math.sin(a) * 270;
    this.sprite.y = this.y + Math.sin(a * 3) * 6;
    this.sprite.setFlipX(Math.cos(a) < 0);
    if (this.sprite.scene.textures.exists('owlUp')) this.sprite.setTexture(Math.floor(t * 6) % 2 ? 'owlUp' : 'owl'); // wing flap
    else {
      const beat = Math.sin(t * 16); // one pose: squash it like a wingbeat and lean into the turn
      this.sprite.setScale(1 - beat * 0.04, 1 + beat * 0.08).setAngle(Math.cos(a) * 6);
    }
  }
  hits(x, y) { return Math.hypot(x - this.sprite.x, y - this.sprite.y) < OWL_RADIUS; }
  leave() {
    const s = this.sprite;
    s.scene.tweens.add({ targets: s, alpha: 0, y: s.y - 60, duration: 300, onComplete: () => s.destroy() });
  }
}
