// Starting a run from any scene (boot for new players, the menu for returning ones).
export function startRun(scene, daily = false) {
  scene.registry.set('daily', !!daily);
  scene.scene.start('Game');
  scene.scene.launch('UI');
}
