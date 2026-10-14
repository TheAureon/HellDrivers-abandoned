// Cliff walls between regions and around the world edge, with gaps (passages)
// between regions that follow each other. Locked passages get a glowing barrier.
import * as THREE from 'three';
import { WORLD } from '../settings/world.js';
import { addStaticBox } from '../core/physics.js';
import { buildGeometry, flatMaterial } from '../core/models.js';
import { makeRng } from '../core/util.js';

export class Walls {
  constructor(scene, physicsWorld, layout, terrain) {
    this.scene = scene;
    this.world = physicsWorld;
    this.barriers = [];
    this.terrain = terrain;
    const L = layout, C = L.C, gap = WORLD.passageWidth;
    const segs = [];
    // Vertical borders (constant x)
    for (let c = 0; c <= L.cols; c++) {
      for (let r = 0; r < L.rows; r++) {
        const a = L.cellRegion(c - 1, r), b = L.cellRegion(c, r);
        const x = c * C, z0 = r * C, z1 = (r + 1) * C;
        const p = L.passages.find((ps) => ps.axis === 'x' && Math.abs(ps.x - x) < 1 && ps.z > z0 && ps.z < z1);
        if (p && a && b) {
          segs.push({ x0: x, z0, x1: x, z1: p.z - gap / 2 }, { x0: x, z0: p.z + gap / 2, x1: x, z1 });
          this._barrier(p, x, p.z, 'x');
        } else if (a !== null || b !== null) segs.push({ x0: x, z0, x1: x, z1 });
      }
    }
    // Horizontal borders (constant z)
    for (let r = 0; r <= L.rows; r++) {
      for (let c = 0; c < L.cols; c++) {
        const a = L.cellRegion(c, r - 1), b = L.cellRegion(c, r);
        const z = r * C, x0 = c * C, x1 = (c + 1) * C;
        const p = L.passages.find((ps) => ps.axis === 'z' && Math.abs(ps.z - z) < 1 && ps.x > x0 && ps.x < x1);
        if (p && a && b) {
          segs.push({ x0, z0: z, x1: p.x - gap / 2, z1: z }, { x0: p.x + gap / 2, z0: z, x1, z1: z });
          this._barrier(p, p.x, z, 'z');
        } else if (a !== null || b !== null) segs.push({ x0, z0: z, x1, z1: z });
      }
    }

    // Colliders: tall invisible boxes
    for (const s of segs) {
      const len = Math.hypot(s.x1 - s.x0, s.z1 - s.z0);
      if (len < 1) continue;
      const cx = (s.x0 + s.x1) / 2, cz = (s.z0 + s.z1) / 2;
      const horizontal = Math.abs(s.z1 - s.z0) < 0.01;
      addStaticBox(physicsWorld, cx, 0, cz, horizontal ? len / 2 + 3 : 3, 200, horizontal ? 3 : len / 2 + 3);
    }

    // Visuals: a jagged line of rock columns
    const rng = makeRng(99);
    const geo = buildGeometry([['box', 1, 1, 1, 0, 0.5, 0, '#ffffff']]);
    const cols = [];
    for (const s of segs) {
      const len = Math.hypot(s.x1 - s.x0, s.z1 - s.z0);
      const n = Math.ceil(len / 6);
      for (let i = 0; i <= n; i++) {
        const t = i / n;
        const x = s.x0 + (s.x1 - s.x0) * t + (rng() - 0.5) * 3, z = s.z0 + (s.z1 - s.z0) * t + (rng() - 0.5) * 3;
        const r = L.regionAt(x + 1, z + 1) || L.regions[0];
        cols.push({ x, z, h: terrain.heightAt(x, z), w: 6 + rng() * 6, d: 6 + rng() * 6, hh: WORLD.wallHeight * (0.6 + rng() * 0.7), rot: rng() * 0.6, color: r.def.palette.rock });
      }
    }
    const mesh = new THREE.InstancedMesh(geo, flatMaterial(), cols.length);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), p = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
    const color = new THREE.Color();
    cols.forEach((c, i) => {
      q.setFromAxisAngle(up, c.rot);
      p.set(c.x, c.h - 6, c.z);
      sc.set(c.w, c.hh + 6, c.d);
      m.compose(p, q, sc);
      mesh.setMatrixAt(i, m);
      mesh.setColorAt(i, color.set(c.color).multiplyScalar(0.55 + rng() * 0.2));
    });
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    scene.add(mesh);
  }

  _barrier(passage, x, z, axis) {
    const gap = WORLD.passageWidth;
    const geo = new THREE.BoxGeometry(axis === 'x' ? 1.2 : gap, 26, axis === 'x' ? gap : 1.2);
    const mat = new THREE.MeshBasicMaterial({ color: '#ff2a1a', transparent: true, opacity: 0.45, depthWrite: false });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, this.terrain.heightAt(x, z) + 8, z);
    this.scene.add(mesh);
    const { body } = addStaticBox(this.world, x, 0, z, axis === 'x' ? 1.5 : gap / 2, 200, axis === 'x' ? gap / 2 : 1.5);
    this.barriers.push({ passage, mesh, mat, body, open: false, x, z });
  }

  setOpen(barrier) {
    if (barrier.open) return;
    barrier.open = true;
    this.scene.remove(barrier.mesh);
    this.world.removeRigidBody(barrier.body);
  }

  animate(t) {
    for (const b of this.barriers) if (!b.open) b.mat.opacity = 0.35 + Math.sin(t * 3 + b.x) * 0.12;
  }
}
