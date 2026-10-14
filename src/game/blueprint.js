// The vehicle's design: which chassis, and which part sits in which grid cell.
// Parts attach to any face of the chassis OR of another part.
import { PARTS, CHASSIS } from '../data/parts.js';
import { GRID, DRIVING, SURFACES } from '../settings/vehicle.js';

export const key = (c) => `${c[0]},${c[1]},${c[2]}`;
export const NEIGHBORS = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];

export function chassisCells(ch) {
  const [w, h, l] = ch.size;
  const hw = (w - 1) / 2, hl = (l - 1) / 2;
  const body = [], cabin = [];
  for (let i = -hw; i <= hw; i++) for (let j = 0; j < h; j++) for (let k = -hl; k <= hl; k++) body.push([i, j, k]);
  for (let i = -1; i <= 1; i++) for (let k = -1; k <= 0; k++) cabin.push([i, h, k]);
  return { body, cabin, hw, hl, h };
}

export class Blueprint {
  constructor(data) {
    this.chassisId = data.chassis;
    this.parts = (data.parts || []).map((p) => ({
      id: p.id, cell: [...p.cell], face: p.face ? [...p.face] : [0, 1, 0],
      hp: p.hp ?? PARTS[p.id].hp, missing: !!p.missing,
    }));
    this.chassisHp = data.chassisHp ?? this.chassis.hp;
    this._occ = null;
  }

  get chassis() { return CHASSIS[this.chassisId]; }
  get cells() { return chassisCells(this.chassis); }

  toJSON() {
    return {
      chassis: this.chassisId, chassisHp: this.chassisHp,
      parts: this.parts.map((p) => ({ id: p.id, cell: p.cell, face: p.face, hp: p.hp, missing: p.missing || undefined })),
    };
  }

  invalidate() { this._occ = null; }

  // Map of cell -> what occupies it
  occupancy() {
    if (this._occ) return this._occ;
    const m = new Map();
    const { body, cabin } = this.cells;
    for (const c of body) m.set(key(c), { type: 'chassis' });
    for (const c of cabin) m.set(key(c), { type: 'cabin' });
    this.parts.forEach((p, i) => m.set(key(p.cell), { type: 'part', index: i }));
    this._occ = m;
    return m;
  }

  inBounds(c) {
    const { hw, hl, h } = this.cells;
    const r = GRID.sideReach;
    return Math.abs(c[0]) <= hw + r && c[1] >= 0 && c[1] <= h + GRID.maxHeight && Math.abs(c[2]) <= hl + r;
  }

  presentCount() { return this.parts.filter((p) => !p.missing).length; }

  canPlace(c) {
    if (!this.inBounds(c)) return 'Out of building range';
    const occ = this.occupancy();
    if (occ.has(key(c))) return 'Space taken';
    if (this.parts.length >= this.chassis.maxParts) return `Part limit reached (${this.chassis.maxParts}) - upgrade your chassis!`;
    const touching = NEIGHBORS.some((n) => {
      const o = occ.get(key([c[0] + n[0], c[1] + n[1], c[2] + n[2]]));
      return o && (o.type !== 'part' || !this.parts[o.index].missing);
    });
    if (!touching) return 'Must touch the vehicle';
    return null;
  }

  place(id, c, face) {
    this.parts.push({ id, cell: [...c], face: [...face], hp: PARTS[id].hp, missing: false });
    this.invalidate();
    return this.parts.length - 1;
  }

  remove(index) {
    this.parts.splice(index, 1);
    this.invalidate();
  }

  // Which parts are still attached (through other parts) to the chassis
  connectedSet() {
    const occ = this.occupancy();
    const seen = new Set();
    const queue = [...this.cells.body, ...this.cells.cabin];
    const visited = new Set(queue.map(key));
    while (queue.length) {
      const c = queue.shift();
      for (const n of NEIGHBORS) {
        const nc = [c[0] + n[0], c[1] + n[1], c[2] + n[2]];
        const k = key(nc);
        if (visited.has(k)) continue;
        const o = occ.get(k);
        if (!o || o.type !== 'part') continue;
        visited.add(k);
        if (this.parts[o.index].missing) continue;
        seen.add(o.index);
        queue.push(nc);
      }
    }
    return seen;
  }

  // Parts that are floating (not connected): removed after editing
  pruneDisconnected() {
    const conn = this.connectedSet();
    const removed = [];
    for (let i = this.parts.length - 1; i >= 0; i--) {
      if (!this.parts[i].missing && !conn.has(i)) { removed.push(this.parts[i].id); this.parts.splice(i, 1); }
    }
    this.invalidate();
    return removed;
  }

  // ---------------------------------------------------------------- stats
  stats() {
    const ch = this.chassis;
    const s = {
      mass: ch.mass, power: ch.power, heatResist: 0, buoyancy: 0, hover: 0, boost: 0, jump: 0, iceGrip: 0,
      clarity: 0, magnet: 0, soulBonus: 0, plow: 0, hornBlast: 0, firepower: 0, armorHp: 0, melee: 1,
      weapons: 0, parts: 0, maxParts: ch.maxParts, tracks: !!ch.tracks,
    };
    for (const p of this.parts) {
      if (p.missing) continue;
      const d = PARTS[p.id];
      s.parts++;
      s.mass += d.mass;
      s.armorHp += d.hp;
      if (d.stats) for (const [k, v] of Object.entries(d.stats)) s[k] = (s[k] || 0) + v;
      if (d.melee) s.melee = Math.max(s.melee, d.melee);
      if (d.weapon) {
        s.weapons++;
        const w = d.weapon;
        s.firepower += w.damage * w.rate * (w.pellets || 1) * (w.chains ? 2 : 1);
      }
    }
    if (s.tracks) s.iceGrip += 0.6;
    s.powerToWeight = s.power / s.mass;
    s.hovering = s.hover >= s.mass ? 1 : 0;
    s.floats = s.buoyancy >= s.mass || s.hovering ? 1 : 0;
    s.swampReady = s.mass < 1600 || s.tracks || s.hovering ? 1 : 0;
    s.jumpOrBoost = s.jump + s.boost > 0 ? 1 : 0;

    // Handling (how weight changes driving)
    const pw = s.powerToWeight / DRIVING.referencePowerToWeight;
    s.accel = DRIVING.baseAcceleration * Math.pow(pw, DRIVING.accelerationCurve);
    s.topSpeed = ch.topSpeed * Math.min(DRIVING.maxTopSpeedFactor, Math.max(DRIVING.minTopSpeedFactor, Math.pow(pw, DRIVING.topSpeedCurve)));
    const massRatio = (ch.mass * 1.3) / s.mass;
    s.turn = ch.turn * Math.min(DRIVING.maxTurnFactor, Math.max(DRIVING.minTurnFactor, Math.pow(massRatio, DRIVING.turnWeightCurve)));
    s.grip = ch.grip;
    s.iceGripFactor = Math.min(1, s.iceGrip);
    s.iceTraction = SURFACES.ice.grip + (1 - SURFACES.ice.grip) * s.iceGripFactor * 0.85;
    return s;
  }
}
