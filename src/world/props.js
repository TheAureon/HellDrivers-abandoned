// Scenery. Regions list which kinds they want in their data file.
// 'solid' props block the car; 'smash' props explode into bits when you hit them.
// Colors starting with @ come from the region's palette.
import * as THREE from 'three';
import { buildGeometry, flatMaterial } from '../core/models.js';
import { addStaticBall, addStaticCylinder, addStaticBox } from '../core/physics.js';
import { makeRng, hashString } from '../core/util.js';

export const PROP_KINDS = {
  rock: { solid: 'ball', radius: 1, model: [['ico', 1, 0, 0, 0, 0.3, 0, '@rock'], ['ico', 0.6, 0, 0, 0.6, 0.1, 0.3, '@rock']] },
  deadtree: { smash: true, radius: 0.6, scale: [0.8, 1.6], model: [['cyl', 0.15, 3, 0.25, 0, 1.5, 0, '@prop'], ['box', 0.12, 1.4, 0.12, 0.4, 2.6, 0, '@prop', 0, 0, -40], ['box', 0.1, 1.0, 0.1, -0.35, 2.3, 0.1, '@prop', 0, 0, 45]] },
  bones: { smash: true, radius: 0.8, scale: [0.8, 1.4], model: [['box', 1.4, 0.18, 0.18, 0, 0.1, 0, '#e8e0c8', 0, 30, 0], ['box', 1.1, 0.18, 0.18, 0, 0.2, 0.2, '#d8d0b8', 0, -40, 0], ['ico', 0.32, 0, 0, 0.3, 0.3, -0.3, '#f0e8d8']] },
  wreck: { solid: 'box', half: [1.0, 0.8, 2.0], model: [['box', 2.0, 0.8, 4.0, 0, 0.5, 0, '#5a3a2a', 0, 0, 8], ['box', 1.6, 0.6, 1.6, 0, 1.1, -0.3, '#4a2a1a', 0, 0, 8], ['cyl', 0.4, 0.3, 0.4, 1.0, 0.3, 1.3, '#1a1a1a', 0, 0, 90]] },
  chimney: { solid: 'cyl', radius: 1.4, height: 10, scale: [0.8, 1.6], model: [['cyl', 1.2, 10, 1.6, 0, 5, 0, '@rock'], ['cyl', 1.3, 0.6, 1.3, 0, 10, 0, '#ff6a1a']] },
  ribs: { model: [['box', 0.8, 9, 0.8, -5, 4, 0, '#e8e0c8', 0, 0, -15], ['box', 0.8, 9, 0.8, 5, 4, 0, '#e8e0c8', 0, 0, 15], ['box', 6, 0.8, 0.8, -2.2, 8.6, 0, '#e8e0c8', 0, 0, 10], ['box', 6, 0.8, 0.8, 2.2, 8.6, 0, '#e8e0c8', 0, 0, -10]], scale: [0.8, 1.5] },
  skullrock: { solid: 'ball', radius: 4, model: [['ico', 4, 0, 0, 0, 3, 0, '#e8e0c8'], ['box', 4, 2, 3, 0, 0.5, 1.6, '#d8d0b8'], ['ico', 1.1, 0, 0, -1.4, 3.4, 3.2, '#1a1010'], ['ico', 1.1, 0, 0, 1.4, 3.4, 3.2, '#1a1010']], scale: [0.8, 1.3] },
  lamp: { smash: true, radius: 0.4, wet: true, model: [['cyl', 0.1, 6, 0.14, 0, 3, 0, '#3a3a3a'], ['box', 0.8, 0.2, 0.3, 0.3, 6, 0, '#3a3a3a'], ['box', 0.4, 0.2, 0.3, 0.6, 5.85, 0, '#ffe080']] },
  mushroom: { smash: true, radius: 0.7, scale: [0.6, 1.8], model: [['cyl', 0.2, 1.4, 0.3, 0, 0.7, 0, '#d8c8b0'], ['cone', 1.0, 0.8, 0, 0, 1.6, 0, '#b02040'], ['ico', 0.15, 0, 0, 0.4, 1.5, 0.5, '#ffe0e0']] },
  icespike: { solid: 'cyl', radius: 0.9, height: 7, scale: [0.6, 1.6], model: [['cone', 1.2, 8, 0, 0, 4, 0, '#d0f0ff'], ['cone', 0.6, 4, 0, 0.8, 2, 0.4, '#b0e0ff', 0, 0, -20]] },
  pipe: { solid: 'box', half: [0.8, 1.5, 6], model: [['cyl', 0.8, 12, 0.8, 0, 2.5, 0, '#5a5a62', 90, 0, 0], ['box', 0.5, 2.5, 0.5, 0, 1.0, -4, '#3a3a3a'], ['box', 0.5, 2.5, 0.5, 0, 1.0, 4, '#3a3a3a'], ['cyl', 0.95, 0.4, 0.95, 0, 2.5, 0, '#ffb020', 90, 0, 0]] },
  pillar: { solid: 'box', half: [1.2, 8, 1.2], model: [['box', 2.4, 14, 2.4, 0, 7, 0, '@rock'], ['box', 3.2, 1, 3.2, 0, 14, 0, '@rock'], ['box', 3.2, 1, 3.2, 0, 0.5, 0, '@rock']], scale: [0.7, 1.4] },
  crystal: { smash: true, radius: 1, scale: [0.6, 1.8], model: [['cone', 0.7, 3.4, 0, 0, 1.7, 0, '#c0d0ff'], ['cone', 0.5, 2.4, 0, 0.6, 1.0, 0.2, '#e0c0ff', 0, 0, -25], ['cone', 0.4, 2.0, 0, -0.5, 0.9, -0.2, '#a0ffff', 0, 0, 25]] },
  sign: { smash: true, radius: 0.5, model: [['cyl', 0.07, 2.6, 0.07, 0, 1.3, 0, '#5a5a5a'], ['cyl', 0.6, 0.08, 0.6, 0, 2.6, 0, '#e02020', 90, 0, 0], ['box', 0.8, 0.18, 0.1, 0, 2.6, 0.05, '#ffffff']] },
};

export class Props {
  constructor(scene, physicsWorld, layout, terrain) {
    this.scene = scene;
    this.smashables = []; // {x, z, r, mesh, index, alive, color}
    this.grid = new Map();
    this.cell = 16;
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
    for (const r of layout.regions) {
      const pal = r.def.palette;
      const colorMap = (c) => (c && c[0] === '@' ? pal[c.slice(1)] || '#ff00ff' : c);
      const rng = makeRng(hashString(r.id + 'props'));
      const liquid = r.def.terrain.liquid;
      for (const spec of r.def.props || []) {
        const kind = PROP_KINDS[spec.kind];
        if (!kind) { console.warn('Unknown prop kind', spec.kind); continue; }
        const placed = [];
        for (let tries = 0; tries < spec.count * 6 && placed.length < spec.count; tries++) {
          const x = rng.range(r.x0 + 10, r.x1 - 10), z = rng.range(r.z0 + 10, r.z1 - 10);
          const sc = spec.size ? rng.range(spec.size[0], spec.size[1]) : kind.scale ? rng.range(kind.scale[0], kind.scale[1]) : 1;
          const reach = (kind.radius || (kind.half ? Math.max(kind.half[0], kind.half[2]) : 2)) * sc;
          if (layout.distToRoad(r, x, z) < r.road.width / 2 + reach + 3) continue;
          if (r.pads.some((pd) => Math.hypot(pd.x - x, pd.z - z) < pd.r + reach + 4)) continue;
          if (r.buildings.some((b) => Math.abs(b.x - x) < b.w / 2 + reach && Math.abs(b.z - z) < b.d / 2 + reach)) continue;
          if (Math.hypot(r.arena.x - x, r.arena.z - z) < r.arena.r + reach) continue;
          const h = terrain.heightAt(x, z);
          if (liquid && h < liquid.level + 0.2 && !kind.wet) continue;
          if (r.chasms.some((c) => Math.abs((x - c.x) * c.tx + (z - c.z) * c.tz) < c.width / 2 + reach + 2)) continue;
          placed.push({ x, z, h, sc, rot: rng() * Math.PI * 2 });
        }
        if (!placed.length) continue;
        const geo = buildGeometry(kind.model, colorMap);
        const mesh = new THREE.InstancedMesh(geo, flatMaterial(), placed.length);
        mesh.castShadow = !kind.smash;
        mesh.receiveShadow = true;
        placed.forEach((pl, i) => {
          q.setFromAxisAngle(up, pl.rot);
          s.set(pl.sc, pl.sc, pl.sc);
          p.set(pl.x, pl.h - 0.2, pl.z);
          m4.compose(p, q, s);
          mesh.setMatrixAt(i, m4);
          if (kind.solid === 'ball') addStaticBall(physicsWorld, pl.x, pl.h + (kind.radius * pl.sc) * 0.35, pl.z, kind.radius * pl.sc * 0.9);
          else if (kind.solid === 'cyl') addStaticCylinder(physicsWorld, pl.x, pl.h + (kind.height * pl.sc) / 2, pl.z, (kind.height * pl.sc) / 2, kind.radius * pl.sc);
          else if (kind.solid === 'box') addStaticBox(physicsWorld, pl.x, pl.h + kind.half[1] * pl.sc, pl.z, kind.half[0] * pl.sc, kind.half[1] * pl.sc, kind.half[2] * pl.sc, pl.rot);
          if (kind.smash) {
            const it = { x: pl.x, z: pl.z, y: pl.h, r: kind.radius * pl.sc, mesh, index: i, alive: true, color: colorMap(kind.model[kind.model.length > 1 ? 1 : 0][7]), sc: pl.sc };
            this.smashables.push(it);
            const key = this._key(pl.x, pl.z);
            if (!this.grid.has(key)) this.grid.set(key, []);
            this.grid.get(key).push(it);
          }
        });
        mesh.instanceMatrix.needsUpdate = true;
        mesh.computeBoundingSphere();
        scene.add(mesh);
      }
    }
  }

  _key(x, z) { return Math.floor(x / this.cell) * 10000 + Math.floor(z / this.cell); }

  // Smashable props near a point
  near(x, z, radius, cb) {
    const c0 = Math.floor((x - radius) / this.cell), c1 = Math.floor((x + radius) / this.cell);
    const r0 = Math.floor((z - radius) / this.cell), r1 = Math.floor((z + radius) / this.cell);
    for (let c = c0; c <= c1; c++) for (let r = r0; r <= r1; r++) {
      const list = this.grid.get(c * 10000 + r);
      if (list) for (const it of list) if (it.alive) cb(it);
    }
  }

  smash(it) {
    it.alive = false;
    const m = new THREE.Matrix4().makeScale(0, 0, 0);
    it.mesh.setMatrixAt(it.index, m);
    it.mesh.instanceMatrix.needsUpdate = true;
  }
}
