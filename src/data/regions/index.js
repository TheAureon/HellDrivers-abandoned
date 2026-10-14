// All regions. To add a region: create a new file in this folder and add it here.
import ash from './01-ash-plains.js';
import lava from './02-lava-rivers.js';
import bone from './03-bone-mountains.js';
import flood from './04-flooded-city.js';
import swamp from './05-blood-swamp.js';
import ice from './06-ice-hell.js';
import foundry from './07-iron-foundry.js';
import canyon from './08-screaming-canyon.js';
import mirror from './09-mirror-wastes.js';
import throne from './10-the-throne.js';

export const REGIONS = [ash, lava, bone, flood, swamp, ice, foundry, canyon, mirror, throne]
  .sort((a, b) => a.order - b.order);
