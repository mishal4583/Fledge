// Everything the egg can be: following the world, the cream egg in each colour earned by score,
// and the shell of every world travelled to.
import { SKINS } from './Constants.js';
import { WORLDS } from './Worlds.js';
import { Save } from './SaveStore.js';

export function eggList() {
  return [
    { egg: 0, name: 'AUTO', tex: 'egg', tint: 0xffffff, open: true, how: 'Changes with each world' },
    ...SKINS.map((k, i) => ({
      egg: 1, skin: i, name: k.name, tex: 'egg', tint: k.tint, open: Save.best >= k.at,
      how: k.at ? 'Reach a best score of ' + k.at : 'Yours from the start',
    })),
    ...WORLDS.map((w, i) => ({
      egg: 1 + i, name: w.name + ' EGG', tex: w.egg, tint: 0xffffff, open: Save.hasWorld(i), how: 'Travel to ' + w.name,
    })).slice(1),
  ];
}

export function chosenEgg(list = eggList()) {
  return list.find((c) => c.egg === Save.eggPick && (c.egg !== 1 || c.skin === Save.skin)) || list[0];
}

export function chooseEgg(c) {
  if (!c.open) return false;
  if (c.egg === 1) Save.setSkin(c.skin);
  Save.setEgg(c.egg);
  return true;
}
