// ============================================================================
//  RETENTION SETTINGS  -  daily challenges, streaks, badges, elite demons and
//  close calls. Rewards are in souls unless it says otherwise.
// ============================================================================

export const DAILY = {
  perDay: 3,                 // challenges offered each day
  // Templates. `min`/`max` = the target range; `reward` = souls per unit of target.
  templates: [
    { id: 'splat', text: (n) => `Run over ${n} demons`, min: 30, max: 80, step: 5, reward: 4 },
    { id: 'shotKill', text: (n) => `Shoot ${n} demons dead`, min: 25, max: 60, step: 5, reward: 4 },
    { id: 'combo', text: (n) => `Hit a x${n} splat combo`, min: 6, max: 14, step: 1, reward: 25, best: true },
    { id: 'air', text: (n) => `Get ${n}s of air in one jump`, min: 1, max: 2, step: 0.25, reward: 120, best: true },
    { id: 'elite', text: (n) => `Kill ${n} elite demon${n > 1 ? 's' : ''}`, min: 1, max: 3, step: 1, reward: 120 },
    { id: 'closeCall', text: (n) => `Get ${n} close calls`, min: 5, max: 15, step: 1, reward: 18 },
    { id: 'scrap', text: (n) => `Collect ${n} scrap`, min: 15, max: 40, step: 5, reward: 8 },
    { id: 'honk', text: (n) => `Honk ${n} times (it's free)`, min: 15, max: 30, step: 5, reward: 4 },
  ],
  allDoneBonus: 300,         // bonus for finishing all of today's challenges...
  streakStep: 0.25,          // ...+25% per day of streak...
  streakCap: 8,              // ...up to this many days
};

// Elite demons: rare, glowing, tougher, and worth a bounty
export const ELITE = {
  chance: 0.04,              // chance each spawned (non-nest, non-boss) demon is elite
  hpMul: 3,
  soulMul: 5,
  scale: 1.3,                // how much bigger they look
  scrap: 4,                  // scrap pile they drop
  // bounty roll: one of these is picked (weight) and paid on top
  bounty: [
    { w: 50, souls: 60 },
    { w: 30, souls: 150 },
    { w: 15, souls: 400 },
    { w: 5, souls: 1000, jackpot: true },
  ],
};

// Close call: an enemy shot whizzes past without hitting you while you're moving
export const CLOSE_CALL = {
  distance: 2.2,             // how close (beyond the car's edge) counts
  minSpeed: 8,               // m/s you need to be going
  souls: 6,                  // x region order
  cooldown: 0.4,
};

// Badges: earned once ever (they survive "Delete Save"), each pays souls once.
// `stat` reads from lifetime stats; `at` is the target.
export const BADGES = [
  { id: 'firstblood', name: 'Roadkill', desc: 'Run over your first demon', stat: 'splats', at: 1, reward: 50 },
  { id: 'splat100', name: 'Pest Control', desc: 'Run over 100 demons', stat: 'splats', at: 100, reward: 200 },
  { id: 'splat1000', name: 'Hell\'s Speed Bump', desc: 'Run over 1,000 demons', stat: 'splats', at: 1000, reward: 1000 },
  { id: 'splat5000', name: 'Demon Pâté', desc: 'Run over 5,000 demons', stat: 'splats', at: 5000, reward: 4000 },
  { id: 'kill500', name: 'Trigger Happy', desc: 'Shoot 500 demons dead', stat: 'shotKills', at: 500, reward: 500 },
  { id: 'combo10', name: 'Rampage', desc: 'Hit a x10 splat combo', stat: 'bestCombo', at: 10, reward: 200 },
  { id: 'combo25', name: 'Highway to Hell', desc: 'Hit a x25 splat combo', stat: 'bestCombo', at: 25, reward: 800 },
  { id: 'combo40', name: 'Road Saint', desc: 'Hit a x40 splat combo', stat: 'bestCombo', at: 40, reward: 2000 },
  { id: 'air15', name: 'Frequent Flyer', desc: 'Get 1.5s of air', stat: 'bestAir', at: 1.5, reward: 150 },
  { id: 'air3', name: 'Low Orbit', desc: 'Get 3s of air', stat: 'bestAir', at: 3, reward: 600 },
  { id: 'elite1', name: 'Bounty Hunter', desc: 'Kill an elite demon', stat: 'elites', at: 1, reward: 100 },
  { id: 'elite25', name: 'Most Wanted', desc: 'Kill 25 elite demons', stat: 'elites', at: 25, reward: 1000 },
  { id: 'close50', name: 'Untouchable', desc: 'Get 50 close calls', stat: 'closeCalls', at: 50, reward: 400 },
  { id: 'nest10', name: 'Home Wrecker', desc: 'Destroy 10 nests', stat: 'nests', at: 10, reward: 500 },
  { id: 'boss3', name: 'Middle Management', desc: 'Beat 3 bosses', stat: 'bosses', at: 3, reward: 600 },
  { id: 'boss10', name: 'Owner of Hell', desc: 'Beat 10 bosses', stat: 'bosses', at: 10, reward: 3000 },
  { id: 'wreck10', name: 'Still Buckled In', desc: 'Get wrecked 10 times', stat: 'wrecks', at: 10, reward: 150 },
  { id: 'honk500', name: 'Conversationalist', desc: 'Honk 500 times', stat: 'honks', at: 500, reward: 100 },
  { id: 'streak3', name: 'Regular', desc: 'Finish the dailies 3 days in a row', stat: 'bestStreak', at: 3, reward: 400 },
  { id: 'streak7', name: 'Hell Commuter', desc: 'Finish the dailies 7 days in a row', stat: 'bestStreak', at: 7, reward: 1500 },
];
