// Loads the later worlds' pictures quietly after the game is already playable. It draws nothing,
// runs beside whatever scene is up, and stops itself when done. Until a picture arrives the game
// shows the meadow (or drawn) stand-in for it.
import { showsSides } from '../utils/Layout.js';

export default class LazyScene extends Phaser.Scene {
  constructor() { super('Lazy'); }
  // what this screen should have and doesn't yet
  wanted() {
    return (this.registry.get('lazyArt') || [])
      .filter((f) => (!f.wide || showsSides()) && !this.textures.exists(f.key)); // only a wide screen shows the wide ones
  }
  preload() {
    this.batch = this.wanted();
    this.batch.forEach((f) => this.load.image(f.key, 'assets/' + f.file));
  }
  create() {
    // The screen may have turned wide while these were on their way. (A file that failed is in the
    // batch already, so it cannot keep this going round.)
    if (this.wanted().some((f) => !this.batch.includes(f))) this.scene.restart();
    else this.scene.stop();
  }
}
