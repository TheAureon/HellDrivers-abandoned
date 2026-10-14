// Saves progress in the browser (localStorage). No accounts, no servers.
import { ECONOMY } from '../settings/economy.js';
import { STARTING_INVENTORY, STARTING_BLUEPRINT } from '../data/parts.js';

const KEY = 'helldrive-save-v1';

export function newGameState() {
  return {
    version: 1,
    souls: ECONOMY.startingSouls,
    scrap: ECONOMY.startingScrap,
    inventory: { ...STARTING_INVENTORY },
    blueprint: JSON.parse(JSON.stringify(STARTING_BLUEPRINT)),
    unlocks: [],              // e.g. 'boss:ash', 'quest:ash-1', or part ids
    bossesBeaten: [],
    nestsDestroyed: {},
    quests: {},               // id -> { state: 'active'|'complete'|'claimed', progress }
    visitedShops: [],
    lastShop: null,
    regionsSeen: [],
    smashedProps: {},
    stats: { kills: 0, splats: 0, partsLost: 0, honks: 0, wrecks: 0, playTime: 0, bestCombo: 0 },
    won: false,
  };
}

export function hasSave() {
  try { return !!localStorage.getItem(KEY); } catch { return false; }
}

export function loadGame() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    return { ...newGameState(), ...data, stats: { ...newGameState().stats, ...(data.stats || {}) } };
  } catch (e) {
    console.warn('Save load failed', e);
    return null;
  }
}

export function saveGame(state) {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
    return true;
  } catch (e) {
    console.warn('Save failed', e);
    return false;
  }
}

export function deleteSave() {
  try { localStorage.removeItem(KEY); } catch { /* ignore */ }
}
