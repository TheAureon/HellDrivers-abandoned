// ============================================================================
//  WORLD SETTINGS  -  map size, view distance, and performance caps.
// ============================================================================

export const WORLD = {
  cellSize: 360,         // each region is a square this many meters wide
  sampleSpacing: 4,      // meters between terrain height points
  chunkSamples: 15,      // terrain mesh chunk size (in samples)
  borderBlend: 45,       // meters of smooth blending between neighbouring regions
  wallHeight: 34,
  passageWidth: 44,      // width of the gap between connected regions
  seed: 666,
};

import { IS_TOUCH } from '../core/device.js';

export const PERFORMANCE = {
  maxDemons: 110,         // cap on active demons at once
  maxParticles: 1400,
  maxProjectiles: 400,
  maxEnemyProjectiles: 160,
  maxScrap: 70,
  maxDebris: 24,
  viewDistance: 300,      // how far you can see (fog)
  spawnMin: 45,           // demons spawn between these distances from you
  spawnMax: 105,
  despawn: 165,           // and vanish beyond this
  ambientDemons: 26,      // normal number of wandering demons near you (× region density)
  ambientCleared: 6,      // ... once a region's nests are destroyed
  shadows: true,
  maxPixelRatio: 1.5,
};

// Phones and tablets use these instead (only the numbers listed here change).
export const MOBILE_PERFORMANCE = {
  maxDemons: 60,
  maxParticles: 600,
  maxProjectiles: 220,
  maxEnemyProjectiles: 90,
  maxScrap: 40,
  maxDebris: 12,
  viewDistance: 220,
  ambientDemons: 18,
  shadows: false,
  maxPixelRatio: 1.25,
};
if (IS_TOUCH) Object.assign(PERFORMANCE, MOBILE_PERFORMANCE);
