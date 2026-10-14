export default {
  id: 'ice', order: 6, cell: [4, 1],
  name: 'Ice Hell',
  tagline: 'Hell froze over. Drive accordingly.',
  palette: { ground: '#c8dce8', ground2: '#a8c4d8', road: '#7a9ab0', rock: '#e8f4ff', sky: '#4a6a8a', fog: '#8aa8c0', accent: '#c0f0ff', prop: '#e0f0ff' },
  terrain: {
    base: 1, hills: { amp: 6, scale: 130 }, bumps: { amp: 0.4, scale: 20 },
    surface: 'ice',
    road: { width: 20, flatten: 1 },
  },
  props: [
    { kind: 'icespike', count: 90 },
    { kind: 'rock', count: 30, size: [2, 4], color: 'rock' },
  ],
  demons: [{ type: 'frostimp', weight: 10 }, { type: 'icewraith', weight: 3 }, { type: 'yeti', weight: 0.8 }],
  density: 1.1,
  nests: 4,
  gate: { hint: 'Zero traction. Snow Chains or tank tracks will stop you sliding into the next century.', needs: [{ stat: 'iceGrip', min: 0.5, label: 'Snow Chains ×2 or tracks' }] },
  boss: 'frostbite', bossAt: 0.86,
  shops: [
    { id: 'ice-shop', at: 0.08, name: 'Brrrnard\'s Chill Garage', keeper: { name: 'Brrrnard', color: '#80c0e8' },
      lines: ['Hell froze over! Turns out it happened because someone said "when Hell freezes over". Thanks a lot.', 'Chains. Get chains. Trust me.'] },
    { id: 'ice-shop2', at: 0.6, name: 'Frosty Parts', keeper: { name: 'Sleet', color: '#c0e8ff' },
      lines: ['Slide in any time. Literally. You will slide in.'] },
  ],
  quests: [
    { id: 'ice-1', at: 0.35, giver: { name: 'Penguin From Hell', color: '#202028' },
      intro: 'Squawk. The nests here make the imps. The imps steal my fish. Destroy all the nests. Squawk.',
      objective: { type: 'nests' },
      progressLine: 'Squawk. (still nests)',
      done: 'Squawk! (here is money)',
      reward: { souls: 4000, parts: { jumpjet: 2 } } },
  ],
};
