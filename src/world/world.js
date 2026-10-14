// Puts the whole world together from the region data.
import * as THREE from 'three';
import { Layout } from './layout.js';
import { Terrain } from './terrain.js';
import { Walls } from './walls.js';
import { Props } from './props.js';
import { buildGeometry, flatMaterial } from '../core/models.js';
import { addStaticBox } from '../core/physics.js';
import { makeRng, hashString } from '../core/util.js';

export class GameWorld {
  constructor(scene, physicsWorld, regionDefs) {
    const t0 = performance.now();
    this.layout = new Layout(regionDefs);
    this.terrain = new Terrain(this.layout);
    this.terrain.buildMeshes(scene);
    this.terrain.buildCollider(physicsWorld);
    this.walls = new Walls(scene, physicsWorld, this.layout, this.terrain);
    this.props = new Props(scene, physicsWorld, this.layout, this.terrain);
    this._buildings(scene, physicsWorld);
    this._arenas(scene);
    console.log(`World built in ${Math.round(performance.now() - t0)} ms`);
  }

  get regions() { return this.layout.regions; }
  regionAt(x, z) { return this.layout.regionAt(x, z); }
  heightAt(x, z) { return this.terrain.heightAt(x, z); }

  _buildings(scene, physicsWorld) {
    for (const r of this.layout.regions) {
      if (!r.buildings.length) continue;
      const rng = makeRng(hashString(r.id + 'bld'));
      const pal = r.def.palette;
      const prims = [];
      const shades = [pal.prop, pal.rock, '#4a5058', '#3a4448', '#5a5048'];
      for (const b of r.buildings) {
        const base = -7, top = b.h;
        const col = rng.pick(shades);
        const yc = (base + top) / 2, hh = top - base;
        prims.push(['box', b.w, hh, b.d, b.x, yc, b.z, col, b.tilt * 57, 0, b.tilt * 40]);
        // window rows
        for (let y = 1.5; y < top - 1; y += 3.2) {
          const lit = rng() < 0.3 ? '#ffd070' : '#1a2024';
          prims.push(['box', b.w + 0.1, 1.1, b.d * 0.8, b.x, y, b.z, lit]);
          prims.push(['box', b.w * 0.8, 1.1, b.d + 0.1, b.x, y, b.z, rng() < 0.3 ? '#ffd070' : '#1a2024']);
        }
        prims.push(['box', b.w * 0.4, 2, b.d * 0.4, b.x, top + 1, b.z, '#2a2a2a']);
        addStaticBox(physicsWorld, b.x, yc, b.z, b.w / 2, hh / 2, b.d / 2);
      }
      const mesh = new THREE.Mesh(buildGeometry(prims), flatMaterial());
      mesh.castShadow = false;
      mesh.receiveShadow = true;
      scene.add(mesh);
    }
  }

  _arenas(scene) {
    for (const r of this.layout.regions) {
      const a = r.arena, prims = [];
      const n = 28;
      for (let i = 0; i < n; i++) {
        const ang = (i / n) * Math.PI * 2;
        const x = a.x + Math.cos(ang) * a.r, z = a.z + Math.sin(ang) * a.r;
        const h = this.terrain.heightAt(x, z);
        const tall = i % 2 ? 4 : 7;
        prims.push(['cone', 0.8, tall, 0, x, h + tall / 2 - 0.3, z, i % 2 ? r.def.palette.accent : '#e8e0c8']);
      }
      const mesh = new THREE.Mesh(buildGeometry(prims), flatMaterial());
      scene.add(mesh);
    }
  }
}
