// Whether the player is using a mouse and keyboard or a finger, so hints say "click" or "tap".
// Starts from the device and follows whatever was used last.
let desktop = false;

export const usingDesktop = () => desktop;
export const words = (touch, mouse) => (desktop ? mouse : touch);

export function watchInput(game) {
  desktop = !!game.device.os.desktop;
  const set = (v) => {
    if (v === desktop) return;
    desktop = v;
    game.events.emit('inputmode');
  };
  window.addEventListener('pointerdown', (e) => set(e.pointerType !== 'touch'), true);
  window.addEventListener('keydown', () => set(true), true);
}

export function onInputMode(scene, fn) {
  scene.game.events.on('inputmode', fn);
  scene.events.once('shutdown', () => scene.game.events.off('inputmode', fn));
  fn();
}
