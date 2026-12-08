// Game feel ("juice"). Bigger numbers = punchier. Set a hit-stop to 0 to turn it off.
// Hit-stop = the game freezes for a split second on a big hit so it lands harder.
export const JUICE = {
  hitStopScale: 0.04,      // how slow time runs during a hit-stop (0 = full freeze)
  maxHitStop: 0.2,         // seconds, the longest a single hit-stop can last
  hitStopCooldown: 0.12,   // seconds before another small hit-stop can start

  splatHitStop: 0.045,     // running over a small demon
  bigSplatHitStop: 0.11,   // running over a heavy demon (mass > 500)
  comboHitStopBonus: 0.006,// extra hit-stop per combo step (capped by maxHitStop)
  bonkHitStop: 0.07,       // bouncing off a demon too big to splat
  crashHitStop: 0.06,      // slamming into a wall hard
  partLostHitStop: 0.06,
  shotKillHitStop: 0.03,   // only for demons with mass > 200, so hordes don't stutter

  fovPunchSplat: 4,        // degrees the camera widens on a splat
  fovPunchBig: 9,
  cameraKick: 0.6,         // how far the camera jolts forward on a splat

  soulOrbs: 6,             // max glowing orbs that fly from a kill into your car
  landingMinAir: 0.45,     // seconds in the air before a landing counts as "big air"

  // Combo milestones: running over this many demons in a row shows the word,
  // pays a bonus (souls x region order) and slows time for a moment.
  milestones: [
    { at: 5, word: 'KILLING SPREE!', bonus: 25 },
    { at: 10, word: 'RAMPAGE!', bonus: 60 },
    { at: 15, word: 'CARNAGE!', bonus: 120 },
    { at: 25, word: 'HIGHWAY TO HELL!', bonus: 250 },
    { at: 40, word: 'ROAD SAINT OF SATAN!', bonus: 500 },
  ],
};
