// ============================================================================
//  DRIVING SETTINGS  -  how the vehicle feels.
//  Change these numbers to tweak handling. Units: meters, seconds, kilograms.
// ============================================================================

export const DRIVING = {
  gravity: 24,               // pull toward the ground (real life is 9.8; higher feels snappier)
  ballRadius: 0.75,          // size of the invisible ball the car rides on

  // --- Engine -------------------------------------------------------------
  referencePowerToWeight: 0.2, // a "normal" car: 0.2 horsepower per kg
  baseAcceleration: 22,      // m/s² of push at the reference power-to-weight
  accelerationCurve: 0.75,   // how strongly power-to-weight changes acceleration
  topSpeedCurve: 0.35,       // how strongly power-to-weight changes top speed
  minTopSpeedFactor: 0.45,   // even a hopelessly heavy brick can reach this share of top speed
  maxTopSpeedFactor: 1.35,
  reverseSpeedFactor: 0.4,   // reverse top speed as a share of forward top speed
  brakeStrength: 40,         // m/s² when braking
  coastDrag: 0.6,            // how fast you slow down with no throttle
  airDrag: 0.0015,           // drag that grows with speed²

  // --- Steering & grip ----------------------------------------------------
  steerSpeedForFullTurn: 7,  // m/s needed before steering reaches full strength
  highSpeedSteerLoss: 0.4,   // steering gets this much weaker at top speed
  gripStrength: 7.5,         // how fast sideways sliding is cancelled (lower = more drift)
  handbrakeGrip: 0.18,       // grip multiplier while holding the handbrake (drift!)
  handbrakeTurnBoost: 1.5,   // extra turning while handbraking
  handbrakeDrag: 1.2,
  turnWeightCurve: 0.55,     // how strongly weight slows turning
  minTurnFactor: 0.4,
  maxTurnFactor: 1.15,
  airControl: 0.15,          // steering while airborne (0 = none)

  // --- Slopes -------------------------------------------------------------
  slopeGravity: 13,          // how hard hills push you back down (your engine must beat this to climb)
  downforce: 12,             // extra stick-to-ground force when grounded

  // --- Boost & jump (needs Rocket Booster / Jump Jet parts) --------------
  boostAccel: 24,            // extra m/s² per booster part (diminishing)
  boostTopSpeed: 1.45,       // top speed multiplier while boosting
  boostDrainPerSec: 0.35,    // share of the boost tank used per second
  boostRegenPerSec: 0.12,
  jumpVelocity: 11,          // upward kick per jump jet part (diminishing, weight matters)
  jumpCooldown: 1.2,

  // --- Floating & hovering ----------------------------------------------
  hoverHeight: 1.2,          // hover fans keep you this high above lava/water/ground
  floatSpeedFactor: 0.75,    // speed multiplier while floating on water
  sinkSpeedFactor: 0.35,     // speed multiplier while driving along the bottom of deep water
  hoverGrip: 0.45,           // hovering is slidey
};

// Each surface changes grip and drag. Regions pick their surface in their data file.
export const SURFACES = {
  ash:    { grip: 1.0,  drag: 0.0, color: null },
  dirt:   { grip: 1.0,  drag: 0.0 },
  rock:   { grip: 1.05, drag: 0.0 },
  bone:   { grip: 0.95, drag: 0.0 },
  metal:  { grip: 1.1,  drag: 0.0 },
  mud:    { grip: 0.85, drag: 0.3 },
  ice:    { grip: 0.16, drag: 0.0 },  // Snow Chains or tank tracks fix this
  glass:  { grip: 0.7,  drag: 0.0 },
  obsidian: { grip: 1.0, drag: 0.0 },
};

// Liquids found in regions (lava rivers, flooded streets, blood swamp)
export const LIQUIDS = {
  lava:  { damagePerSecond: 34, drag: 1.2, color: '#ff5a1a' },  // Heat Shields reduce damage
  water: { damagePerSecond: 0,  drag: 0.8, color: '#2a6f7a', floodDamagePerSecond: 3 },
  blood: { damagePerSecond: 0,  drag: 0.0, stickyDrag: 2.6, color: '#7a0e14' }, // drag grows with weight
  slag:  { damagePerSecond: 44, drag: 1.2, color: '#ff7a10' },
};

// Building grid
export const GRID = {
  cellSize: 0.6,     // meters per building block
  maxHeight: 7,      // how many blocks tall you may stack
  sideReach: 4,      // how many blocks past the chassis edge you may build
};

// Camera
export const CAMERA = {
  distance: 9,
  height: 4.2,
  lookAhead: 5,
  followStiffness: 6,
  fovBase: 62,
  fovSpeedBonus: 14,    // extra field of view at top speed (sense of speed)
  shakeDecay: 2.2,
};
