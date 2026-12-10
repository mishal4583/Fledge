import { GAME_W, GAME_H } from './utils/Constants.js';
import { YT } from './utils/YTSdk.js';
import { Save } from './utils/SaveStore.js';
import BootScene from './scenes/BootScene.js';
import MenuScene from './scenes/MenuScene.js';
import GameScene from './scenes/GameScene.js';
import UIScene from './scenes/UIScene.js';

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: GAME_W,
  height: GAME_H,
  backgroundColor: '#dfe8c8',
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  fps: { target: 60, smoothStep: true },
  render: { powerPreference: 'high-performance', antialias: true },
  disableContextMenu: true,
  disableVisibilityChange: true, // pause/resume must come from ytgame.system only, not the browser Page Visibility API
  scene: [BootScene, MenuScene, GameScene, UIScene],
});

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
