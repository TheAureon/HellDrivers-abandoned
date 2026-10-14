// Builds the ground: a height grid for the whole world (blended between
// regions), flat-shaded 3D chunks, liquid surfaces, and the physics floor.
import * as THREE from 'three';
import { WORLD } from '../settings/world.js';
import { LIQUIDS } from '../settings/vehicle.js';
import { R, GROUP, groups } from '../core/physics.js';
import { clamp, smoothstep, lerp } from '../core/util.js';

export class Terrain {
  constructor(layout) {
    this.layout = layout;
    this.sp = WORLD.sampleSpacing;
    this.nx = Math.round(layout.width / this.sp) + 1;
    this.nz = Math.round(layout.depth / this.sp) + 1;
    this.heights = new Float32Array(this.nx * this.nz);
    this.road = new Uint8Array(this.nx * this.nz);
    this._generate();
  }

  _generate() {
    const L = this.layout, B = WORLD.borderBlend, C = L.C;
    const info = { road: 0 };
    for (let iz = 0; iz < this.nz; iz++) {
      for (let ix = 0; ix < this.nx; ix++) {
        const x = ix * this.sp, z = iz * this.sp;
        const col = clamp(Math.floor(x / C), 0, L.cols - 1), row = clamp(Math.floor(z / C), 0, L.rows - 1);
        let hSum = 0, wSum = 0, roadSum = 0;
        for (let dc = -1; dc <= 1; dc++) {
          for (let dr = -1; dr <= 1; dr++) {
            const r = L.cellRegion(col + dc, row + dr);
            if (!r) continue;
            // signed distance from this point to the region's square (negative = inside)
            const ddx = Math.max(r.x0 - x, x - r.x1), ddz = Math.max(r.z0 - z, z - r.z1);
            const sd = ddx > 0 && ddz > 0 ? Math.hypot(ddx, ddz) : Math.max(ddx, ddz);
            if (sd > B) continue;
            const w = smoothstep(B, -B, sd);
            if (w <= 0) continue;
            hSum += L.regionHeight(r, x, z, info) * w;
            roadSum += info.road * w;
            wSum += w;
          }
        }
        const i = iz * this.nx + ix;
        this.heights[i] = wSum > 0 ? hSum / wSum : 0;
        this.road[i] = wSum > 0 ? Math.round((roadSum / wSum) * 255) : 0;
      }
    }
  }

  // Height at any point (matches the physics floor's triangles exactly)
  heightAt(x, z) {
    const fx = clamp(x / this.sp, 0, this.nx - 1.001), fz = clamp(z / this.sp, 0, this.nz - 1.001);
    const ix = Math.floor(fx), iz = Math.floor(fz);
    const u = fx - ix, v = fz - iz;
    const i = iz * this.nx + ix;
    const h00 = this.heights[i], h01x = this.heights[i + 1], h10z = this.heights[i + this.nx], h11 = this.heights[i + this.nx + 1];
    if (v >= u) return h00 + v * (h10z - h00) + u * (h11 - h10z);
    return h00 + u * (h01x - h00) + v * (h11 - h01x);
  }

  normalAt(x, z, out = new THREE.Vector3()) {
    const e = 1.5;
    const hl = this.heightAt(x - e, z), hr = this.heightAt(x + e, z);
    const hd = this.heightAt(x, z - e), hu = this.heightAt(x, z + e);
    return out.set(hl - hr, 2 * e, hd - hu).normalize();
  }

  roadAt(x, z) {
    const ix = clamp(Math.round(x / this.sp), 0, this.nx - 1), iz = clamp(Math.round(z / this.sp), 0, this.nz - 1);
    return this.road[iz * this.nx + ix] / 255;
  }

  liquidAt(x, z) {
    const r = this.layout.regionAt(x, z);
    return r ? r.def.terrain.liquid || null : null;
  }

  // What's under this point: { region, liquid (or null), depth (how deep the liquid is), surface }
  groundInfo(x, z) {
    const r = this.layout.regionAt(x, z);
    const h = this.heightAt(x, z);
    const lq = r.def.terrain.liquid;
    const submerged = lq && h < lq.level;
    return { region: r, height: h, liquid: submerged ? lq : null, liquidLevel: lq ? lq.level : -Infinity, depth: submerged ? lq.level - h : 0, surface: r.def.terrain.surface || 'dirt' };
  }

  // ------------------------------------------------------- 3D meshes
  buildMeshes(scene) {
    const L = this.layout, cs = WORLD.chunkSamples, sp = this.sp;
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
    this.chunks = [];
    const colCache = new Map();
    const col = (hex) => { if (!colCache.has(hex)) colCache.set(hex, new THREE.Color(hex)); return colCache.get(hex); };
    const c = new THREE.Color(), tmp = new THREE.Color();
    const n = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), d = new THREE.Vector3();
    const noise = L.noise;
    for (let cz = 0; cz < this.nz - 1; cz += cs) {
      for (let cx = 0; cx < this.nx - 1; cx += cs) {
        const ex = Math.min(cx + cs, this.nx - 1), ez = Math.min(cz + cs, this.nz - 1);
        const tris = (ex - cx) * (ez - cz) * 2;
        const pos = new Float32Array(tris * 9), cols = new Float32Array(tris * 9);
        let p = 0;
        const emit = (x1, z1, x2, z2, x3, z3) => {
          const h1 = this.heights[z1 * this.nx + x1], h2 = this.heights[z2 * this.nx + x2], h3 = this.heights[z3 * this.nx + x3];
          const wx = ((x1 + x2 + x3) / 3) * sp, wz = ((z1 + z2 + z3) / 3) * sp, wh = (h1 + h2 + h3) / 3;
          a.set(x1 * sp, h1, z1 * sp); b.set(x2 * sp, h2, z2 * sp); d.set(x3 * sp, h3, z3 * sp);
          b.sub(a); d.sub(a);
          n.crossVectors(b, d).normalize();
          const slope = Math.abs(n.y);
          const r = L.regionAt(wx, wz), pal = r.def.palette;
          const roadW = (this.road[z1 * this.nx + x1] + this.road[z2 * this.nx + x2] + this.road[z3 * this.nx + x3]) / (3 * 255);
          const nv = noise(wx / 37, wz / 37);
          c.copy(col(pal.ground)).lerp(col(pal.ground2), nv * 0.5 + 0.5);
          if (slope < 0.78) c.lerp(col(pal.rock), smoothstep(0.78, 0.55, slope));
          if (roadW > 0.5) c.copy(col(pal.road));
          const lq = r.def.terrain.liquid;
          if (lq) {
            const lc = col(LIQUIDS[lq.type]?.color || '#ff0000');
            if (wh < lq.level - 0.1) c.lerp(lc, 0.35).multiplyScalar(0.55);
            else if ((lq.type === 'lava' || lq.type === 'slag') && wh < lq.level + 1.2) c.lerp(col('#5a1408'), 0.6);
          }
          const j = 0.94 + Math.random() * 0.12;
          c.multiplyScalar(j);
          for (const [vx, vz, vh] of [[x1, z1, h1], [x2, z2, h2], [x3, z3, h3]]) {
            pos[p] = vx * sp; pos[p + 1] = vh; pos[p + 2] = vz * sp;
            cols[p] = c.r; cols[p + 1] = c.g; cols[p + 2] = c.b;
            p += 3;
          }
        };
        for (let iz = cz; iz < ez; iz++) {
          for (let ix = cx; ix < ex; ix++) {
            // Same diagonal split as the physics heightfield
            emit(ix, iz, ix, iz + 1, ix + 1, iz + 1);
            emit(ix, iz, ix + 1, iz + 1, ix + 1, iz);
          }
        }
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
        g.computeVertexNormals();
        g.computeBoundingSphere();
        const mesh = new THREE.Mesh(g, mat);
        mesh.receiveShadow = true;
        mesh.matrixAutoUpdate = false;
        scene.add(mesh);
        this.chunks.push(mesh);
      }
    }
    this._buildLiquids(scene);
  }

  _buildLiquids(scene) {
    this.liquidMats = [];
    for (const r of this.layout.regions) {
      const lq = r.def.terrain.liquid;
      if (!lq) continue;
      const def = LIQUIDS[lq.type];
      const hot = lq.type === 'lava' || lq.type === 'slag';
      const geo = new THREE.PlaneGeometry(this.layout.C, this.layout.C, 1, 1);
      geo.rotateX(-Math.PI / 2);
      const mat = hot
        ? new THREE.MeshBasicMaterial({ color: def.color })
        : new THREE.MeshLambertMaterial({ color: def.color, transparent: true, opacity: lq.type === 'water' ? 0.78 : 0.9 });
      const m = new THREE.Mesh(geo, mat);
      m.position.set(r.cx, lq.level, r.cz);
      scene.add(m);
      this.liquidMats.push({ mat, hot, base: new THREE.Color(def.color), phase: r.idx });
    }
  }

  animate(t) {
    for (const l of this.liquidMats || []) {
      if (l.hot) l.mat.color.copy(l.base).multiplyScalar(0.85 + Math.sin(t * 1.7 + l.phase) * 0.15);
    }
  }

  // ------------------------------------------------------- physics floor
  buildCollider(world) {
    // Rapier heightfield: index = row(z) + col(x) * (rows)
    const rows = this.nz, cols = this.nx;
    const data = new Float32Array(rows * cols);
    for (let iz = 0; iz < rows; iz++) for (let ix = 0; ix < cols; ix++) data[iz + ix * rows] = this.heights[iz * cols + ix];
    const sx = (cols - 1) * this.sp, sz = (rows - 1) * this.sp;
    const body = world.createRigidBody(R.RigidBodyDesc.fixed().setTranslation(sx / 2, 0, sz / 2));
    const desc = R.ColliderDesc.heightfield(rows - 1, cols - 1, data, { x: sx, y: 1, z: sz })
      .setCollisionGroups(groups(GROUP.WORLD, 0xffff)).setFriction(0.3);
    world.createCollider(desc, body);
  }
}

export function lerpColor(a, b, t) { return new THREE.Color(a).lerp(new THREE.Color(b), t); }
export { lerp };
