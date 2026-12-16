import { mulberry32 } from './Constants.js';

// Three small goals a day, the same three for everyone that day. Finishing one is worth a few nests
// toward the next bird. 'sum' goals add up across the day's runs; 'max' goals need it in one run.
export const GOAL_NEST_REWARD = 3;
const POOL = [
  { id: 'perfect', tiers: [5, 8, 12], kind: 'sum', text: (n) => `Land ${n} perfect tosses` },
  { id: 'nests', tiers: [15, 25, 40], kind: 'sum', text: (n) => `Land in ${n} nests` },
  { id: 'stage', tiers: [2, 3, 3], kind: 'max', text: (n) => `Reach stage ${n}` },
  { id: 'score', tiers: [25, 50, 80], kind: 'max', text: (n) => `Score ${n} in one run` },
  { id: 'combo', tiers: [3, 4, 5], kind: 'max', text: (n) => `Get a ×${n} combo` },
  { id: 'owl', tiers: [1, 2, 3], kind: 'sum', text: (n) => (n === 1 ? 'Get past the owl' : `Get past the owl ${n} times`) },
];

export function goalsFor(day) {
  const rnd = mulberry32(day * 31 + 7);
  const left = POOL.slice();
  return [0, 1, 2].map(() => {
    const g = left.splice(Math.floor(rnd() * left.length), 1)[0];
    const need = g.tiers[Math.floor(rnd() * g.tiers.length)];
    return { id: g.id, kind: g.kind, need, text: g.text(need) };
  });
}
