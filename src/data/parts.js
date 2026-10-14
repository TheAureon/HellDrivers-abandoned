// ============================================================================
//  PARTS  -  everything you can bolt onto your vehicle.
//
//  price  : cost in Souls at a shop
//  mass   : kilograms (heavier = slower and clumsier)
//  hp     : how much punishment before it falls off
//  scrap  : scrap needed to rebuild it in Repair Mode
//  unlock : 'start', or 'boss:<regionId>' / 'quest:<questId>'
//  stats  : extra effects (power, heatResist, buoyancy, hover, boost, jump, grip...)
//
//  Models are lists of simple shapes:
//  [shape, sizeX, sizeY, sizeZ, posX, posY, posZ, color, rotX, rotY, rotZ]
//  shapes: 'box', 'cyl' (radiusTop, height, radiusBottom), 'cone' (radius, height), 'ico' (radius)
// ============================================================================

export const PART_CATEGORIES = [
  { id: 'weapon', name: 'Guns' },
  { id: 'melee', name: 'Ramming' },
  { id: 'armor', name: 'Armor' },
  { id: 'mobility', name: 'Mobility' },
  { id: 'fun', name: 'Nonsense' },
];

export const PARTS = {
  // ---------------------------------------------------------------- GUNS --
  mg: {
    name: 'Rusty Machine Gun', category: 'weapon', price: 90, mass: 45, hp: 40, scrap: 3, unlock: 'start',
    desc: 'Found in a ditch. Still works. Mostly.',
    weapon: { kind: 'bullet', damage: 7, rate: 9, speed: 150, spread: 0.025, range: 130, color: '#ffd27a', sound: 'mg' },
    model: 'mg',
  },
  scatter: {
    name: 'Pew-Pew Scattergun', category: 'weapon', price: 320, mass: 70, hp: 50, scrap: 4, unlock: 'boss:ash',
    desc: 'Aims itself. Sort of. In a cone.',
    weapon: { kind: 'bullet', damage: 6, pellets: 7, rate: 1.6, speed: 120, spread: 0.11, range: 60, color: '#ffb35a', sound: 'shotgun' },
    model: 'scatter',
  },
  flamer: {
    name: 'Barbecue Flamethrower', category: 'weapon', price: 600, mass: 80, hp: 55, scrap: 5, unlock: 'quest:lava-1',
    desc: 'For demons who like it extra crispy. Fire demons are unimpressed.',
    weapon: { kind: 'flame', damage: 2.4, rate: 18, range: 17, spread: 0.32, color: '#ff8a20', sound: 'flame', burn: true },
    model: 'flamer',
  },
  cannon: {
    name: 'Hellfire Cannon', category: 'weapon', price: 850, mass: 220, hp: 100, scrap: 8, unlock: 'boss:lava',
    desc: 'Heavy. Loud. Correct.',
    weapon: { kind: 'shell', damage: 75, splash: 5, rate: 0.8, speed: 85, spread: 0.01, range: 180, color: '#ffe08a', sound: 'cannon' },
    model: 'cannon',
  },
  rockets: {
    name: 'Doom Rocket Pod', category: 'weapon', price: 1150, mass: 120, hp: 65, scrap: 7, unlock: 'boss:bone',
    desc: 'Six rockets. Zero instructions.',
    weapon: { kind: 'rocket', damage: 40, splash: 5.5, rate: 2.2, speed: 60, spread: 0.05, range: 170, color: '#ff6a3a', sound: 'rocket' },
    model: 'rockets',
  },
  tesla: {
    name: 'Tesla Coil of Questionable Safety', category: 'weapon', price: 1500, mass: 150, hp: 70, scrap: 8, unlock: 'boss:swamp',
    desc: 'Zaps up to 5 demons at once. Do not lick.',
    weapon: { kind: 'tesla', damage: 32, rate: 1.4, range: 34, chains: 5, color: '#8ae0ff', sound: 'tesla' },
    model: 'tesla',
  },
  holygun: {
    name: 'Holy Water Gatling', category: 'weapon', price: 2200, mass: 160, hp: 80, scrap: 9, unlock: 'boss:ice',
    desc: 'Blessed by a priest who was very confused.',
    weapon: { kind: 'bullet', damage: 11, rate: 16, speed: 170, spread: 0.03, range: 150, color: '#aaf0ff', sound: 'mg' },
    model: 'holygun',
  },
  railgun: {
    name: 'Sinbuster Railgun', category: 'weapon', price: 3200, mass: 260, hp: 90, scrap: 12, unlock: 'boss:foundry',
    desc: 'Goes through demons. And the demons behind those demons.',
    weapon: { kind: 'rail', damage: 170, rate: 0.55, range: 260, color: '#d07aff', sound: 'rail' },
    model: 'railgun',
  },

  // ------------------------------------------------------------- RAMMING --
  spikes: {
    name: 'Rusty Spikes', category: 'melee', price: 35, mass: 25, hp: 45, scrap: 2, unlock: 'start',
    desc: 'Pointy end goes toward the demon.',
    melee: 1.7, model: 'spikes', directional: true,
  },
  ram: {
    name: 'Battering Ram Plate', category: 'melee', price: 240, mass: 140, hp: 180, scrap: 5, unlock: 'quest:ash-1',
    desc: 'A big flat plate of "excuse me".',
    melee: 2.2, model: 'ram', directional: true,
  },
  saw: {
    name: 'Buzzsaw', category: 'melee', price: 550, mass: 70, hp: 70, scrap: 5, unlock: 'boss:lava',
    desc: 'Grinds anything that touches it, even when you are parked.',
    melee: 1.5, sawDps: 45, model: 'saw', directional: true,
  },
  plow: {
    name: 'Demon Plow', category: 'melee', price: 780, mass: 210, hp: 260, scrap: 7, unlock: 'boss:bone',
    desc: 'Lets you shove demons much bigger than your car.',
    melee: 2.8, stats: { plow: 1 }, model: 'plow', directional: true,
  },

  // --------------------------------------------------------------- ARMOR --
  plate: {
    name: 'Scrap Plate', category: 'armor', price: 25, mass: 60, hp: 100, scrap: 2, unlock: 'start',
    desc: 'A car door. From a different car.',
    model: 'plate',
  },
  steel: {
    name: 'Steel Plate', category: 'armor', price: 200, mass: 110, hp: 240, scrap: 4, unlock: 'boss:ash',
    desc: 'Actual armor. Imagine that.',
    model: 'steel',
  },
  heatshield: {
    name: 'Heat Shield', category: 'armor', price: 260, mass: 70, hp: 120, scrap: 4, unlock: 'boss:ash',
    desc: 'Each one makes lava hurt less. Bolt on several. Lava still hurts a bit.',
    stats: { heatResist: 1 }, model: 'heatshield',
  },
  blessed: {
    name: 'Blessed Armor', category: 'armor', price: 1400, mass: 140, hp: 520, scrap: 9, unlock: 'boss:canyon',
    desc: 'Glows faintly. Demons find it rude.',
    model: 'blessed',
  },

  // ------------------------------------------------------------ MOBILITY --
  engine: {
    name: 'Big Dumb V8', category: 'mobility', price: 220, mass: 150, hp: 80, scrap: 5, unlock: 'start',
    desc: '+110 horsepower. Carry more stuff, go uphill.',
    stats: { power: 110 }, model: 'engine',
  },
  turbine: {
    name: 'Infernal Turbine', category: 'mobility', price: 1300, mass: 200, hp: 100, scrap: 8, unlock: 'boss:bone',
    desc: '+330 horsepower. Screams constantly.',
    stats: { power: 330 }, model: 'turbine',
  },
  booster: {
    name: 'Rocket Booster', category: 'mobility', price: 420, mass: 60, hp: 50, scrap: 4, unlock: 'boss:ash',
    desc: 'Hold SHIFT to go much faster. More boosters = more push.',
    stats: { boost: 1 }, model: 'booster', directional: true,
  },
  pontoon: {
    name: 'Inflatable Duck Pontoon', category: 'mobility', price: 320, mass: 40, hp: 40, scrap: 3, unlock: 'boss:bone',
    desc: 'Floats 600 kg. Enough ducks and your car becomes a boat.',
    stats: { buoyancy: 600 }, model: 'pontoon',
  },
  hover: {
    name: 'Hover Fan', category: 'mobility', price: 850, mass: 90, hp: 50, scrap: 6, unlock: 'boss:flood',
    desc: 'Lifts 700 kg over lava, water and swamp. Slippery.',
    stats: { hover: 700 }, model: 'hover',
  },
  chains: {
    name: 'Snow Chains', category: 'mobility', price: 280, mass: 40, hp: 60, scrap: 3, unlock: 'boss:swamp',
    desc: 'Grip on ice. Each set helps more.',
    stats: { iceGrip: 0.3 }, model: 'chains',
  },
  jumpjet: {
    name: 'Jump Jets', category: 'mobility', price: 600, mass: 70, hp: 50, scrap: 5, unlock: 'boss:ice',
    desc: 'Press E to hop. Heavier cars need more jets.',
    stats: { jump: 1 }, model: 'jumpjet',
  },
  gyro: {
    name: 'Gyro of Clarity', category: 'mobility', price: 750, mass: 50, hp: 50, scrap: 5, unlock: 'boss:canyon',
    desc: 'Stops the Mirror Wastes from flipping your world.',
    stats: { clarity: 1 }, model: 'gyro',
  },
  magnet: {
    name: 'Scrap Magnet', category: 'mobility', price: 380, mass: 50, hp: 50, scrap: 4, unlock: 'boss:lava',
    desc: 'Pulls scrap from much further away.',
    stats: { magnet: 12 }, model: 'magnet',
  },

  // ------------------------------------------------------------ NONSENSE --
  skull: {
    name: 'Skull Hood Ornament', category: 'fun', price: 140, mass: 10, hp: 30, scrap: 2, unlock: 'start',
    desc: '+10% Souls from every kill. Do not ask whose skull.',
    stats: { soulBonus: 0.1 }, model: 'skull', directional: true,
  },
  dice: {
    name: 'Fuzzy Dice', category: 'fun', price: 66, mass: 2, hp: 15, scrap: 1, unlock: 'start',
    desc: 'Does nothing. Looks incredible.',
    model: 'dice',
  },
  horn: {
    name: 'Horn of Jericho', category: 'fun', price: 480, mass: 30, hp: 40, scrap: 3, unlock: 'quest:flood-1',
    desc: 'Your honk now stuns and hurts nearby demons.',
    stats: { hornBlast: 1 }, model: 'horn', directional: true,
  },
  flag: {
    name: 'Victory Flag', category: 'fun', price: 100, mass: 5, hp: 15, scrap: 1, unlock: 'boss:ash',
    desc: 'Claim things. Look taller.',
    model: 'flag',
  },
};

// ============================================================================
//  CHASSIS  -  the base of your vehicle. This is the car-to-tank upgrade path.
//  size: [width, height, length] in building blocks
// ============================================================================
export const CHASSIS = {
  rustbucket: {
    name: 'Rust Bucket', tier: 1, kind: 'car', price: 0, unlock: 'start',
    desc: 'Your trusty starter car. The child lock is stuck. Forever.',
    size: [3, 1, 5], mass: 700, power: 140, topSpeed: 34, turn: 2.6, grip: 1.0, hp: 240, maxParts: 22,
    wheels: 4, color: '#9a5a3a', trim: '#5a3a2a',
  },
  hotrod: {
    name: 'Hell Rod', tier: 2, kind: 'car', price: 1400, unlock: 'boss:ash',
    desc: 'Flames painted on the side. The flames are real.',
    size: [3, 1, 7], mass: 820, power: 240, topSpeed: 42, turn: 2.75, grip: 1.08, hp: 300, maxParts: 28,
    wheels: 4, color: '#c0302a', trim: '#2a1a1a',
  },
  hearse: {
    name: 'Hearse of Holding', tier: 3, kind: 'car', price: 2800, unlock: 'boss:lava',
    desc: 'Long, roomy, and already dressed for the occasion.',
    size: [3, 2, 9], mass: 1300, power: 320, topSpeed: 38, turn: 2.2, grip: 1.05, hp: 450, maxParts: 36,
    wheels: 4, color: '#2a2a32', trim: '#9a8a5a',
  },
  apc: {
    name: 'Damnation APC', tier: 4, kind: 'truck', price: 5500, unlock: 'boss:bone',
    desc: 'Six wheels. Half car, half tank, all attitude.',
    size: [5, 2, 9], mass: 2500, power: 560, topSpeed: 33, turn: 1.95, grip: 1.15, hp: 750, maxParts: 46,
    wheels: 6, color: '#5a6a3a', trim: '#3a4026',
  },
  tank: {
    name: 'Sin Tank', tier: 5, kind: 'tank', price: 9000, unlock: 'boss:flood',
    desc: 'Tracks! Turns on the spot, laughs at swamps, weighs as much as a regret.',
    size: [5, 2, 9], mass: 4000, power: 860, topSpeed: 28, turn: 1.75, grip: 1.45, hp: 1200, maxParts: 60,
    tracks: true, color: '#4a4a3a', trim: '#2a2a22',
  },
  behemoth: {
    name: 'Behemoth Mk. 666', tier: 6, kind: 'tank', price: 18000, unlock: 'boss:foundry',
    desc: 'A small fortress with a steering wheel.',
    size: [7, 2, 11], mass: 6800, power: 1500, topSpeed: 27, turn: 1.45, grip: 1.5, hp: 2000, maxParts: 80,
    tracks: true, color: '#3a2a2a', trim: '#8a1a1a',
  },
};

// Starting gear for a new game
export const STARTING_INVENTORY = { mg: 1, spikes: 2, plate: 2 };
export const STARTING_BLUEPRINT = {
  chassis: 'rustbucket',
  parts: [
    { id: 'mg', cell: [0, 2, -1], face: [0, 1, 0] },
    { id: 'spikes', cell: [-1, 0, 3], face: [0, 0, 1] },
    { id: 'spikes', cell: [1, 0, 3], face: [0, 0, 1] },
    { id: 'plate', cell: [0, 0, 3], face: [0, 0, 1] },
    { id: 'skull', cell: [0, 1, 2], face: [0, 0, 1] },
  ],
};

// ============================================================================
//  PART MODELS (shapes only - nothing here changes gameplay)
//  base: fixed shapes. turret: rotates left/right to aim. barrel: tilts up/down.
//  spin: spins. muzzle: where bullets come out (in barrel space).
// ============================================================================
const G = '#3a3a3e', DG = '#242428', RU = '#7a4a2a', ST = '#8a8a90';
export const PART_MODELS = {
  mg: {
    base: [['cyl', 0.2, 0.18, 0.26, 0, -0.2, 0, DG]],
    turret: [['box', 0.36, 0.22, 0.36, 0, 0, 0, '#6a5a48']],
    barrel: [['box', 0.2, 0.18, 0.42, 0, 0.02, 0.12, G], ['cyl', 0.05, 0.6, 0.05, 0, 0.02, 0.55, DG, 90, 0, 0]],
    turretY: -0.05, barrelY: 0.12, muzzle: [0, 0.02, 0.85],
  },
  scatter: {
    base: [['cyl', 0.22, 0.18, 0.28, 0, -0.2, 0, DG]],
    turret: [['box', 0.4, 0.24, 0.4, 0, 0, 0, '#7a3a2a']],
    barrel: [['box', 0.3, 0.2, 0.4, 0, 0.02, 0.12, G], ['cyl', 0.13, 0.45, 0.08, 0, 0.02, 0.5, DG, 90, 0, 0]],
    turretY: -0.05, barrelY: 0.13, muzzle: [0, 0.02, 0.75],
  },
  flamer: {
    base: [['cyl', 0.22, 0.18, 0.26, 0, -0.2, 0, DG]],
    turret: [['cyl', 0.18, 0.4, 0.18, 0, 0.05, -0.12, '#b03020'], ['box', 0.3, 0.12, 0.3, 0, -0.08, 0, G]],
    barrel: [['cyl', 0.06, 0.55, 0.09, 0, 0, 0.3, ST, 90, 0, 0], ['cyl', 0.1, 0.1, 0.06, 0, 0, 0.6, '#ff8a20', 90, 0, 0]],
    turretY: -0.05, barrelY: 0.1, muzzle: [0, 0, 0.7],
  },
  cannon: {
    base: [['box', 0.56, 0.16, 0.56, 0, -0.22, 0, DG]],
    turret: [['box', 0.5, 0.3, 0.5, 0, 0.05, -0.05, '#5a4a3a'], ['box', 0.3, 0.12, 0.2, 0, 0.24, -0.15, '#7a5a3a']],
    barrel: [['cyl', 0.11, 1.0, 0.13, 0, 0, 0.55, DG, 90, 0, 0], ['cyl', 0.15, 0.16, 0.15, 0, 0, 1.05, G, 90, 0, 0]],
    turretY: -0.05, barrelY: 0.15, muzzle: [0, 0, 1.15],
  },
  rockets: {
    base: [['cyl', 0.2, 0.18, 0.26, 0, -0.2, 0, DG]],
    turret: [['box', 0.2, 0.3, 0.2, 0, 0, 0, G]],
    barrel: [['box', 0.5, 0.36, 0.5, 0, 0.1, 0.1, '#5a6a3a'], ['cyl', 0.07, 0.04, 0.07, -0.13, 0.18, 0.36, '#ff6a3a', 90, 0, 0],
      ['cyl', 0.07, 0.04, 0.07, 0.13, 0.18, 0.36, '#ff6a3a', 90, 0, 0], ['cyl', 0.07, 0.04, 0.07, -0.13, 0.02, 0.36, '#ff6a3a', 90, 0, 0],
      ['cyl', 0.07, 0.04, 0.07, 0.13, 0.02, 0.36, '#ff6a3a', 90, 0, 0]],
    turretY: -0.05, barrelY: 0.12, muzzle: [0, 0.1, 0.4],
  },
  tesla: {
    base: [['cyl', 0.24, 0.2, 0.3, 0, -0.2, 0, DG], ['cyl', 0.08, 0.5, 0.08, 0, 0.1, 0, ST]],
    turret: [['ico', 0.2, 0, 0, 0, 0.45, 0, '#8ae0ff'], ['cyl', 0.22, 0.05, 0.22, 0, 0.2, 0, '#c08a3a'], ['cyl', 0.18, 0.05, 0.18, 0, 0.3, 0, '#c08a3a']],
    barrel: [], turretY: 0, barrelY: 0.45, muzzle: [0, 0, 0],
  },
  holygun: {
    base: [['cyl', 0.22, 0.18, 0.28, 0, -0.2, 0, '#d8d0b8']],
    turret: [['box', 0.4, 0.26, 0.4, 0, 0, 0, '#e8e0c8'], ['box', 0.06, 0.3, 0.06, 0, 0.25, -0.1, '#d0a020'], ['box', 0.2, 0.06, 0.06, 0, 0.3, -0.1, '#d0a020']],
    barrel: [['cyl', 0.13, 0.6, 0.13, 0, 0.02, 0.4, '#8ab0c0', 90, 0, 0], ['cyl', 0.05, 0.3, 0.05, 0, 0.02, 0.8, '#5a7a8a', 90, 0, 0]],
    turretY: -0.05, barrelY: 0.12, muzzle: [0, 0.02, 0.95],
  },
  railgun: {
    base: [['box', 0.5, 0.16, 0.5, 0, -0.22, 0, DG]],
    turret: [['box', 0.36, 0.3, 0.4, 0, 0.05, -0.05, '#3a2a4a']],
    barrel: [['box', 0.08, 0.12, 1.3, -0.1, 0, 0.6, '#d07aff'], ['box', 0.08, 0.12, 1.3, 0.1, 0, 0.6, '#d07aff'], ['box', 0.16, 0.06, 1.1, 0, -0.07, 0.5, G]],
    turretY: -0.05, barrelY: 0.15, muzzle: [0, 0, 1.3],
  },
  spikes: {
    base: [['box', 0.5, 0.5, 0.12, 0, 0, -0.22, RU], ['cone', 0.1, 0.5, 0, -0.12, 0.12, 0.08, ST, 90, 0, 0], ['cone', 0.1, 0.5, 0, 0.12, 0.12, 0.08, ST, 90, 0, 0],
      ['cone', 0.1, 0.5, 0, -0.12, -0.12, 0.08, ST, 90, 0, 0], ['cone', 0.1, 0.5, 0, 0.12, -0.12, 0.08, ST, 90, 0, 0]],
  },
  ram: {
    base: [['box', 0.62, 0.6, 0.22, 0, 0, 0.12, '#6a6a70'], ['box', 0.12, 0.5, 0.35, -0.2, 0, -0.12, DG], ['box', 0.12, 0.5, 0.35, 0.2, 0, -0.12, DG], ['box', 0.66, 0.1, 0.24, 0, 0.28, 0.13, '#c0a030']],
  },
  saw: {
    base: [['box', 0.2, 0.4, 0.3, 0, 0, -0.15, DG]],
    spin: [['cyl', 0.42, 0.05, 0.42, 0, 0, 0, ST, 0, 0, 90], ['cone', 0.07, 0.14, 0, 0, 0.42, 0, ST], ['cone', 0.07, 0.14, 0, 0, -0.42, 0, ST, 180, 0, 0],
      ['cone', 0.07, 0.14, 0, 0, 0, 0.42, ST, 90, 0, 0], ['cone', 0.07, 0.14, 0, 0, 0, -0.42, ST, -90, 0, 0]],
    spinAxis: 'x', spinOffset: [0, 0, 0.15],
  },
  plow: {
    base: [['box', 0.64, 0.5, 0.12, 0, 0.02, 0.1, '#c08a2a', 25, 0, 0], ['box', 0.64, 0.14, 0.3, 0, -0.24, 0.1, '#8a5a1a'], ['box', 0.1, 0.4, 0.4, 0, 0, -0.12, DG]],
  },
  plate: {
    base: [['box', 0.6, 0.6, 0.6, 0, 0, 0, '#7a6a5a'], ['box', 0.62, 0.1, 0.1, 0, 0.18, 0, RU], ['box', 0.1, 0.62, 0.62, 0.0, 0, 0, '#6a5a4a']],
  },
  steel: {
    base: [['box', 0.6, 0.6, 0.6, 0, 0, 0, '#8a8e96'], ['box', 0.62, 0.08, 0.62, 0, 0.18, 0, '#6a6e76'], ['box', 0.62, 0.08, 0.62, 0, -0.18, 0, '#6a6e76']],
  },
  heatshield: {
    base: [['box', 0.6, 0.6, 0.6, 0, 0, 0, '#c8b8a0'], ['box', 0.62, 0.12, 0.62, 0, 0.12, 0, '#e0d0b0'], ['box', 0.62, 0.12, 0.62, 0, -0.12, 0, '#e0d0b0']],
  },
  blessed: {
    base: [['box', 0.6, 0.6, 0.6, 0, 0, 0, '#e8e0c0'], ['box', 0.08, 0.5, 0.62, 0, 0, 0, '#ffd040'], ['box', 0.62, 0.08, 0.62, 0, 0.08, 0, '#ffd040']],
    glow: '#ffd040',
  },
  engine: {
    base: [['box', 0.56, 0.4, 0.56, 0, -0.08, 0, '#5a5a60'], ['cyl', 0.06, 0.3, 0.06, -0.15, 0.22, 0.1, ST], ['cyl', 0.06, 0.3, 0.06, 0.15, 0.22, 0.1, ST],
      ['cyl', 0.06, 0.3, 0.06, -0.15, 0.22, -0.1, ST], ['cyl', 0.06, 0.3, 0.06, 0.15, 0.22, -0.1, ST], ['box', 0.3, 0.12, 0.4, 0, 0.16, 0, '#c03020']],
  },
  turbine: {
    base: [['cyl', 0.28, 0.56, 0.28, 0, 0, 0, '#4a4a58', 90, 0, 0], ['cyl', 0.3, 0.08, 0.3, 0, 0, 0.28, '#ff7a20', 90, 0, 0]],
    spin: [['box', 0.5, 0.06, 0.04, 0, 0, 0, ST], ['box', 0.06, 0.5, 0.04, 0, 0, 0, ST]], spinAxis: 'z', spinOffset: [0, 0, -0.3],
  },
  booster: {
    base: [['cyl', 0.2, 0.5, 0.16, 0, 0, 0.0, '#6a6a70', 90, 0, 0], ['cyl', 0.14, 0.14, 0.22, 0, 0, -0.3, DG, 90, 0, 0], ['cone', 0.12, 0.2, 0, 0, 0, 0.32, '#c03020', 90, 0, 0]],
    flame: [0, 0, -0.45],
  },
  pontoon: {
    base: [['ico', 0.32, 0, 0, 0, 0, 0, '#ffd020'], ['ico', 0.16, 0, 0, 0, 0.28, 0.18, '#ffd020'], ['cone', 0.08, 0.14, 0, 0, 0.26, 0.36, '#ff8a10', 90, 0, 0]],
  },
  hover: {
    base: [['cyl', 0.3, 0.2, 0.3, 0, 0, 0, '#3a4a5a'], ['cyl', 0.32, 0.06, 0.32, 0, -0.1, 0, '#40e0ff']],
    spin: [['box', 0.5, 0.04, 0.08, 0, 0, 0, ST], ['box', 0.08, 0.04, 0.5, 0, 0, 0, ST]], spinAxis: 'y', spinOffset: [0, 0.13, 0],
    glow: '#40e0ff',
  },
  chains: {
    base: [['box', 0.5, 0.5, 0.5, 0, 0, 0, '#4a4a4a'], ['box', 0.56, 0.08, 0.56, 0, 0.12, 0, ST], ['box', 0.56, 0.08, 0.56, 0, -0.12, 0, ST], ['box', 0.08, 0.56, 0.56, 0, 0, 0, ST]],
  },
  jumpjet: {
    base: [['box', 0.5, 0.3, 0.5, 0, 0.05, 0, '#5a5a6a'], ['cyl', 0.12, 0.2, 0.16, -0.12, -0.18, 0, DG], ['cyl', 0.12, 0.2, 0.16, 0.12, -0.18, 0, DG]],
  },
  gyro: {
    base: [['cyl', 0.2, 0.1, 0.25, 0, -0.22, 0, DG]],
    spin: [['ico', 0.16, 0, 0, 0, 0, 0, '#d0f0ff'], ['cyl', 0.28, 0.04, 0.28, 0, 0, 0, '#a0a0ff', 90, 0, 0], ['cyl', 0.28, 0.04, 0.28, 0, 0, 0, '#a0a0ff', 0, 0, 90]],
    spinAxis: 'y', spinOffset: [0, 0.05, 0], glow: '#a0a0ff',
  },
  magnet: {
    base: [['box', 0.16, 0.5, 0.2, -0.18, 0, 0, '#c02020'], ['box', 0.16, 0.5, 0.2, 0.18, 0, 0, '#c02020'], ['box', 0.52, 0.16, 0.2, 0, -0.18, 0, '#c02020'],
      ['box', 0.16, 0.1, 0.2, -0.18, 0.28, 0, ST], ['box', 0.16, 0.1, 0.2, 0.18, 0.28, 0, ST]],
  },
  skull: {
    base: [['ico', 0.2, 0, 0, 0, 0.02, 0, '#e8e0c8'], ['box', 0.24, 0.12, 0.16, 0, -0.14, 0.04, '#e8e0c8'], ['box', 0.06, 0.06, 0.04, -0.07, 0.04, 0.18, '#1a1010'],
      ['box', 0.06, 0.06, 0.04, 0.07, 0.04, 0.18, '#1a1010'], ['cone', 0.04, 0.12, 0, -0.14, 0.18, 0, '#e8e0c8', 0, 0, 30], ['cone', 0.04, 0.12, 0, 0.14, 0.18, 0, '#e8e0c8', 0, 0, -30]],
  },
  dice: {
    base: [['box', 0.04, 0.2, 0.04, 0, 0.15, 0, '#202020'], ['box', 0.2, 0.2, 0.2, -0.08, -0.05, 0, '#ff60c0', 10, 20, 0], ['box', 0.2, 0.2, 0.2, 0.12, -0.12, 0, '#ffffff', -15, 30, 10]],
  },
  horn: {
    base: [['box', 0.2, 0.2, 0.2, 0, 0, -0.2, '#c0a030'], ['cone', 0.24, 0.5, 0, 0, 0, 0.12, '#e0c040', -90, 0, 0]],
  },
  flag: {
    base: [['cyl', 0.03, 1.4, 0.03, 0, 0.6, 0, '#3a3a3a'], ['box', 0.02, 0.4, 0.6, 0, 1.1, 0.3, '#c01818'], ['ico', 0.06, 0, 0, 0, 1.33, 0, '#ffd040']],
  },
};

// (gives every entry its id - no need to edit)
for (const [id, c] of Object.entries(CHASSIS)) c.id = id;
for (const [id, p] of Object.entries(PARTS)) p.id = id;
