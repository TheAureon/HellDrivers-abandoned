// Works out WHERE everything goes, purely from the region data files:
// region squares, the passages joining them, roads, rivers, chasms, pools,
// platforms, city blocks, nests, shops, quest givers and boss arenas.
import { WORLD } from '../settings/world.js';
import { BOSS } from '../settings/combat.js';
import { BOSSES } from '../data/bosses.js';
import {
  makeRng, hashString, makeNoise2D, fbm, clamp, smoothstep, lerp,
  distToPolyline, catmullRom, cumulativeLengths, pointAlong,
} from '../core/util.js';

const tmp = {};

export class Layout {
  constructor(regionDefs) {
    const C = (this.C = WORLD.cellSize);
    this.cols = Math.max(...regionDefs.map((r) => r.cell[0])) + 1;
    this.rows = Math.max(...regionDefs.map((r) => r.cell[1])) + 1;
    this.width = this.cols * C;
    this.depth = this.rows * C;
    this.grid = new Array(this.cols * this.rows).fill(null);
    this.noise = makeNoise2D(WORLD.seed);
    this.noise2 = makeNoise2D(WORLD.seed + 17);

    this.regions = regionDefs.map((def, idx) => {
      const [cx, cz] = def.cell;
      const r = {
        def, idx, id: def.id, col: cx, row: cz,
        x0: cx * C, z0: cz * C, x1: (cx + 1) * C, z1: (cz + 1) * C,
        cx: (cx + 0.5) * C, cz: (cz + 0.5) * C,
        rng: makeRng(hashString(def.id) ^ WORLD.seed),
        entry: null, exit: null,
        rivers: [], chasms: [], pools: [], platforms: [], buildings: [], pads: [], nests: [],
        shops: [], questSpots: [], arena: null, road: null,
      };
      this.grid[cz * this.cols + cx] = r;
      return r;
    });

    this._passages();
    for (const r of this.regions) this._road(r);
    for (const r of this.regions) this._features(r);
  }

  regionAt(x, z) {
    const c = clamp(Math.floor(x / this.C), 0, this.cols - 1);
    const rr = clamp(Math.floor(z / this.C), 0, this.rows - 1);
    return this.grid[rr * this.cols + c];
  }
  regionById(id) { return this.regions.find((r) => r.id === id); }
  cellRegion(c, r) {
    if (c < 0 || r < 0 || c >= this.cols || r >= this.rows) return null;
    return this.grid[r * this.cols + c];
  }

  // ---------------------------------------------------------------- passages
  _passages() {
    this.passages = [];
    for (let k = 0; k < this.regions.length - 1; k++) {
      const a = this.regions[k], b = this.regions[k + 1];
      const dc = b.col - a.col, dr = b.row - a.row;
      if (Math.abs(dc) + Math.abs(dr) !== 1) {
        console.warn(`Regions ${a.id} and ${b.id} are not next to each other on the grid; no passage made.`);
        continue;
      }
      let x, z, nx = dc, nz = dr;
      if (dc !== 0) { x = dc > 0 ? a.x1 : a.x0; z = a.cz + (a.rng() - 0.5) * this.C * 0.3; }
      else { z = dr > 0 ? a.z1 : a.z0; x = a.cx + (a.rng() - 0.5) * this.C * 0.3; }
      const p = { from: a, to: b, x, z, nx, nz, axis: dc !== 0 ? 'x' : 'z' };
      a.exit = p; b.entry = p;
      this.passages.push(p);
    }
  }

  // -------------------------------------------------------------------- road
  _road(r) {
    const C = this.C, rng = r.rng;
    const pts = [];
    let start, end;
    if (r.entry) {
      start = { x: r.entry.x, z: r.entry.z };
      pts.push(start, { x: r.entry.x + r.entry.nx * 35, z: r.entry.z + r.entry.nz * 35 });
    } else {
      const s = r.def.start || [0.15, 0.5];
      start = { x: r.x0 + s[0] * C, z: r.z0 + s[1] * C };
      pts.push(start);
    }
    if (r.exit) end = { x: r.exit.x, z: r.exit.z };
    else end = { x: r.cx, z: r.cz };
    const a = pts[pts.length - 1];
    const preEnd = r.exit ? { x: end.x - r.exit.nx * 35, z: end.z - r.exit.nz * 35 } : end;
    const dx = preEnd.x - a.x, dz = preEnd.z - a.z;
    const len = Math.hypot(dx, dz) || 1;
    const px = -dz / len, pz = dx / len;
    for (const f of [0.3, 0.62]) {
      const off = (rng() - 0.5) * C * 0.5;
      pts.push({
        x: clamp(a.x + dx * f + px * off, r.x0 + C * 0.15, r.x1 - C * 0.15),
        z: clamp(a.z + dz * f + pz * off, r.z0 + C * 0.15, r.z1 - C * 0.15),
      });
    }
    if (r.exit) pts.push(preEnd, end); else pts.push(end);
    const smooth = catmullRom(pts, 10);
    const cum = cumulativeLengths(smooth);
    const road = r.def.terrain.road || { width: 14, flatten: 1 };
    r.road = { pts: smooth, cum, width: road.width, flatten: road.flatten ?? 1, fixedHeight: road.fixedHeight ?? null, shoulder: road.shoulder ?? 7 };
  }

  roadPoint(r, f) { return pointAlong(r.road.pts, r.road.cum, f); }

  // --------------------------------------------------------------- features
  _features(r) {
    const def = r.def, t = def.terrain, rng = r.rng, C = this.C;
    const liquid = t.liquid;
    const avoidF = []; // road fractions with things on them

    // Boss arena
    const bossDef = BOSSES[def.boss];
    const bp = this.roadPoint(r, def.bossAt ?? 0.86);
    r.arena = { x: bp.x, z: bp.z, r: BOSS.arenaRadius, boss: def.boss, swim: !!(bossDef && bossDef.swim) };
    avoidF.push(def.bossAt ?? 0.86);

    // Shops & quest givers sit in the MIDDLE of the road. (No walking!)
    for (const s of def.shops || []) {
      const p = this.roadPoint(r, s.at);
      r.shops.push({ ...s, x: p.x, z: p.z, dx: p.dx, dz: p.dz, region: r });
      avoidF.push(s.at);
    }
    for (const q of def.quests || []) {
      const p = this.roadPoint(r, q.at);
      r.questSpots.push({ quest: q, x: p.x, z: p.z, dx: p.dx, dz: p.dz, region: r });
      avoidF.push(q.at);
    }
    if (!r.entry) avoidF.push(0);

    const padH = (minAbove) => (liquid && !r.arena.swim ? liquid.level + minAbove : -Infinity);
    for (const s of r.shops) r.pads.push({ x: s.x, z: s.z, r: 14, mode: 'road', min: liquid ? liquid.level + 0.8 : -Infinity });
    for (const q of r.questSpots) r.pads.push({ x: q.x, z: q.z, r: 11, mode: 'road', min: liquid ? liquid.level + 0.8 : -Infinity });
    if (!r.entry) { const p = this.roadPoint(r, 0.0); r.pads.push({ x: p.x, z: p.z, r: 12, mode: 'road', min: -Infinity }); }
    r.pads.push({ x: r.arena.x, z: r.arena.z, r: r.arena.r * 0.85, mode: 'road', min: padH(1.0), arena: true });

    // Pick road fractions for river/chasm crossings away from shops etc.
    const pickFractions = (count, lo, hi, margin = 0.07) => {
      const out = [];
      for (let i = 0; i < count; i++) {
        let f = lo + (hi - lo) * (i + 0.5) / count;
        for (let tries = 0; tries < 20; tries++) {
          if (avoidF.every((a) => Math.abs(a - f) > margin)) break;
          f += 0.013 * (tries % 2 ? -tries : tries);
        }
        out.push(clamp(f, 0.05, 0.95));
      }
      return out;
    };

    // Rivers: wiggly channels that cross the road (filled with the region's liquid)
    if (t.rivers) {
      for (const f of pickFractions(t.rivers.count, 0.18, 0.8)) {
        const p = this.roadPoint(r, f);
        const ang = Math.atan2(p.dz, p.dx) + Math.PI / 2 + (rng() - 0.5) * 0.7;
        const nx = Math.cos(ang), nz = Math.sin(ang);
        const pts = [];
        const phase = rng() * 6, amp = 10 + rng() * 10;
        for (let s = -1; s <= 1.001; s += 0.08) {
          const w = Math.sin(s * 7 + phase) * amp * Math.min(1, Math.abs(s) * 4);
          pts.push({ x: p.x + nx * s * C + p.dx * w, z: p.z + nz * s * C + p.dz * w });
        }
        r.rivers.push({ pts, width: t.rivers.width, depth: t.rivers.depth });
      }
    }
    // Chasms: straight gaps across the road with a launch ramp before them
    if (t.chasms) {
      for (const f of pickFractions(t.chasms.count, t.chasms.from ?? 0.22, t.chasms.to ?? 0.78, 0.09)) {
        const p = this.roadPoint(r, f);
        const a = r.road.pts[0], b = r.road.pts[r.road.pts.length - 1];
        const dl = Math.hypot(b.x - a.x, b.z - a.z) || 1;
        r.chasms.push({ x: p.x, z: p.z, tx: (b.x - a.x) / dl, tz: (b.z - a.z) / dl, width: t.chasms.width * (0.9 + rng() * 0.2), depth: t.chasms.depth, lip: t.chasms.lip, ramp: t.chasms.ramp ?? 24 });
      }
    }
    // Platforms: raised flat squares
    if (t.platforms) {
      for (let i = 0; i < t.platforms.count; i++) {
        const s = rng.range(t.platforms.size[0], t.platforms.size[1]);
        r.platforms.push({ x: rng.range(r.x0 + 30, r.x1 - 30), z: rng.range(r.z0 + 30, r.z1 - 30), hw: s / 2, hd: rng.range(t.platforms.size[0], t.platforms.size[1]) / 2, h: t.platforms.height });
      }
    }
    // Pools (lava pits, swamp ponds)
    if (t.pools) {
      let made = 0;
      for (let tries = 0; tries < 400 && made < t.pools.count; tries++) {
        const rad = rng.range(t.pools.radius[0], t.pools.radius[1]);
        const x = rng.range(r.x0 + 20, r.x1 - 20), z = rng.range(r.z0 + 20, r.z1 - 20);
        const allowRoad = t.road && t.road.fixedHeight != null && liquid && t.road.fixedHeight < liquid.level;
        if (!allowRoad && this.distToRoad(r, x, z) < r.road.width / 2 + rad + 3) continue;
        if (r.pads.some((p) => Math.hypot(p.x - x, p.z - z) < p.r + rad + 4)) continue;
        r.pools.push({ x, z, r: rad, depth: t.pools.depth });
        made++;
      }
    }
    // City blocks (flooded city)
    if (def.city) {
      const cfg = def.city, pitch = cfg.block + cfg.street;
      for (let bx = r.x0 + cfg.street; bx + cfg.block < r.x1 - 10; bx += pitch) {
        for (let bz = r.z0 + cfg.street; bz + cfg.block < r.z1 - 10; bz += pitch) {
          const n = rng() < 0.4 ? 2 : 1;
          for (let k = 0; k < n; k++) {
            const w = n === 1 ? cfg.block * rng.range(0.6, 0.95) : cfg.block * 0.45;
            const d = cfg.block * rng.range(0.6, 0.95);
            const x = bx + (n === 1 ? cfg.block / 2 : cfg.block * (0.25 + 0.5 * k)), z = bz + cfg.block / 2;
            const reach = Math.max(w, d) / 2 + 3;
            if (this.distToRoad(r, x, z) < r.road.width / 2 + reach) continue;
            if (r.pads.some((p) => Math.hypot(p.x - x, p.z - z) < p.r + reach + 6)) continue;
            if (Math.hypot(r.arena.x - x, r.arena.z - z) < r.arena.r + reach) continue;
            r.buildings.push({ x, z, w, d, h: rng.range(cfg.minHeight, cfg.maxHeight), tilt: (rng() - 0.5) * 0.12 });
          }
        }
      }
    }
    // Demon nests: away from the road, but not too far
    let made = 0;
    for (let tries = 0; tries < 600 && made < (def.nests || 0); tries++) {
      const x = rng.range(r.x0 + 40, r.x1 - 40), z = rng.range(r.z0 + 40, r.z1 - 40);
      const dr = this.distToRoad(r, x, z);
      if (dr < 30 || dr > 110) continue;
      if (r.nests.some((n) => Math.hypot(n.x - x, n.z - z) < 70)) continue;
      if (r.pads.some((p) => Math.hypot(p.x - x, p.z - z) < p.r + 40)) continue;
      if (r.chasms.some((c) => Math.abs((x - c.x) * c.tx + (z - c.z) * c.tz) < c.width + 30)) continue;
      if (r.buildings.some((b) => Math.abs(b.x - x) < b.w / 2 + 8 && Math.abs(b.z - z) < b.d / 2 + 8)) continue;
      r.nests.push({ id: `${r.id}-nest-${made}`, x, z });
      r.pads.push({ x, z, r: 9, mode: 'raise', min: liquid && liquid.type !== 'water' ? liquid.level + 0.6 : -Infinity });
      made++;
    }
  }

  distToRoad(r, x, z) {
    return distToPolyline(x, z, r.road.pts, null);
  }

  // ------------------------------------------------- height of one region
  baseHeight(r, x, z) {
    const t = r.def.terrain;
    let h = t.base;
    if (t.hills) h += fbm(this.noise, x / t.hills.scale, z / t.hills.scale, 3) * t.hills.amp;
    if (t.ridges) {
      const n = 1 - Math.abs(this.noise2(x / t.ridges.scale, z / t.ridges.scale));
      h += (n * n - 0.45) * t.ridges.amp;
    }
    return h;
  }

  regionHeight(r, x, z, info) {
    const t = r.def.terrain, liquid = t.liquid;
    let h = this.baseHeight(r, x, z);
    if (t.bumps) h += this.noise(x / t.bumps.scale + 50, z / t.bumps.scale) * t.bumps.amp;

    for (const p of r.platforms) {
      const dx = Math.abs(x - p.x) - p.hw, dz = Math.abs(z - p.z) - p.hd;
      const d = Math.max(dx, dz);
      if (d < 4) h = lerp(h, Math.max(h, p.h), smoothstep(4, 0, d));
    }

    // Road
    const road = r.road;
    distToPolyline(x, z, road.pts, road.cum, tmp);
    const half = road.width / 2;
    let roadW = 0;
    if (tmp.d < half + road.shoulder) {
      const target = road.fixedHeight != null ? road.fixedHeight : this.baseHeight(r, tmp.px, tmp.pz);
      const w = smoothstep(half + road.shoulder, half - 1, tmp.d) * road.flatten;
      h = lerp(h, target, w);
      roadW = smoothstep(half + 1, half - 1, tmp.d);
    }

    // Rivers
    for (const rv of r.rivers) {
      const d = distToPolyline(x, z, rv.pts, null);
      const edge = rv.width / 2;
      if (d < edge + 8) {
        const bottom = (liquid ? liquid.level : 0) - rv.depth;
        h = lerp(h, Math.min(h, bottom), smoothstep(edge + 8, edge - 2, d));
        if (d < edge) roadW = 0;
      }
    }
    // Pools
    for (const p of r.pools) {
      const d = Math.hypot(x - p.x, z - p.z);
      if (d < p.r + 6) {
        const bottom = (liquid ? liquid.level : 0) - p.depth;
        h = lerp(h, Math.min(h, bottom), smoothstep(p.r + 6, p.r - 3, d));
      }
    }
    // Chasms (with a launch ramp on the approach side).
    // Three passes so neighbouring chasms never fill each other in.
    if (r.chasms.length) {
      for (const c of r.chasms) {
        if (c.h0 === undefined) c.h0 = this.baseHeight(r, c.x, c.z);
        const s = (x - c.x) * c.tx + (z - c.z) * c.tz;
        const zone = c.width / 2 + c.ramp + 18;
        if (Math.abs(s) < zone + 12) h = lerp(h, c.h0, smoothstep(zone + 12, zone, Math.abs(s)));
      }
      for (const c of r.chasms) {
        const s = (x - c.x) * c.tx + (z - c.z) * c.tz, hw = c.width / 2;
        if (s > -hw - c.ramp && s < -hw) { const u = (s + hw + c.ramp) / c.ramp; h += c.lip * u * u; } // steeper toward the edge
      }
      for (const c of r.chasms) {
        const s = (x - c.x) * c.tx + (z - c.z) * c.tz, hw = c.width / 2;
        if (Math.abs(s) < hw + 1.5) { h = lerp(h, -c.depth, smoothstep(hw + 1.5, hw - 1.5, Math.abs(s))); roadW = 0; }
      }
    }
    // Pads: flat spots for shops, quest givers, nests and arenas
    for (const p of r.pads) {
      const d = Math.hypot(x - p.x, z - p.z);
      if (d < p.r + 10) {
        let target = p.mode === 'road'
          ? (road.fixedHeight != null ? road.fixedHeight : this.baseHeight(r, p.x, p.z))
          : h;
        target = Math.max(target, p.min);
        const w = smoothstep(p.r + 10, p.r, d);
        h = lerp(h, target, w);
        if (p.arena && d < p.r) roadW = Math.max(roadW, 0.3);
      }
    }
    if (info) info.road = roadW;
    return h;
  }
}
