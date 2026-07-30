import { GAME_W, GAME_H } from './utils/Constants.js';
import { YT } from './utils/YTSdk.js';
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
YT.onPause(() => { game.loop.sleep(); audio()?.pauseAudio(); });
YT.onResume(() => { game.loop.wake(); audio()?.resumeAudio(); });
// Instant mute when YouTube toggles audio.
YT.onAudioEnabledChange((on) => audio()?.setEnabled(on));
