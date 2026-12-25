import { GAME_W, GAME_H } from './Constants.js';

// The screen's shape. The game is designed as a 720x1280 column; the view grows sideways on wide screens
// and upwards on very tall ones, so it always fills the window. The column itself never changes, so
// throws, nests and difficulty are the same on every screen.
//   view.w, view.h  size of the whole game picture
//   view.ox         free space on each side of the play column
//   view.oy         extra height beyond the design
export const view = { w: GAME_W, h: GAME_H, ox: 0, oy: 0 };

const NARROWEST = 9 / 32, WIDEST = 32 / 9; // the extremes the Playables guide lists
const SIDE_PANELS_FROM = 490;              // side space needed before the HUD moves out there (about 4:3)

export const isWide = () => view.ox >= SIDE_PANELS_FROM;
// Enough side space to be worth the wide skies and pillars.
export const showsSides = () => view.ox >= 24;

// How far down from the top edge the HUD starts. On a tall phone this keeps it where it always was (the
// design's own top), clear of notches and of YouTube's buttons; only extreme shapes move it up.
export const hudInset = () => Math.min(view.oy / 2, 140);

// Where the pause button is: x in column coordinates, y below the HUD's top. trail: in a level the nest trail lies
// under the panels, and what comes after it is LOWER down.
export const LOWER = 56;
export const pauseSpot = (trail = false) => (isWide() ? { x: 1156, y: 62, size: 128, scale: 1.3 } : { x: GAME_W - 66, y: 168 + (trail ? LOWER : 0), size: 100, scale: 1 });

export function measure(el) {
  const pw = el && el.clientWidth, ph = el && el.clientHeight;
  if (!pw || !ph) return false; // hidden or not laid out yet: keep what we have
  const a = Math.min(WIDEST, Math.max(NARROWEST, pw / ph));
  const tall = a < GAME_W / GAME_H;
  const w = tall ? GAME_W : 2 * Math.round((GAME_H * a) / 2);
  const h = tall ? 2 * Math.round(GAME_W / a / 2) : GAME_H;
  if (w === view.w && h === view.h) return false;
  Object.assign(view, { w, h, ox: (w - GAME_W) / 2, oy: h - GAME_H });
  return true;
}

// Follow the window. Scenes are only asked to rearrange: nothing restarts, so a resize or a rotation
// keeps the run exactly where it was.
export function followWindow(game, el) {
  const apply = () => {
    if (!measure(el)) return;
    game.scale.getParentBounds();
    game.scale.setGameSize(view.w, view.h);
    game.events.emit('layout');
    // While YouTube has the game frozen nothing repaints, and resizing clears the canvas.
    if (!game.loop.running && game.renderer) {
      game.renderer.preRender();
      game.scene.render(game.renderer);
      game.renderer.postRender();
    }
  };
  if (window.ResizeObserver) new ResizeObserver(apply).observe(el);
  window.addEventListener('resize', apply);
  game.events.once('ready', apply);
}

// Rearrange now and every time the screen changes shape, for as long as the scene is running.
export function onLayout(scene, fn) {
  const run = () => fn(view);
  scene.game.events.on('layout', run);
  scene.events.once('shutdown', () => scene.game.events.off('layout', run));
  run();
}

// Put a scene's camera so that the 720x1280 design sits in the middle of the view.
export function centreCamera(scene) {
  onLayout(scene, (v) => scene.cameras.main.setScroll(-v.ox, -v.oy / 2));
}
