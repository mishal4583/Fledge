// Loads the later worlds' pictures quietly after the game is already playable. It draws nothing,
// runs beside whatever scene is up, and stops itself when done. Until a picture arrives the game
// shows the meadow (or drawn) stand-in for it. A picture marked `over` has a drawn stand-in under its own
// name and size (the later villains): it is painted over that one, so whatever shows it changes at once.
import { showsSides } from '../utils/Layout.js';
import { WORLDS, dailyStartWorld } from '../utils/Worlds.js';
import { villainOf } from '../utils/Villains.js';
import { friendOf } from '../utils/Story.js';
import { keysAhead, storyOnly, freeStory, loadingKeys, markAsked } from '../utils/Cutscenes.js';
import { LEVELS } from '../utils/Levels.js';
import { Save, dayNumber } from '../utils/SaveStore.js';

export default class LazyScene extends Phaser.Scene {
  constructor() { super('Lazy'); }
  // what this screen should have and doesn't yet
  wanted() {
    const ahead = new Set(keysAhead()); // of the story's pictures, only those of the next level's scenes
    const coming = loadingKeys(this); // (and none another screen is fetching already)
    return (this.registry.get('lazyArt') || [])
      .filter((f) => (!f.wide || showsSides()) && (!storyOnly(f.key) || ahead.has(f.key)) && !coming.has(f.key) && (f.over ? !f.painted : !this.textures.exists(f.key))); // only a wide screen shows the wide ones
  }
  preload() {
    // the world the player is in comes first, then the one after it and today's daily run
    const next = Save.nextLevel(LEVELS.length), at = LEVELS[next].world;
    const story = new Set(keysAhead()); // the story scene waiting at the next level comes before all
    const rank = ({ key }) => {
      if (story.has(key)) return -1;
      const k = [at, at + 1, dailyStartWorld(dayNumber())].findIndex((w) => WORLDS[w] && (key.startsWith(villainOf(w).id + '_') || (friendOf(w) && key.startsWith(friendOf(w).id + '_')) || new RegExp(`_${WORLDS[w].id}(_|[A-Z]|$)`).test(key) || (w === WORLDS.length - 1 && /hero|_magic/.test(key)))); // the egg's own family waits in the last one
      return (k < 0 ? 3 : k) + (key.startsWith('fx_') ? 4 : 0); // the paintings' moving parts are only dressing: after everything else
    };
    this.batch = this.wanted().sort((a, b) => rank(a) - rank(b));
    markAsked(this.batch.filter((f) => !f.over).map((f) => f.key));
    this.batch.forEach((f) => {
      const key = f.key + (f.over ? '_new' : '');
      this.load.image(key, 'assets/' + f.file);
      if (f.over) this.load.once('filecomplete-image-' + key, () => this.paintOver(f)); // one that fails leaves the drawn one
    });
  }
  create() {
    // a scene skipped while its pictures were still coming: they are not wanted now (one playing keeps its own)
    if (!this.scene.isActive('Story')) freeStory(this, this.scene.get('Game')?.storyKeep || []); // (nor the very end's, waiting)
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
