// The story, told on the way and without words: the egg does not know where it comes from. In every world it
// (all but the very first level, where it is alone: see isAlone) brings two stolen little eggs home, one at the end of each half of the world, each to its own family. The first it frees from the thief's cage
// at the start of the world, and a young bird is locked up in there too: that friend carries the
// egg in its feet beside ours, and flies away free once it is home. The second the thief steals on the way, and
// it has to be won back. They hatch among their family, the mark on its own shell lights up a little more, and
// the parents show the way to the next world. At the end of the last one its own parents are waiting, and it
// hatches too, with every friend it freed come to see.
import { WORLDS, pickTex } from './Worlds.js';
import { BIRDS } from './Constants.js';
import { LEVELS, firstOf, halfOf, lastOf, reunionOf, isLast } from './Levels.js';
import { Save } from './SaveStore.js';

const LAST_WORLD = WORLDS.length - 1;
const half = (level) => halfOf(level.world);
// The very first level: the egg is still all alone. The story (and with it Robin and the first little egg) begins at its end.
export const isAlone = (level) => !!level.wander;

// the last nest of these levels is the family's
export const isReunion = (level) => level.step === half(level) - 1 || isLast(level);
export const isEnding = (level) => level.world === LAST_WORLD && isLast(level);
// The world's thief takes the second egg, so it has to be won back first. And the last levels of all are the egg's own.
export const isStolen = (level) => level.world !== LAST_WORLD && level.step >= half(level) && !!LEVELS[lastOf(level.world)].boss;
export const carries = (level) => !isAlone(level) && !isStolen(level) && !(level.world === LAST_WORLD && level.step >= half(level));
// a new little egg is met here
export const meets = (level) => !isAlone(level) && (level.step === 0 || level.id === LEVELS[1].id || level.step === half(level)) && !(level.world === LAST_WORLD && level.step === half(level));
// how far along its half of the world the little egg is: 0 at the start, 3 at its family's nest (the cracks on its shell)
export const nearHome = (level) => {
  const h = half(level), [from, to] = level.step < h ? [0, h - 1] : [h, level.size - 1];
  return to > from ? Math.round((3 * (level.step - from)) / (to - from)) : 3;
};

// The friend locked up in a world's cage, or null: { i: its bird number, id: its pictures' name, name, ... }
export const friendOf = (world) => {
  const i = BIRDS.findIndex((b) => b.friend === world);
  return i < 0 ? null : { ...BIRDS[i], i, id: BIRDS[i].name.toLowerCase() };
};
// the first half of a world: the friend carries the egg (if the world has one)
export const withFriend = (level) => !!level && !isAlone(level) && level.step < half(level) && !!friendOf(level.world);
// every friend freed so far, for the homecoming
export const friendsFreed = () => WORLDS.map((w, i) => friendOf(i)).filter((f) => f && Save.hasBird(f.i));
// a picture of the friend, or its bird in the collection until that has loaded
export const friendTex = (scene, f, pose) => (scene.textures.exists(f.id + '_' + pose) ? f.id + '_' + pose : 'bird' + f.i);

// the worlds crossed light up the mark on the egg's shell, petal by petal
export const petals = () => WORLDS.filter((w, i) => Save.levelDone(lastOf(i))).length;
export const foundHome = () => Save.levelDone(lastOf(LAST_WORLD));
// the egg once hatched: the little royal (with his crown), or the same bird without it until that has loaded
export const heroTex = (textures) => ['hero_crown', 'hero_bird', 'bird11'].find((k) => textures.exists(k));

// Each world has two families: the egg of the first half is one's, the egg of the second the other's (pictures *_<world>_b),
// so the same birds never get their egg back twice.
export const secondHalf = (level) => !!level && level.step >= half(level);
export const familyOf = (world, second) => WORLDS[world].id + (second && world !== LAST_WORLD ? '_b' : '');
// the pictures of a family; the world's first family, then a bird of the collection, stand in until they have loaded
const famTex = (scene, kind, world, second, last) => pickTex(scene.textures, kind + familyOf(world, second), pickTex(scene.textures, kind + WORLDS[world].id, last));
export const chickTex = (scene, world, second = false) => famTex(scene, 'chick_', world, second, 'chick_meadow');
export const lostTex = (scene, world, second = false) => famTex(scene, 'lost_', world, second, 'lost_meadow');
export const parentTex = (scene, world, second = false) => famTex(scene, 'parent_', world, second, 'bird5');
// the chicks of a world that are home: [first family?, second family?] -> a list of `second` flags
export const chicksHome = (world) => [false, true].filter((second) => Save.levelDone(reunionOf(world, second))
  && !(world === LAST_WORLD && second));

// Each world keeps a memory of the egg's lost past: a painting that comes back one piece a feather (a column a
// level, a row a feather of it). A world with no memory painting of its own uses a picture of the old opening.
const MEMORY = { meadow: 'mem_meadow', waterfall: 'mem_waterfall', desert: 'mem_desert', ice: 'cin_open2', volcano: 'cin_open3', autumn: 'mem_autumn', rain: 'mem_rain', night: 'cin_open1' };
export const memoryOf = (world) => MEMORY[WORLDS[world].id] || null;
// what he remembers, once a memory is whole
const REMEMBERED = { meadow: 'A warm golden light, over a nest.', waterfall: 'A soft song. Somebody sang to him.', desert: 'A flower like a crown, above his nest.',
  ice: 'A storm, and a shadow over the nest.', volcano: 'Falling, through all the sky.', autumn: 'A feather, purple and gold. Whose was it?',
  rain: 'Two lanterns in the rain, looking for him.', night: 'His family, before the storm.' };
export const rememberedOf = (world) => REMEMBERED[WORLDS[world].id] || 'A PIECE OF WHO HE IS';
export const memoryPieces = (world) => Array.from({ length: LEVELS.filter((l) => l.world === world).length }, (_, k) => Save.feathers(firstOf(world) + k) & 7);
export const memoryDone = (world) => memoryPieces(world).every((m) => m === 7);

// what the results card says about the way ahead, after winning level i
export function ahead(i) {
  const l = LEVELS[i], { world, step } = l, h = half(l);
  if (isAlone(l)) return 'A LITTLE EGG NEEDS YOU!';
  if (isLast(l)) return world < LAST_WORLD ? 'ON TO ' + WORLDS[world + 1].name : '';
  if (world === LAST_WORLD && step >= h - 1) return 'YOUR FAMILY IS NEAR';
  if (step === h - 1) return 'ONE MORE EGG IS LOST';
  const left = (step < h ? h - 1 : l.size - 1) - step;
  return left === 1 ? 'NEXT: THE FAMILY\'S NEST' : `FAMILY NEST: ${left} LEVELS AWAY`;
}
