// ============================================================================
//  ECONOMY SETTINGS  -  money (Souls), scrap, and costs.
//  Individual part prices live in src/data/parts.js
// ============================================================================

export const ECONOMY = {
  startingSouls: 200,
  startingScrap: 10,
  sellBackRatio: 0.5,        // shops buy parts back for this share of the price
  wreckSoulPenalty: 0.15,    // share of souls lost when your vehicle is wrecked
  shopRepairCostPerHp: 0.4,  // souls per HP for the shop's instant repair
  shopRebuildCostRatio: 0.35,// share of a part's price to rebuild it at a shop
  towCost: 40,               // souls to get towed to another shop
  nestReward: 120,
  regionClearBonus: 400,
  splatComboBonus: 0.25,     // each combo step adds this share of bonus souls
  scrapFromDemonChance: 0.12,
};

export const REPAIR = {
  tickSeconds: 0.22,         // time per repair step
  hpPerScrap: 25,            // HP restored per scrap
  maxSpeedToRepair: 2.5,     // must be (almost) stopped to repair
};
