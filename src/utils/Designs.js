// The patterned eggs and the nests to collect: all cosmetic, each earned by playing. `progress` returns
// [how far, how far needed] from the save, and every count in it only ever goes up, so nothing is lost again.
// Some can also be had with level feathers: `progress` then reports whichever way is closer.
import { SKINS } from './Constants.js';
import { WORLDS } from './Worlds.js';

// either `feathers` won in levels, or the other way of earning it
const or = (feathers, how, progress) => ({
  how: `${feathers} feathers or ${how}`,
  progress: (s) => {
    const [have, need] = progress(s);
    return s.feathersEver / feathers > have / need ? [s.feathersEver, feathers, ' feathers'] : [have, need];
  },
});

// the n-th mystery egg: opened, or how many of its days have been flown (SaveStore: mysteryN, mysteryDays)
const mystery = (s, n) => [s.mysteryN >= n ? MYSTERY_DAYS : s.mysteryN === n - 1 ? Math.min(MYSTERY_DAYS - 1, s.mysteryDays) : 0, MYSTERY_DAYS, ' days'];

export const MYSTERY_DAYS = 5; // of the last seven
export const EGG_DESIGNS = [
  { id: 'strawberry', name: 'STRAWBERRY', ...or(12, '3 daily goals', (s) => [s.goalsDone, 3]) },
  { id: 'watermelon', name: 'WATERMELON', ...or(36, '10 daily goals', (s) => [s.goalsDone, 10]) },
  { id: 'bumblebee', name: 'BUMBLEBEE', how: 'Finish 25 daily goals', progress: (s) => [s.goalsDone, 25] },
  { id: 'panda', name: 'PANDA', how: 'Finish 50 daily goals', progress: (s) => [s.goalsDone, 50] },
  { id: 'galaxy', name: 'GALAXY', how: 'Daily run 3 days in a row', progress: (s) => [s.streakBest, 3], halo: 0xc8a8ff },
  { id: 'rainbow', name: 'RAINBOW', how: 'Daily run 7 days in a row', progress: (s) => [s.streakBest, 7] },
  { id: 'clockwork', name: 'CLOCKWORK', ...or(120, 'score 200', (s) => [s.best, 200]) },
  { id: 'golden', name: 'GOLDEN', how: 'Have 13 birds', progress: (s) => [s.birds, 13] }, // (13 was all there were: nobody loses it as more are added)
  { id: 'mystery', name: 'STARSWIRL', how: 'Daily run on 5 days of 7', progress: (s) => mystery(s, 1), extra: true },
  { id: 'mystery2', name: 'ROSEVINE', how: 'Open a second mystery egg', progress: (s) => mystery(s, 2), extra: true },
];

// every egg there is to earn: the colours after cream, the world shells and the designs above (not the mystery ones,
// which came later: the golden nest stays with everyone who had it)
const eggsOwned = (s) => SKINS.slice(1).filter((k) => s.best >= k.at).length
  + WORLDS.slice(1).filter((w, i) => s.hasWorld(i + 1)).length
  + EGG_DESIGNS.filter((d) => !d.extra && met(d, s)).length;
const EGGS_TO_OWN = SKINS.length - 1 + (WORLDS.length - 1) + EGG_DESIGNS.filter((d) => !d.extra).length;

export const NEST_DESIGNS = [
  { id: 'strawhat', name: 'STRAW HAT', how: 'Land on 100 nests', progress: (s) => [s.nests, 100] },
  { id: 'teacup', name: 'TEACUP', ...or(72, '250 nests', (s) => [s.nests, 250]) },
  { id: 'flowercrown', name: 'FLOWER CROWN', ...or(108, '500 nests', (s) => [s.nests, 500]) },
  { id: 'cloud', name: 'CLOUD', how: 'Reach the Magic Forest', progress: (s) => [s.hasWorld(WORLDS.length - 1) ? 1 : 0, 1] },
  { id: 'pumpkin', name: 'PUMPKIN', how: 'Daily run 5 days in a row', progress: (s) => [s.streakBest, 5] },
  { id: 'golden', name: 'GOLDEN NEST', how: 'Get every egg but the mystery ones', progress: (s) => [eggsOwned(s), EGGS_TO_OWN] },
];

export function met(design, s) {
  const [have, need] = design.progress(s);
  return have >= need;
}

// eggPick for design i is DESIGN_EGG + i (below it: follow the world, a colour, or a world's shell)
export const DESIGN_EGG = 100;
