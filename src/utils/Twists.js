// Every day of the week the daily run has a twist of its own: the same nests and rules, in another mix. It is told on
// the daily page and at the start of the run. change(p) alters the numbers of DifficultyManager.params for one throw.
const raise = (p, key, least) => { p[key] = Math.max(p[key], least); };
// by weekday, Sunday first
export const TWISTS = [
  { id: 'big', name: 'BIG NEST SUNDAY', text: 'Every nest is wider today', change: (p) => { p.nestScale *= 1.28; } },
  { id: 'moving', name: 'MOVING MONDAY', text: 'Most nests swing to and fro', change: (p) => { raise(p, 'moveChance', 0.7); } },
  { id: 'choice', name: 'TWO WAYS TUESDAY', text: 'More harder nests for extra points', change: (p) => { raise(p, 'choiceChance', 0.5); } },
  { id: 'wind', name: 'WINDY WEDNESDAY', text: 'A side wind on most throws', change: (p) => { raise(p, 'windChance', 0.65); raise(p, 'windMax', 200); } },
  { id: 'creature', name: 'THICKET THURSDAY', text: 'Creatures are out and about', change: (p) => { raise(p, 'threatChance', 0.45); } },
  { id: 'gold', name: 'GOLDEN FRIDAY', text: 'Many more golden eggs', change: (p) => { raise(p, 'goldenChance', 0.35); } },
  { id: 'far', name: 'SKY HIGH SATURDAY', text: 'The nests are further apart', change: (p) => { p.gapMin += 50; p.gapMax += 40; } },
];
export const twistOf = (day) => TWISTS[(day + 4) % 7]; // day 0 of the calendar was a Thursday
