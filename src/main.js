import { view, measure, followWindow, showsSides } from './utils/Layout.js';
import { watchInput } from './utils/InputMode.js';
import { YT } from './utils/YTSdk.js';
import { Save } from './utils/SaveStore.js';
import BootScene from './scenes/BootScene.js';
import MenuScene from './scenes/MenuScene.js';
import BirdsScene from './scenes/BirdsScene.js';
import EggsScene from './scenes/EggsScene.js';
import MapScene from './scenes/MapScene.js';
import LevelsScene from './scenes/LevelsScene.js';
import DailyScene from './scenes/DailyScene.js';
import ClimbScene from './scenes/ClimbScene.js';
import GameScene from './scenes/GameScene.js';
import UIScene from './scenes/UIScene.js';
import LazyScene from './scenes/LazyScene.js';
import StorybookScene from './scenes/StorybookScene.js';
import StoryScene from './scenes/StoryScene.js';

const parent = document.getElementById('game');
measure(parent);
const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: view.w,
  height: view.h,
  backgroundColor: '#dfe8c8',
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  fps: { target: 60, smoothStep: true },
  render: { powerPreference: 'high-performance', antialias: true },
  disableContextMenu: true,
  disableVisibilityChange: true, // pause/resume must come from ytgame.system only, not the browser Page Visibility API
  scene: [BootScene, MenuScene, BirdsScene, EggsScene, MapScene, LevelsScene, DailyScene, ClimbScene, GameScene, UIScene, LazyScene, StorybookScene, StoryScene], // the story plays over everything
});

followWindow(game, parent);
watchInput(game);
// wide pictures are only fetched once a screen is wide
game.events.on('layout', () => { if (showsSides() && game.registry.get('lazyArt')) game.scene.run('Lazy'); });

// Playables lifecycle: freeze ALL execution + audio on onPause, resume only on onResume.
const audio = () => game.registry.get('audio');
let sleepFrame = null;
YT.onPause(() => {
  // Sync the game's own paused state/overlay first (no-ops if not mid-round) so the
  // frame that freezes shows "PAUSED", not whatever mid-action frame onPause landed on
  // — and so any input queued during the freeze is rejected on wake by the existing
  // state==='playing' guards instead of replaying as if nothing happened.
  game.scene.getScene('UI')?.pauseGame();
  audio()?.pauseAudio();
  Save.flush(true); // the SDK gives a short window to save before eviction
  // Defer the freeze by one real frame — sleep() in the same synchronous tick as the
  // visibility change can cancel the very frame that would have painted the overlay,
  // leaving the last mid-gameplay frame on screen (confirmed by manual testing).
  // The deferred freeze is cancelled by onResume and re-checked against the SDK's pause
  // state, so a resume that lands before the frame can never be followed by a stale sleep().
  if (sleepFrame !== null) cancelAnimationFrame(sleepFrame);
  sleepFrame = requestAnimationFrame(() => {
    sleepFrame = null;
    if (YT.paused) game.loop.sleep();
  });
});
YT.onResume(() => {
  if (sleepFrame !== null) { cancelAnimationFrame(sleepFrame); sleepFrame = null; }
  game.loop.wake();
  // The in-game PAUSED overlay (if showing) stays up and silent until the player taps resume.
  if (game.registry.get('state') !== 'paused') audio()?.resumeAudio();
});
// Instant mute when YouTube toggles audio.
YT.onAudioEnabledChange((on) => audio()?.setEnabled(on));
