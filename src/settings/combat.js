// ============================================================================
//  COMBAT SETTINGS  -  ramming, damage, and demon behaviour.
// ============================================================================

export const RAM = {
  minSpeed: 3.5,           // below this closing speed (m/s) ramming does no damage, just pushes
  damageFactor: 2.0,       // damage = closing speed × vehicle tonnes × this × part bonus
  bounceMassRatio: 0.55,   // a demon heavier than (your mass × this) bounces you off
  bounceRestitution: 0.45, // how springy the bounce is
  bounceSpeedLoss: 0.5,    // share of speed lost when bouncing off something big
  knockback: 0.9,          // how far small demons fly when hit but not killed
  thornFactor: 0.6,        // damage spiky demons deal back = closing speed × thorns × this
  selfDamageFactor: 0.12,  // damage your front parts take when hitting big things
  hitCooldown: 0.35,       // seconds before the same demon can be rammed again
  splatComboWindow: 2.5,   // seconds to chain splats into a combo
};

export const DAMAGE = {
  partHitSpread: 1.4,      // demons hit the part closest to them (meters of reach)
  burnDuration: 3,         // seconds fire keeps burning a part
  burnDamagePerSecond: 6,
  chassisDamageShare: 0.35, // share of hits that go straight to the chassis even through parts
  invulnerableAfterRespawn: 3,
};

export const DEMON_AI = {
  aggroRange: 75,
  leashRange: 140,
  separation: 1.2,
  shopSafeRadius: 45,      // demons won't go near shops (the shopkeepers have "an arrangement")
  knockbackGravity: 30,
  projectileSpeed: 28,
};

export const BOSS = {
  arenaRadius: 55,
  resetDistance: 140,      // drive this far away and the boss resets
  enrageAt: 0.5,           // below this HP share bosses get faster
  enrageSpeedup: 1.4,
};
