// ============================================================================
//  BOSSES  -  one per region. A region's data file names its boss by id.
//
//  behaviors: the attacks it cycles through:
//    'charge'  - winds up, then rams you
//    'barrage' - ring of fireballs in all directions
//    'volley'  - aimed shots at you
//    'summon'  - calls in minions
//    'slam'    - leaps and makes a shockwave (jump or drive away!)
//  ramArmor: share of ramming damage it actually takes (lower = needs guns)
//  mirror: true = the boss is a dark copy of YOUR vehicle
// ============================================================================

export const BOSSES = {
  gorgo: {
    name: 'GORGO THE SLIGHTLY LARGER', title: 'Self-Appointed Imp King',
    hp: 1400, radius: 3.2, scale: 3.2, speed: 7, mass: 6000, contactDamage: 25, ramArmor: 0.7,
    behaviors: ['charge', 'summon', 'volley'], minion: 'imp', shotColor: '#ff5020', shotDamage: 10,
    model: 'imp', tint: '#ff2a10',
    reward: { souls: 1200 },
    taunt: 'A CAR? IN MY HELL? GET OUT OF THAT THING AND FIGHT ME!',
    defeat: 'I... couldn\'t get you out of the car...',
  },
  magmaw: {
    name: 'MAGMAW', title: 'The Hot Tub of Doom',
    hp: 2600, radius: 4, scale: 2.8, speed: 4, mass: 15000, contactDamage: 30, ramArmor: 0.45,
    behaviors: ['barrage', 'volley', 'slam', 'summon'], minion: 'fireimp', shotColor: '#ff7010', shotDamage: 12, burns: true,
    model: 'magmaslug', tint: '#ff4010',
    reward: { souls: 2400 },
    taunt: 'Come on in! The lava is lovely!',
    defeat: 'Bubble... bubble... toil... and... *glorp*',
  },
  ossuary: {
    name: 'OSSUARY REX', title: 'Lord of a Thousand Femurs',
    hp: 5200, radius: 4, scale: 2.0, speed: 6, mass: 40000, contactDamage: 45, ramArmor: 0.25,
    behaviors: ['charge', 'slam', 'summon', 'barrage'], minion: 'skeleton', shotColor: '#f0e8d8', shotDamage: 14,
    model: 'bonegolem', tint: '#fff0d0',
    reward: { souls: 4000 },
    taunt: 'Your little car will make a lovely addition to my bone collection. Well. Metal collection.',
    defeat: 'I have... a bone... to pick... with you...',
  },
  mayor: {
    name: 'THE DROWNED MAYOR', title: 'Re-elected For Eternity',
    hp: 6500, radius: 4.5, scale: 2.6, speed: 4, mass: 30000, contactDamage: 35, ramArmor: 0.4, swim: true,
    behaviors: ['volley', 'summon', 'barrage'], minion: 'eel', shotColor: '#60e0a0', shotDamage: 16,
    model: 'lurker', tint: '#40a080',
    reward: { souls: 5500 },
    taunt: 'Have you paid your parking fines? Your road tax? Your SOUL tax?',
    defeat: 'I\'ll... see you... at the next... town hall...',
  },
  mother: {
    name: 'MOTHER LEECH', title: 'She Wants To Talk About Your Car\'s Extended Warranty',
    hp: 8000, radius: 4.5, scale: 3.6, speed: 4, mass: 30000, contactDamage: 35, ramArmor: 0.4,
    behaviors: ['summon', 'volley', 'charge'], minion: 'leech', shotColor: '#c01020', shotDamage: 16,
    model: 'leech', tint: '#c01828',
    reward: { souls: 7000 },
    taunt: 'Ooh, a nice heavy vehicle. Stay a while. Stay FOREVER.',
    defeat: 'Sluuurrrrp... nooo...',
  },
  frostbite: {
    name: 'FROSTBITE', title: 'The Abominable Snow Accountant',
    hp: 10000, radius: 3.6, scale: 2.0, speed: 9, mass: 30000, contactDamage: 45, ramArmor: 0.35,
    behaviors: ['charge', 'volley', 'slam', 'charge'], minion: 'frostimp', shotColor: '#c0f0ff', shotDamage: 18,
    model: 'yeti', tint: '#b0e0ff',
    reward: { souls: 9000 },
    taunt: 'Ice to meet you. Now slide into oblivion.',
    defeat: 'I\'m... melting... no wait, that\'s just embarrassment...',
  },
  foreman: {
    name: 'THE FOREMAN', title: 'Health & Safety Violation Incarnate',
    hp: 13000, radius: 4, scale: 2.2, speed: 4, mass: 50000, contactDamage: 45, ramArmor: 0.3,
    behaviors: ['barrage', 'summon', 'volley', 'slam'], minion: 'drone', shotColor: '#ffb020', shotDamage: 20, burns: true,
    model: 'furnacebrute', tint: '#ff8020',
    reward: { souls: 12000 },
    taunt: 'NO UNAUTHORISED VEHICLES ON THE FACTORY FLOOR!',
    defeat: 'Clocking... out... forever...',
  },
  banshee: {
    name: 'BANSHEE PRIME', title: 'Has Never Once Used An Indoor Voice',
    hp: 14000, radius: 3, scale: 4, speed: 10, mass: 20000, contactDamage: 35, ramArmor: 0.6, flying: 6,
    behaviors: ['barrage', 'volley', 'summon', 'slam'], minion: 'screamer', shotColor: '#ff80ff', shotDamage: 20,
    model: 'harpy', tint: '#ff60ff',
    reward: { souls: 14000 },
    taunt: 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA!!!',
    defeat: 'aaaaa... (quietly, for once)',
  },
  evilcar: {
    name: 'YOUR EVIL CAR', title: 'It Can\'t Get Out Either',
    hp: 16000, radius: 3, scale: 1.25, speed: 13, mass: 8000, contactDamage: 45, ramArmor: 0.8,
    behaviors: ['charge', 'volley', 'charge', 'barrage'], minion: 'mirrorimp', shotColor: '#ff40ff', shotDamage: 22,
    mirror: true,
    reward: { souls: 16000 },
    taunt: '*honk honk* (that means "I am you, but evil")',
    defeat: '*sad, broken honk*',
  },
  enforcer: {
    name: 'BAAL-ZEBUB', title: 'Supreme Parking Enforcer of Hell',
    hp: 32000, radius: 5, scale: 2.4, speed: 7, mass: 99999, contactDamage: 60, ramArmor: 0.35,
    behaviors: ['volley', 'summon', 'charge', 'barrage', 'slam'], minion: 'hellknight', shotColor: '#ff2020', shotDamage: 24, burns: true,
    model: 'hellknight', tint: '#ff2020',
    reward: { souls: 50000 },
    taunt: 'You are parked in a NO-SINNER zone. That is a 10,000-year fine. And it\'s TOWING TIME.',
    defeat: 'Fine... you may... park... anywhere... you... like...',
  },
};
