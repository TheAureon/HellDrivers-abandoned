// ============================================================================
//  DEMONS  -  every enemy type. Regions pick from this list in their data file.
//
//  hp, speed (m/s), mass (kg: heavier than ~half your car = you bounce off),
//  radius (m), damage (per hit), attackRate (hits per second), souls (reward)
//  behavior: 'melee' | 'ranged' | 'turret' | 'leech'
//  flags: flying, swim (lives in liquid), burns (sets your parts on fire),
//         thorns (hurts you when you ram it), armor (0..1 ramming damage taken),
//         fireImmune, illusion (fake, pops when touched)
//  model: list of shapes (see parts.js for the format). Built at size 1.
// ============================================================================

const EYE = '#ffe040';
export const DEMONS = {
  // ------------------------------------------------------------- Ash Plains
  imp: {
    name: 'Imp', hp: 14, speed: 8.5, mass: 60, radius: 0.55, damage: 4, attackRate: 1.2, souls: 3, behavior: 'melee',
    model: [['box', 0.6, 0.6, 0.5, 0, 0.5, 0, '#c8382a'], ['box', 0.5, 0.4, 0.4, 0, 1.0, 0.05, '#d8483a'],
      ['cone', 0.08, 0.3, 0, -0.17, 1.3, 0, '#2a1a1a'], ['cone', 0.08, 0.3, 0, 0.17, 1.3, 0, '#2a1a1a'],
      ['box', 0.1, 0.08, 0.05, -0.1, 1.05, 0.26, EYE], ['box', 0.1, 0.08, 0.05, 0.1, 1.05, 0.26, EYE],
      ['box', 0.15, 0.3, 0.15, -0.15, 0.12, 0, '#8a2018'], ['box', 0.15, 0.3, 0.15, 0.15, 0.12, 0, '#8a2018']],
  },
  hellhound: {
    name: 'Hellhound', hp: 24, speed: 14, mass: 110, radius: 0.7, damage: 6, attackRate: 1.5, souls: 5, behavior: 'melee',
    model: [['box', 0.6, 0.5, 1.3, 0, 0.7, 0, '#3a2020'], ['box', 0.5, 0.45, 0.5, 0, 0.95, 0.75, '#4a2a2a'], ['box', 0.3, 0.2, 0.3, 0, 0.85, 1.05, '#2a1414'],
      ['box', 0.08, 0.08, 0.05, -0.12, 1.05, 1.0, '#ff4010'], ['box', 0.08, 0.08, 0.05, 0.12, 1.05, 1.0, '#ff4010'],
      ['box', 0.15, 0.45, 0.15, -0.2, 0.22, 0.45, '#2a1414'], ['box', 0.15, 0.45, 0.15, 0.2, 0.22, 0.45, '#2a1414'],
      ['box', 0.15, 0.45, 0.15, -0.2, 0.22, -0.45, '#2a1414'], ['box', 0.15, 0.45, 0.15, 0.2, 0.22, -0.45, '#2a1414'], ['cone', 0.1, 0.5, 0, 0, 1.0, -0.8, '#ff6020', -60, 0, 0]],
  },
  ashbrute: {
    name: 'Ash Brute', hp: 260, speed: 5, mass: 1600, radius: 1.5, damage: 18, attackRate: 0.6, souls: 35, behavior: 'melee', armor: 0.8, scrapDrop: 2,
    model: [['box', 2.0, 1.6, 1.4, 0, 1.6, 0, '#6a5a52'], ['box', 1.0, 0.8, 0.9, 0, 2.7, 0.2, '#7a6a62'], ['box', 0.2, 0.15, 0.05, -0.22, 2.75, 0.66, EYE], ['box', 0.2, 0.15, 0.05, 0.22, 2.75, 0.66, EYE],
      ['box', 0.6, 1.6, 0.6, -1.3, 1.4, 0.2, '#5a4a42'], ['box', 0.6, 1.6, 0.6, 1.3, 1.4, 0.2, '#5a4a42'], ['box', 0.6, 0.9, 0.6, -0.5, 0.45, 0, '#4a3a32'], ['box', 0.6, 0.9, 0.6, 0.5, 0.45, 0, '#4a3a32'],
      ['cone', 0.2, 0.6, 0, -0.4, 3.3, 0.1, '#e8d8c0'], ['cone', 0.2, 0.6, 0, 0.4, 3.3, 0.1, '#e8d8c0']],
  },
  // ------------------------------------------------------------ Lava Rivers
  fireimp: {
    name: 'Fire Imp', hp: 18, speed: 9.5, mass: 60, radius: 0.55, damage: 4, attackRate: 1.2, souls: 4, behavior: 'melee', burns: true, fireImmune: true,
    model: [['box', 0.6, 0.6, 0.5, 0, 0.5, 0, '#ff6a1a'], ['box', 0.5, 0.4, 0.4, 0, 1.0, 0.05, '#ff8a2a'], ['cone', 0.22, 0.5, 0, 0, 1.45, 0, '#ffd040'],
      ['box', 0.1, 0.08, 0.05, -0.1, 1.05, 0.26, '#fff8a0'], ['box', 0.1, 0.08, 0.05, 0.1, 1.05, 0.26, '#fff8a0'],
      ['box', 0.15, 0.3, 0.15, -0.15, 0.12, 0, '#a03010'], ['box', 0.15, 0.3, 0.15, 0.15, 0.12, 0, '#a03010']],
  },
  emberbat: {
    name: 'Ember Bat', hp: 10, speed: 12, mass: 20, radius: 0.5, damage: 3, attackRate: 1.5, souls: 3, behavior: 'melee', flying: 3, burns: true, fireImmune: true,
    model: [['box', 0.4, 0.4, 0.5, 0, 0, 0, '#3a1a10'], ['box', 1.4, 0.06, 0.5, 0, 0.1, 0, '#ff5a10'], ['box', 0.08, 0.08, 0.05, -0.08, 0.05, 0.26, '#fff080'], ['box', 0.08, 0.08, 0.05, 0.08, 0.05, 0.26, '#fff080']],
  },
  magmaslug: {
    name: 'Magma Slug', hp: 160, speed: 3.5, mass: 1300, radius: 1.4, damage: 12, attackRate: 0.5, souls: 25, behavior: 'ranged', range: 35, shotDamage: 10, shotRate: 0.6, shotColor: '#ff7020', burns: true, fireImmune: true, armor: 0.7, scrapDrop: 1,
    model: [['box', 1.6, 1.0, 2.6, 0, 0.5, 0, '#4a2a20'], ['box', 1.4, 0.4, 2.4, 0, 1.15, 0, '#ff6a1a'], ['box', 1.0, 0.9, 0.8, 0, 0.9, 1.4, '#5a3428'],
      ['cyl', 0.05, 0.6, 0.05, -0.3, 1.6, 1.5, '#3a1a10'], ['cyl', 0.05, 0.6, 0.05, 0.3, 1.6, 1.5, '#3a1a10'], ['ico', 0.12, 0, 0, -0.3, 1.95, 1.5, EYE], ['ico', 0.12, 0, 0, 0.3, 1.95, 1.5, EYE]],
  },
  // --------------------------------------------------------- Bone Mountains
  skeleton: {
    name: 'Skeleton Grunt', hp: 30, speed: 7, mass: 70, radius: 0.55, damage: 6, attackRate: 1, souls: 5, behavior: 'melee',
    model: [['box', 0.5, 0.7, 0.3, 0, 1.0, 0, '#e8e0c8'], ['box', 0.4, 0.4, 0.4, 0, 1.6, 0, '#f0e8d8'], ['box', 0.1, 0.1, 0.05, -0.09, 1.62, 0.21, '#1a1010'], ['box', 0.1, 0.1, 0.05, 0.09, 1.62, 0.21, '#1a1010'],
      ['box', 0.1, 0.7, 0.1, -0.15, 0.35, 0, '#d8d0b8'], ['box', 0.1, 0.7, 0.1, 0.15, 0.35, 0, '#d8d0b8'], ['box', 0.08, 0.6, 0.08, -0.35, 1.0, 0.1, '#d8d0b8'], ['box', 0.08, 0.6, 0.08, 0.35, 1.0, 0.1, '#d8d0b8']],
  },
  spikeback: {
    name: 'Spikeback', hp: 130, speed: 6, mass: 500, radius: 1.2, damage: 10, attackRate: 0.8, souls: 15, behavior: 'melee', thorns: 22, armor: 0.7,
    model: [['box', 1.4, 0.9, 1.8, 0, 0.7, 0, '#6a5a4a'], ['cone', 0.18, 0.8, 0, -0.4, 1.5, 0.4, '#f0e8d8'], ['cone', 0.18, 0.8, 0, 0.4, 1.5, 0.4, '#f0e8d8'], ['cone', 0.18, 0.8, 0, 0, 1.6, -0.2, '#f0e8d8'],
      ['cone', 0.18, 0.8, 0, -0.4, 1.5, -0.6, '#f0e8d8'], ['cone', 0.18, 0.8, 0, 0.4, 1.5, -0.6, '#f0e8d8'], ['box', 0.8, 0.6, 0.6, 0, 0.7, 1.1, '#5a4a3a'], ['box', 0.12, 0.1, 0.05, -0.2, 0.8, 1.42, EYE], ['box', 0.12, 0.1, 0.05, 0.2, 0.8, 1.42, EYE]],
  },
  bonegolem: {
    name: 'Bone Golem', hp: 650, speed: 4.5, mass: 3800, radius: 2.3, damage: 30, attackRate: 0.5, souls: 70, behavior: 'melee', armor: 0.45, scrapDrop: 3,
    model: [['box', 2.8, 2.2, 1.8, 0, 2.6, 0, '#e0d8c0'], ['box', 1.3, 1.1, 1.2, 0, 4.2, 0.2, '#f0e8d8'], ['box', 0.3, 0.2, 0.05, -0.3, 4.3, 0.82, '#ff3010'], ['box', 0.3, 0.2, 0.05, 0.3, 4.3, 0.82, '#ff3010'],
      ['box', 0.8, 2.6, 0.8, -1.9, 2.2, 0.2, '#d0c8b0'], ['box', 0.8, 2.6, 0.8, 1.9, 2.2, 0.2, '#d0c8b0'], ['box', 0.9, 1.5, 0.9, -0.7, 0.75, 0, '#c8c0a8'], ['box', 0.9, 1.5, 0.9, 0.7, 0.75, 0, '#c8c0a8'],
      ['box', 2.9, 0.3, 0.4, 0, 2.2, 0.8, '#b0a890'], ['box', 2.9, 0.3, 0.4, 0, 2.9, 0.8, '#b0a890']],
  },
  // ----------------------------------------------------- Flooded City
  drowned: {
    name: 'Drowned Commuter', hp: 32, speed: 6, mass: 80, radius: 0.6, damage: 6, attackRate: 1, souls: 6, behavior: 'melee', swim: true,
    model: [['box', 0.6, 0.8, 0.4, 0, 0.6, 0, '#3a6a5a'], ['box', 0.45, 0.45, 0.45, 0, 1.25, 0, '#5a8a6a'], ['box', 0.5, 0.1, 0.3, 0, 1.0, 0.25, '#a03030'],
      ['box', 0.1, 0.1, 0.05, -0.1, 1.3, 0.23, '#e0ff60'], ['box', 0.1, 0.1, 0.05, 0.1, 1.3, 0.23, '#e0ff60'], ['box', 0.3, 0.4, 0.1, 0.4, 0.6, 0, '#3a2a1a']],
  },
  eel: {
    name: 'Sin Eel', hp: 26, speed: 13, mass: 90, radius: 0.6, damage: 5, attackRate: 1.6, souls: 5, behavior: 'melee', swim: true,
    model: [['box', 0.4, 0.4, 2.2, 0, 0.3, 0, '#2a4a6a'], ['box', 0.5, 0.5, 0.6, 0, 0.35, 1.2, '#3a5a7a'], ['cone', 0.1, 0.4, 0, 0, 0.7, 0, '#6aa0c0'], ['box', 0.1, 0.1, 0.05, -0.15, 0.45, 1.5, '#ff4040'], ['box', 0.1, 0.1, 0.05, 0.15, 0.45, 1.5, '#ff4040']],
  },
  lurker: {
    name: 'Canal Lurker', hp: 320, speed: 4, mass: 2200, radius: 2.0, damage: 16, attackRate: 0.6, souls: 40, behavior: 'ranged', range: 40, shotDamage: 12, shotRate: 0.7, shotColor: '#60e0a0', swim: true, armor: 0.7, scrapDrop: 2,
    model: [['ico', 1.6, 0, 0, 0, 0.6, 0, '#2a5a4a'], ['ico', 0.4, 0, 0, -0.6, 1.5, 0.9, '#e0ff60'], ['ico', 0.3, 0, 0, 0.6, 1.4, 0.9, '#e0ff60'], ['box', 1.4, 0.3, 0.3, 0, 0.6, 1.5, '#1a2a2a']],
  },
  // --------------------------------------------------------- Blood Swamp
  leech: {
    name: 'Bog Leech', hp: 22, speed: 8, mass: 50, radius: 0.55, damage: 2, attackRate: 2, souls: 5, behavior: 'leech', swim: true,
    model: [['box', 0.5, 0.4, 1.0, 0, 0.25, 0, '#5a1018'], ['box', 0.42, 0.34, 0.3, 0, 0.25, 0.6, '#8a2028'], ['box', 0.3, 0.3, 0.1, 0, 0.25, 0.78, '#2a0808']],
  },
  bogtroll: {
    name: 'Bog Troll', hp: 380, speed: 4.5, mass: 2300, radius: 1.8, damage: 20, attackRate: 0.6, souls: 45, behavior: 'melee', armor: 0.65, scrapDrop: 2,
    model: [['box', 2.2, 2.0, 1.6, 0, 1.8, 0, '#4a5a2a'], ['box', 1.1, 0.8, 1.0, 0, 3.1, 0.3, '#5a6a3a'], ['box', 0.2, 0.15, 0.05, -0.25, 3.2, 0.82, '#ff4040'], ['box', 0.2, 0.15, 0.05, 0.25, 3.2, 0.82, '#ff4040'],
      ['box', 0.7, 2.2, 0.7, -1.4, 1.5, 0.3, '#3a4a20'], ['box', 0.7, 2.2, 0.7, 1.4, 1.5, 0.3, '#3a4a20'], ['box', 0.8, 0.9, 0.8, -0.5, 0.45, 0, '#3a4a20'], ['box', 0.8, 0.9, 0.8, 0.5, 0.45, 0, '#3a4a20'], ['box', 1.6, 0.2, 0.2, 0, 2.7, 0.85, '#e8e0c8']],
  },
  mosquito: {
    name: 'Hellsquito', hp: 12, speed: 12, mass: 15, radius: 0.5, damage: 3, attackRate: 1.5, souls: 4, behavior: 'ranged', range: 22, shotDamage: 4, shotRate: 0.8, shotColor: '#ff2040', flying: 3.5,
    model: [['box', 0.3, 0.3, 0.8, 0, 0, 0, '#3a2a1a'], ['box', 0.9, 0.04, 0.4, 0, 0.18, 0, '#c0c0c0'], ['cone', 0.04, 0.5, 0, 0, -0.05, 0.6, '#1a1010', 90, 0, 0], ['ico', 0.2, 0, 0, 0, 0, -0.5, '#a01020']],
  },
  // ------------------------------------------------------------ Ice Hell
  frostimp: {
    name: 'Frost Imp', hp: 24, speed: 11, mass: 60, radius: 0.55, damage: 5, attackRate: 1.2, souls: 5, behavior: 'melee',
    model: [['box', 0.6, 0.6, 0.5, 0, 0.5, 0, '#60a0d0'], ['box', 0.5, 0.4, 0.4, 0, 1.0, 0.05, '#80c0e8'], ['cone', 0.1, 0.4, 0, -0.17, 1.35, 0, '#e0f8ff'], ['cone', 0.1, 0.4, 0, 0.17, 1.35, 0, '#e0f8ff'],
      ['box', 0.1, 0.08, 0.05, -0.1, 1.05, 0.26, '#ffffff'], ['box', 0.1, 0.08, 0.05, 0.1, 1.05, 0.26, '#ffffff'], ['box', 0.15, 0.3, 0.15, -0.15, 0.12, 0, '#4a80b0'], ['box', 0.15, 0.3, 0.15, 0.15, 0.12, 0, '#4a80b0']],
  },
  icewraith: {
    name: 'Ice Wraith', hp: 45, speed: 9, mass: 40, radius: 0.7, damage: 6, attackRate: 1, souls: 8, behavior: 'ranged', range: 34, shotDamage: 9, shotRate: 0.7, shotColor: '#c0f0ff', flying: 3,
    model: [['cone', 0.6, 1.8, 0, 0, 0, 0, '#c0e8ff', 180, 0, 0], ['ico', 0.4, 0, 0, 0, 0.9, 0, '#e0f8ff'], ['box', 0.12, 0.1, 0.05, -0.13, 0.95, 0.36, '#2040ff'], ['box', 0.12, 0.1, 0.05, 0.13, 0.95, 0.36, '#2040ff']],
  },
  yeti: {
    name: 'Yeti of Sin', hp: 450, speed: 6, mass: 2600, radius: 1.8, damage: 24, attackRate: 0.6, souls: 55, behavior: 'melee', armor: 0.6, scrapDrop: 2,
    model: [['box', 2.0, 2.2, 1.5, 0, 2.0, 0, '#e8f0f8'], ['box', 1.0, 0.9, 0.9, 0, 3.4, 0.2, '#f0f8ff'], ['box', 0.6, 0.3, 0.1, 0, 3.3, 0.66, '#4a6a8a'], ['box', 0.15, 0.12, 0.05, -0.22, 3.55, 0.66, '#ff2020'], ['box', 0.15, 0.12, 0.05, 0.22, 3.55, 0.66, '#ff2020'],
      ['box', 0.7, 2.4, 0.7, -1.3, 1.8, 0.2, '#d8e8f0'], ['box', 0.7, 2.4, 0.7, 1.3, 1.8, 0.2, '#d8e8f0'], ['box', 0.8, 1.0, 0.8, -0.5, 0.5, 0, '#c8d8e8'], ['box', 0.8, 1.0, 0.8, 0.5, 0.5, 0, '#c8d8e8']],
  },
  // --------------------------------------------------------- Iron Foundry
  turret: {
    name: 'Demon Turret', hp: 140, speed: 0, mass: 99999, radius: 1.2, damage: 0, attackRate: 0, souls: 20, behavior: 'turret', range: 55, shotDamage: 11, shotRate: 1.1, shotColor: '#ffb020', armor: 0.5, scrapDrop: 2,
    model: [['box', 1.8, 1.0, 1.8, 0, 0.5, 0, '#3a3a40'], ['box', 1.2, 0.8, 1.2, 0, 1.4, 0, '#6a2a20'], ['box', 0.3, 0.3, 1.4, -0.25, 1.4, 0.9, '#2a2a2a'], ['box', 0.3, 0.3, 1.4, 0.25, 1.4, 0.9, '#2a2a2a'], ['box', 0.5, 0.15, 0.05, 0, 1.6, 0.62, '#ff3010']],
  },
  drone: {
    name: 'Brimstone Drone', hp: 30, speed: 10, mass: 30, radius: 0.6, damage: 4, attackRate: 1, souls: 6, behavior: 'ranged', range: 30, shotDamage: 6, shotRate: 0.9, shotColor: '#ffb020', flying: 4,
    model: [['box', 0.8, 0.3, 0.8, 0, 0, 0, '#4a4a50'], ['box', 1.6, 0.06, 0.14, 0, 0.2, 0, '#9a9aa0'], ['box', 0.14, 0.06, 1.6, 0, 0.2, 0, '#9a9aa0'], ['ico', 0.2, 0, 0, 0, -0.2, 0.2, '#ff3010']],
  },
  furnacebrute: {
    name: 'Furnace Brute', hp: 480, speed: 4.5, mass: 2800, radius: 1.8, damage: 22, attackRate: 0.6, souls: 55, behavior: 'melee', burns: true, armor: 0.5, fireImmune: true, scrapDrop: 3,
    model: [['box', 2.2, 2.2, 1.8, 0, 2.0, 0, '#4a4a50'], ['box', 1.2, 0.8, 0.1, 0, 2.0, 0.92, '#ff6a10'], ['box', 1.0, 0.8, 1.0, 0, 3.5, 0, '#5a5a60'], ['cyl', 0.25, 1.2, 0.25, 0.5, 3.8, -0.4, '#2a2a2a'],
      ['box', 0.7, 2.0, 0.7, -1.5, 1.8, 0, '#3a3a40'], ['box', 0.7, 2.0, 0.7, 1.5, 1.8, 0, '#3a3a40'], ['box', 0.8, 0.9, 0.8, -0.5, 0.45, 0, '#2a2a30'], ['box', 0.8, 0.9, 0.8, 0.5, 0.45, 0, '#2a2a30']],
  },
  // ------------------------------------------------------ Screaming Canyon
  screamer: {
    name: 'Screamer', hp: 22, speed: 15, mass: 30, radius: 0.6, damage: 5, attackRate: 1.5, souls: 5, behavior: 'melee', flying: 2.5,
    model: [['ico', 0.4, 0, 0, 0, 0, 0, '#8a6a8a'], ['box', 0.3, 0.3, 0.1, 0, -0.05, 0.36, '#1a0a1a'], ['box', 1.6, 0.05, 0.5, 0, 0.1, -0.1, '#5a3a5a'], ['box', 0.1, 0.1, 0.05, -0.15, 0.15, 0.35, '#ffffff'], ['box', 0.1, 0.1, 0.05, 0.15, 0.15, 0.35, '#ffffff']],
  },
  harpy: {
    name: 'Harpy', hp: 50, speed: 11, mass: 60, radius: 0.8, damage: 6, attackRate: 1, souls: 9, behavior: 'ranged', range: 32, shotDamage: 8, shotRate: 0.8, shotColor: '#ff80ff', flying: 5,
    model: [['box', 0.6, 0.9, 0.5, 0, 0, 0, '#9a5a3a'], ['box', 0.45, 0.45, 0.45, 0, 0.7, 0.05, '#e0b090'], ['box', 2.4, 0.06, 0.7, 0, 0.3, -0.1, '#5a2a2a'], ['box', 0.1, 0.1, 0.05, -0.1, 0.75, 0.3, '#ff2020'], ['box', 0.1, 0.1, 0.05, 0.1, 0.75, 0.3, '#ff2020']],
  },
  rockhound: {
    name: 'Rock Hound', hp: 60, speed: 12, mass: 260, radius: 0.85, damage: 8, attackRate: 1.2, souls: 9, behavior: 'melee', thorns: 12, armor: 0.8,
    model: [['box', 0.8, 0.7, 1.5, 0, 0.75, 0, '#7a5a4a'], ['box', 0.6, 0.55, 0.6, 0, 1.0, 0.9, '#8a6a5a'], ['cone', 0.14, 0.5, 0, 0, 1.3, -0.2, '#c0a080'], ['cone', 0.14, 0.5, 0, 0, 1.3, 0.3, '#c0a080'],
      ['box', 0.2, 0.5, 0.2, -0.25, 0.25, 0.5, '#5a3a2a'], ['box', 0.2, 0.5, 0.2, 0.25, 0.25, 0.5, '#5a3a2a'], ['box', 0.2, 0.5, 0.2, -0.25, 0.25, -0.5, '#5a3a2a'], ['box', 0.2, 0.5, 0.2, 0.25, 0.25, -0.5, '#5a3a2a']],
  },
  // --------------------------------------------------------- Mirror Wastes
  shardling: {
    name: 'Shardling', hp: 36, speed: 10, mass: 120, radius: 0.7, damage: 6, attackRate: 1.2, souls: 7, behavior: 'melee', thorns: 8,
    model: [['cone', 0.5, 1.4, 0, 0, 0.7, 0, '#c0e0ff'], ['cone', 0.3, 1.0, 0, 0.3, 0.6, 0.1, '#e0c0ff', 0, 0, -25], ['cone', 0.3, 1.0, 0, -0.3, 0.6, 0.1, '#a0ffff', 0, 0, 25], ['box', 0.1, 0.1, 0.05, 0, 0.8, 0.32, '#ff00ff']],
  },
  mirrorimp: {
    name: 'Mirror Imp', hp: 16, speed: 10, mass: 60, radius: 0.55, damage: 5, attackRate: 1.2, souls: 4, behavior: 'melee', illusionChance: 0.5,
    model: [['box', 0.6, 0.6, 0.5, 0, 0.5, 0, '#d0d8f0'], ['box', 0.5, 0.4, 0.4, 0, 1.0, 0.05, '#e8f0ff'], ['cone', 0.08, 0.3, 0, -0.17, 1.3, 0, '#8080ff'], ['cone', 0.08, 0.3, 0, 0.17, 1.3, 0, '#8080ff'],
      ['box', 0.1, 0.08, 0.05, -0.1, 1.05, 0.26, '#ff40ff'], ['box', 0.1, 0.08, 0.05, 0.1, 1.05, 0.26, '#ff40ff'], ['box', 0.15, 0.3, 0.15, -0.15, 0.12, 0, '#a0a8c0'], ['box', 0.15, 0.3, 0.15, 0.15, 0.12, 0, '#a0a8c0']],
  },
  prism: {
    name: 'Prism Ghost', hp: 70, speed: 7, mass: 50, radius: 0.9, damage: 6, attackRate: 1, souls: 12, behavior: 'ranged', range: 38, shotDamage: 11, shotRate: 0.7, shotColor: '#ff60ff', flying: 3,
    model: [['ico', 0.7, 0, 0, 0, 0, 0, '#e0c0ff'], ['cone', 0.5, 1.2, 0, 0, -0.9, 0, '#c0a0ff', 180, 0, 0], ['box', 0.14, 0.12, 0.05, -0.18, 0.1, 0.64, '#000000'], ['box', 0.14, 0.12, 0.05, 0.18, 0.1, 0.64, '#000000']],
  },
  // ----------------------------------------------------------- The Throne
  cultist: {
    name: 'Cultist', hp: 40, speed: 7, mass: 80, radius: 0.6, damage: 5, attackRate: 1, souls: 8, behavior: 'ranged', range: 30, shotDamage: 8, shotRate: 0.8, shotColor: '#ff3030',
    model: [['cone', 0.5, 1.6, 0, 0, 0.8, 0, '#3a0a0a'], ['cone', 0.25, 0.6, 0, 0, 1.75, 0, '#5a1010'], ['box', 0.2, 0.06, 0.05, 0, 1.55, 0.2, '#ffcc00']],
  },
  hellknight: {
    name: 'Hell Knight', hp: 520, speed: 6, mass: 2600, radius: 1.6, damage: 26, attackRate: 0.7, souls: 70, behavior: 'melee', armor: 0.45, thorns: 10, scrapDrop: 3,
    model: [['box', 1.8, 2.2, 1.2, 0, 2.2, 0, '#2a2a30'], ['box', 0.9, 0.9, 0.9, 0, 3.7, 0, '#3a3a40'], ['box', 0.6, 0.1, 0.05, 0, 3.75, 0.47, '#ff3010'],
      ['cone', 0.15, 0.8, 0, -0.35, 4.4, 0, '#8a1010'], ['cone', 0.15, 0.8, 0, 0.35, 4.4, 0, '#8a1010'], ['box', 0.2, 3.0, 0.2, 1.3, 2.2, 0.6, '#c0c0c8'],
      ['box', 0.6, 2.0, 0.6, -1.2, 2.0, 0, '#2a2a30'], ['box', 0.7, 1.1, 0.7, -0.45, 0.55, 0, '#1a1a20'], ['box', 0.7, 1.1, 0.7, 0.45, 0.55, 0, '#1a1a20']],
  },
};
