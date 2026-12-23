// Starting a run from any scene (boot for new players, the menus for returning ones).
// level: the Journey level to play (null = an endless or daily run).
export function startRun(scene, daily = false, level = null) {
  scene.registry.set('daily', !!daily);
  scene.registry.set('level', level);
  scene.registry.set('perch', null); // a level started afresh starts at its beginning
  scene.scene.start('Game');
  scene.scene.launch('UI');
}
