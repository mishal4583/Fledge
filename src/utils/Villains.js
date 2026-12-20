// Every world has its own egg thief, with his own trick. His pictures are <id>_fly, _lunge, _hit, _win and _head.
//   tall: how big he is drawn         holder: what he keeps a stolen egg in, and where that is (from his middle)
//   mouth: how far down his picture the thing he throws comes from (0 = top)
//   patience: boss: seconds an egg may sit before he snatches it (none = something else does the hurrying)
//   edge: how far from the side of the column he keeps in the fight (wide ones stand further out)
//   seat: what holds him up in the fight (a picture that repeats downwards)
const VILLAINS = [
  { id: 'pinch', name: 'PINCH', tall: 262, holder: 'cage', at: [0, 170], mouth: 0.126, patience: 4.6, after: 'PINCH IS AFTER YOU!' },
  { id: 'gulp', name: 'GULP', tall: 190, edge: 52, holder: 'bubble', at: [0, -140], mouth: 0.4, seat: 'spout', after: 'GULP RIDES THE WATER!' },
];

// Worlds whose own villain is still to come have none of his levels, so this is only asked for where he is.
export const villainOf = (world) => VILLAINS[world] ?? VILLAINS[0];
