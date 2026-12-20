// Loads the later worlds' pictures quietly after the game is already playable. It draws nothing,
// runs beside whatever scene is up, and stops itself when done. Until a picture arrives the game
// shows the meadow (or drawn) stand-in for it. A picture marked `over` has a drawn stand-in under its own
// name and size (the later villains): it is painted over that one, so whatever shows it changes at once.
import { showsSides } from '../utils/Layout.js';

export default class LazyScene extends Phaser.Scene {
  constructor() { super('Lazy'); }
  // what this screen should have and doesn't yet
  wanted() {
    return (this.registry.get('lazyArt') || [])
      .filter((f) => (!f.wide || showsSides()) && (f.over ? !f.painted : !this.textures.exists(f.key))); // only a wide screen shows the wide ones
  }
  preload() {
    this.batch = this.wanted();
    this.batch.forEach((f) => {
      const key = f.key + (f.over ? '_new' : '');
      this.load.image(key, 'assets/' + f.file);
      if (f.over) this.load.once('filecomplete-image-' + key, () => this.paintOver(f)); // one that fails leaves the drawn one
    });
  }
  create() {
    // The screen may have turned wide while these were on their way. (A file that failed is in the
    // batch already, so it cannot keep this going round.)
    if (this.wanted().some((f) => !this.batch.includes(f))) this.scene.restart();
    else this.scene.stop();
  }
  paintOver(f) {
    const t = this.textures, name = f.key + '_new';
    const pic = t.get(name).getSourceImage();
    if (t.exists(f.key)) t.get(f.key).setSize(pic.width, pic.height).clear().draw(0, 0, pic).refresh();
    else t.addImage(f.key, pic);
    t.remove(name);
    f.painted = true;
    // a repeating picture keeps a copy of its own
    this.scene.manager.scenes.forEach((s) => s.children?.list.forEach((o) => { if (o.type === 'TileSprite' && o.displayTexture?.key === f.key) { o.dirty = true; o.updateTileTexture(); } }));
  }
}
