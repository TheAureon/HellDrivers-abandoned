// Progress rules: what's unlocked, which regions are open, and quest tracking.
import { PARTS, CHASSIS } from '../data/parts.js';
import { REGIONS } from '../data/regions/index.js';

export class Progress {
  constructor(state, layout, nests) {
    this.state = state;
    this.layout = layout;
    this.nests = nests;
  }

  has(token) {
    if (token === 'start') return true;
    return this.state.unlocks.includes(token) || (token.startsWith('boss:') && this.state.bossesBeaten.includes(token.slice(5)));
  }

  partUnlocked(id) { const p = PARTS[id]; return !!p && (this.has(p.unlock) || this.state.unlocks.includes(id)); }
  chassisUnlocked(id) { const c = CHASSIS[id]; return !!c && this.has(c.unlock); }

  unlockSource(token) {
    if (token.startsWith('boss:')) {
      const r = REGIONS.find((x) => x.id === token.slice(5));
      return r ? `Beat the ${r.name} boss` : 'Beat a boss';
    }
    if (token.startsWith('quest:')) return 'Finish a side quest';
    return '';
  }

  // A region is open once the boss of the region before it is beaten
  isUnlocked(r) {
    if (r.def.order === 1 || r.idx === 0) return true;
    const prev = this.layout.regions[r.idx - 1];
    if (!this.state.bossesBeaten.includes(prev.id)) return false;
    if (r.def.requiresAllBosses) return this.layout.regions.every((x) => x === r || this.state.bossesBeaten.includes(x.id));
    return true;
  }

  lockReason(r) {
    const prev = this.layout.regions[r.idx - 1];
    if (prev && !this.state.bossesBeaten.includes(prev.id)) return `Beat the boss of ${prev.def.name} to open this gate.`;
    if (r.def.requiresAllBosses) {
      const left = this.layout.regions.filter((x) => x !== r && !this.state.bossesBeaten.includes(x.id)).length;
      return `This gate only opens for a driver who has beaten every boss. ${left} to go.`;
    }
    return '';
  }

  // ------------------------------------------------------------ quests
  quest(id) { return this.state.quests[id] || null; }
  questStatus(id) { const q = this.quest(id); return q ? q.state : 'new'; }

  accept(q) {
    this.state.quests[q.id] = { state: 'active', progress: 0 };
    this.checkQuest(q);
  }

  allQuests() { return REGIONS.flatMap((r) => (r.quests || []).map((q) => ({ ...q, regionId: r.id }))); }

  // events: { type: 'kill', demon } | { type: 'splat' } | { type: 'scrap', amount } | { type: 'nest' }
  event(ev) {
    const done = [];
    for (const q of this.allQuests()) {
      const st = this.state.quests[q.id];
      if (!st || st.state !== 'active') continue;
      const o = q.objective;
      if (o.type === 'kill' && ev.type === 'kill' && (o.demon === ev.demon || o.demon === 'any')) st.progress++;
      else if (o.type === 'splat' && ev.type === 'splat') st.progress++;
      else if (o.type === 'scrap' && ev.type === 'scrap') st.progress += ev.amount;
      if (this.checkQuest(q)) done.push(q);
    }
    return done;
  }

  checkQuest(q) {
    const st = this.state.quests[q.id];
    if (!st || st.state !== 'active') return false;
    const o = q.objective;
    let complete = false;
    if (o.type === 'nests') {
      const regionId = q.regionId || REGIONS.find((r) => (r.quests || []).some((x) => x.id === q.id)).id;
      st.progress = this.nests.totalIn(regionId) - this.nests.aliveIn(regionId);
      complete = this.nests.aliveIn(regionId) === 0;
    } else complete = st.progress >= o.count;
    if (complete) { st.state = 'complete'; return true; }
    return false;
  }

  objectiveText(q) {
    const st = this.state.quests[q.id] || { progress: 0 };
    const o = q.objective;
    if (o.type === 'kill') return `Kill ${o.count} ${o.demon === 'any' ? 'demons' : nice(o.demon)} (${Math.min(st.progress, o.count)}/${o.count})`;
    if (o.type === 'splat') return `Run over ${o.count} demons (${Math.min(st.progress, o.count)}/${o.count})`;
    if (o.type === 'scrap') return `Collect ${o.count} scrap (${Math.min(Math.floor(st.progress), o.count)}/${o.count})`;
    if (o.type === 'nests') return `Destroy every nest in the region (${st.progress || 0} done)`;
    return '';
  }

  claim(q) {
    const st = this.state.quests[q.id];
    st.state = 'claimed';
    const r = q.reward || {};
    if (r.souls) this.state.souls += r.souls;
    for (const u of r.unlock || []) if (!this.state.unlocks.includes(u)) this.state.unlocks.push(u);
    if (!this.state.unlocks.includes('quest:' + q.id)) this.state.unlocks.push('quest:' + q.id);
    for (const [id, n] of Object.entries(r.parts || {})) this.state.inventory[id] = (this.state.inventory[id] || 0) + n;
    return r;
  }
}

function nice(id) {
  const names = { fireimp: 'Fire Imps', leech: 'Bog Leeches', turret: 'Demon Turrets', screamer: 'Screamers', imp: 'Imps' };
  return names[id] || id;
}
