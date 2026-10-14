// Region data. See README "Adding a region" for what each field does.
export default {
  id: 'ash', order: 1, cell: [0, 0],
  name: 'Ash Plains',
  tagline: 'Flat, fast, and full of things to run over.',
  palette: { ground: '#6e5d55', ground2: '#5c4c46', road: '#2f2725', rock: '#3d322e', sky: '#5a2418', fog: '#6a3020', accent: '#ff8a3a', prop: '#2a2220' },
  terrain: {
    base: 0, hills: { amp: 4, scale: 140 }, bumps: { amp: 0.5, scale: 16 },
    surface: 'ash',
    road: { width: 16, flatten: 1 },
  },
  start: [0.12, 0.5],            // where a new game begins (fraction of the region square)
  props: [
    { kind: 'rock', count: 70, size: [1.5, 4] },
    { kind: 'deadtree', count: 60 },
    { kind: 'bones', count: 40 },
    { kind: 'wreck', count: 14 },
  ],
  demons: [{ type: 'imp', weight: 10 }, { type: 'hellhound', weight: 3 }, { type: 'ashbrute', weight: 0.6 }],
  density: 1.2,
  nests: 3,
  gate: { hint: 'Anything with wheels will do. Practice your splatting.', needs: [] },
  boss: 'gorgo', bossAt: 0.86,
  shops: [
    { id: 'ash-shop', at: 0.08, name: "Gorvak's Discount Chassis", keeper: { name: 'Gorvak', color: '#c8382a' },
      lines: ['Welcome to Hell! Can\'t get out of your car? Child lock, huh. Happens to everyone.', 'I sit in the middle of the road because rent is cheaper here.', 'Bolt anything onto anything. That\'s the Hell way.'] },
    { id: 'ash-shop2', at: 0.6, name: 'Pit Stop of the Damned', keeper: { name: 'Mildred', color: '#8a6a9a' },
      lines: ['Honk if you need anything, dear. Honk twice if you need everything.', 'You look like you\'ve been splatting. Good for you.'] },
  ],
  quests: [
    { id: 'ash-1', at: 0.33, giver: { name: 'Doug, a Damned Soul', color: '#8a8a7a' },
      intro: 'Hey! You in the car! Those imps keep stealing my chair. Splat 25 of them and I\'ll give you this big plate I found.',
      objective: { type: 'splat', count: 25 },
      progressLine: 'Still splatting? Use your bumper, buddy.',
      done: 'You did it! Here\'s the Battering Ram Plate. I was using it as a table.',
      reward: { souls: 300, unlock: ['ram'], parts: { ram: 1 } } },
  ],
};
