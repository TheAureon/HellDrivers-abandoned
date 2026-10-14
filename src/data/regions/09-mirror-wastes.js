export default {
  id: 'mirror', order: 9, cell: [1, 1],
  name: 'Mirror Wastes',
  tagline: 'Everything is backwards. Even you. Especially you.',
  palette: { ground: '#b8b0d8', ground2: '#a098c8', road: '#6a6098', rock: '#e0e8ff', sky: '#2a2050', fog: '#5a4a8a', accent: '#ff60ff', prop: '#c0d0ff' },
  terrain: {
    base: 2, hills: { amp: 5, scale: 90 }, bumps: { amp: 0.4, scale: 10 },
    ridges: { amp: 6, scale: 50 },
    surface: 'glass',
    road: { width: 16, flatten: 1 },
  },
  rules: { mirrorFlip: { every: 9, duration: 5 }, gravity: 0.7 },
  props: [
    { kind: 'crystal', count: 100 },
    { kind: 'pillar', count: 20 },
  ],
  demons: [{ type: 'mirrorimp', weight: 10 }, { type: 'shardling', weight: 4 }, { type: 'prism', weight: 2 }],
  density: 1.2,
  nests: 4,
  gate: { hint: 'Reality flips every few seconds and gravity is light. A Gyro of Clarity keeps your screen the right way round.', needs: [{ stat: 'clarity', min: 1, label: 'Gyro of Clarity' }] },
  boss: 'evilcar', bossAt: 0.86,
  shops: [
    { id: 'mirror-shop', at: 0.08, name: 'pohS ƎHT', keeper: { name: 'Yrag', color: '#c0c0ff' },
      lines: ['!emoclew ...I mean, welcome!', 'The gyro stops the flipping. The flipping is very bad. Or very good. I can\'t tell anymore.'] },
  ],
  quests: [
    { id: 'mirror-1', at: 0.35, giver: { name: 'Your Reflection', color: '#c0b0ff' },
      intro: 'I\'m you, but on foot. Isn\'t that sad? Splat 60 demons so at least ONE of us has fun.',
      objective: { type: 'splat', count: 60 },
      progressLine: 'Keep going. I\'ll just stand here. Walking. Like a loser.',
      done: 'Fine, you win. Take my savings. I don\'t need money, I can walk to places.',
      reward: { souls: 10000, parts: { railgun: 1 } } },
  ],
};
