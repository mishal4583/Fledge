// Every world has its own egg thief, with his own trick. His pictures are <id>_fly, _lunge, _hit, _win and _head.
//   tall: how big he is drawn         holder: what he keeps a stolen egg in, and where that is (from his middle)
//   mouth: how far down his picture the thing he throws comes from (0 = top)
//   patience: boss: seconds an egg may sit before he snatches it (none = something else does the hurrying)
//   edge: how far from the side of the column he keeps in the fight (wide ones stand further out)
//   seat: what holds him up in the fight (a picture that repeats downwards); flow: how fast that runs
//   small: what he turns into when he is beaten (the last one is only lonely)
//   lift: how much higher than his throw he sits in the fight
const VILLAINS = [
  { id: 'pinch', name: 'PINCH', tall: 262, holder: 'cage', at: [0, 170], mouth: 0.126, patience: 4.6, after: 'PINCH IS AFTER YOU!' },
  { id: 'gulp', name: 'GULP', tall: 190, edge: 52, holder: 'bubble', at: [0, -140], mouth: 0.4, seat: 'spout', after: 'GULP RIDES THE WATER!' },
  { id: 'dusty', name: 'DUSTY', tall: 232, edge: 66, holder: 'cage', at: [0, -158], mouth: 0.36, seat: 'sand', patience: 4.6, after: 'DUSTY RACES AFTER YOU!' },
  { id: 'grumble', name: 'GRUMBLE', tall: 226, edge: 58, lift: 70, holder: 'cage', at: [0, -156], mouth: 0.3, seat: 'icefall', flow: 0, patience: 5, after: 'GRUMBLE IS AFTER YOU!' },
  { id: 'sizzle', name: 'SIZZLE', tall: 204, edge: 66, holder: 'cage', at: [0, -146], mouth: 0.24, seat: 'lavajet', after: 'SIZZLE RIDES THE LAVA!' },
  { id: 'snatch', name: 'SNATCH', tall: 190, edge: 70, holder: 'cage', at: [0, 142], mouth: 0.3, patience: 4.4, after: 'SNATCH IS AFTER YOU!' },
  { id: 'rumble', name: 'RUMBLE', tall: 218, edge: 68, holder: 'cage', at: [0, 156], mouth: 0.3, patience: 4.6, after: 'RUMBLE IS AFTER YOU!' },
  { id: 'murk', name: 'MURK', tall: 226, edge: 66, holder: 'cage', at: [0, 158], mouth: 0.4, patience: 5, small: 'murk_small', after: 'MURK PUTS OUT THE LIGHTS!' },
];

export const villainOf = (world) => VILLAINS[world];
