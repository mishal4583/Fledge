// The story, told on the way and without words: the egg does not know where it comes from. In every world it
// brings two stolen little eggs home, one to level 4 and one to level 8, each to its own family. The first it frees from the thief's cage
// at the start of the world, and in some worlds a young bird is locked up in there too: that friend carries the
// egg in its feet beside ours, and flies away free once it is home. The second the thief steals on the way, and
// it has to be won back. They hatch among their family, the mark on its own shell lights up a little more, and
// the parents show the way to the next world. At the end of the last one its own parents are waiting, and it
// hatches too, with every friend it freed come to see.
import { WORLDS, pickTex } from './Worlds.js';
import { BIRDS } from './Constants.js';
import { LEVELS, PER_WORLD } from './Levels.js';
import { Save } from './SaveStore.js';

const HALF = PER_WORLD / 2;
const LAST_WORLD = WORLDS.length - 1;

// the last nest of these levels is the family's
export const isReunion = (step) => step === HALF - 1 || step === PER_WORLD - 1;
export const isEnding = (level) => level.world === LAST_WORLD && level.step === PER_WORLD - 1;
// The world's thief takes the second egg, so it has to be won back first. And the last levels of all are the egg's own.
export const isStolen = (level) => level.world !== LAST_WORLD && level.step >= HALF && !!LEVELS[level.world * PER_WORLD + PER_WORLD - 1].boss;
export const carries = (level) => !isStolen(level) && !(level.world === LAST_WORLD && level.step >= HALF);
// a new little egg is met here
export const meets = (level) => level.step % HALF === 0 && !(level.world === LAST_WORLD && level.step === HALF);

// The friend locked up in a world's cage, or null: { i: its bird number, id: its pictures' name, name, ... }
export const friendOf = (world) => {
  const i = BIRDS.findIndex((b) => b.friend === world);
  return i < 0 ? null : { ...BIRDS[i], i, id: BIRDS[i].name.toLowerCase() };
};
// the first half of a world: the friend carries the egg (if the world has one)
export const withFriend = (level) => !!level && level.step < HALF && !!friendOf(level.world);
// every friend freed so far, for the homecoming
export const friendsFreed = () => WORLDS.map((w, i) => friendOf(i)).filter((f) => f && Save.hasBird(f.i));
// a picture of the friend, or its bird in the collection until that has loaded
export const friendTex = (scene, f, pose) => (scene.textures.exists(f.id + '_' + pose) ? f.id + '_' + pose : 'bird' + f.i);

// the worlds crossed light up the mark on the egg's shell, petal by petal
export const petals = () => WORLDS.filter((w, i) => Save.levelDone(i * PER_WORLD + PER_WORLD - 1)).length;
export const foundHome = () => Save.levelDone(WORLDS.length * PER_WORLD - 1);

// Each world has two families: the egg for level 4 is one's, the egg for level 8 the other's (pictures *_<world>_b),
// so the same birds never get their egg back twice.
export const secondHalf = (level) => !!level && level.step >= HALF;
export const familyOf = (world, second) => WORLDS[world].id + (second && world !== LAST_WORLD ? '_b' : '');
// the pictures of a family; the world's first family, then a bird of the collection, stand in until they have loaded
const famTex = (scene, kind, world, second, last) => pickTex(scene.textures, kind + familyOf(world, second), pickTex(scene.textures, kind + WORLDS[world].id, last));
export const chickTex = (scene, world, second = false) => famTex(scene, 'chick_', world, second, 'chick_meadow');
export const lostTex = (scene, world, second = false) => famTex(scene, 'lost_', world, second, 'lost_meadow');
export const parentTex = (scene, world, second = false) => famTex(scene, 'parent_', world, second, 'bird5');
// the chicks of a world that are home: [first family?, second family?] -> a list of `second` flags
export const chicksHome = (world) => [HALF - 1, PER_WORLD - 1].filter((k) => Save.levelDone(world * PER_WORLD + k)
  && !(world === LAST_WORLD && k === PER_WORLD - 1)).map((k) => k >= HALF);

// what the results card says about the way ahead, after winning level i
export function ahead(i) {
  const { world, step } = LEVELS[i];
  if (step === PER_WORLD - 1) return world < LAST_WORLD ? 'ON TO ' + WORLDS[world + 1].name : '';
  if (world === LAST_WORLD && step >= HALF - 1) return 'YOUR FAMILY IS NEAR';
  if (step === HALF - 1) return 'ONE MORE EGG IS LOST';
  const left = (step < HALF ? HALF - 1 : PER_WORLD - 1) - step;
  return left === 1 ? 'NEXT: THE FAMILY\'S NEST' : `FAMILY NEST: ${left} LEVELS AWAY`;
}
