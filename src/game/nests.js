// Demon nests: glowing portals that keep spawning demons. Destroy all nests in
// a region to "clear" it (far fewer demons + a bonus).
import * as THREE from 'three';
import { buildGeometry, newFlatMaterial } from '../core/models.js';
import { weightedPick } from '../core/util.js';
import { play } from '../core/audio.js';

export class Nests {
  constructor(scene, layout, terrain, state, effects) {
    this.scene = scene;
    this.fx = effects;
    this.list = [];
    for (const r of layout.regions) {
      for (const n of r.nests) {
        const y = terrain.heightAt(n.x, n.z);
        const pal = r.def.palette;
        const prims = [
          ['cyl', 3.2, 0.6, 3.6, 0, 0.3, 0, pal.rock],
          ['cyl', 2.2, 0.2, 2.2, 0, 0.7, 0, '#ff2050'],
        ];
        for (let i = 0; i < 7; i++) {
          const a = (i / 7) * Math.PI * 2;
          prims.push(['cone', 0.4, 4.5, 0, Math.cos(a) * 2.8, 2.2, Math.sin(a) * 2.8, '#e8e0c8', Math.sin(a) * 18, 0, -Math.cos(a) * 18]);
        }
        const mat = newFlatMaterial();
        mat.emissive.set('#ff1040');
        mat.emissiveIntensity = 0.25;
        const mesh = new THREE.Mesh(buildGeometry(prims), mat);
        mesh.position.set(n.x, y, n.z);
        const portal = new THREE.Mesh(new THREE.TorusGeometry(1.4, 0.35, 5, 14), new THREE.MeshBasicMaterial({ color: '#ff2a60' }));
        portal.position.set(0, 2.6, 0);
        mesh.add(portal);
        const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.9, 0), new THREE.MeshBasicMaterial({ color: '#ffd0e0' }));
        core.position.set(0, 2.6, 0);
        mesh.add(core);
        scene.add(mesh);
        const maxHp = 260 + r.def.order * 110;
        const alive = !state.nestsDestroyed[n.id];
        mesh.visible = alive;
        this.list.push({ id: n.id, region: r, x: n.x, y: y + 2.2, z: n.z, radius: 2.8, hp: maxHp, maxHp, alive, mesh, portal, core, mat, spawnT: 2, flash: 0, spawned: 0 });
      }
    }
  }

  aliveIn(regionId) { return this.list.filter((n) => n.alive && n.region.id === regionId).length; }
  totalIn(regionId) { return this.list.filter((n) => n.region.id === regionId).length; }

  update(dt, ctx) {
    const { vehicle, demons, terrain, time, onDestroyed } = ctx;
    for (const n of this.list) {
      if (!n.alive) continue;
      const dist = Math.hypot(vehicle.pos.x - n.x, vehicle.pos.z - n.z);
      if (dist > 200) continue;
      n.portal.rotation.y += dt * 2;
      n.portal.rotation.x = Math.sin(time) * 0.3;
      n.core.scale.setScalar(1 + Math.sin(time * 5) * 0.15);
      n.flash = Math.max(0, n.flash - dt * 4);
      n.mat.emissiveIntensity = 0.25 + n.flash;
      if (dist < 95 && !ctx.playerSafe) {
        n.spawnT -= dt;
        if (n.spawnT <= 0) {
          n.spawnT = 3.5;
          const nearby = demons.list.filter((d) => d.nest === n.id).length;
          if (nearby < 7) {
            for (let k = 0; k < 2; k++) {
              const type = weightedPick(n.region.def.demons.filter((d) => !['turret'].includes(d.type)), Math.random()).type;
              const a = Math.random() * Math.PI * 2;
              const d = demons.spawn(type, n.x + Math.cos(a) * 4, n.z + Math.sin(a) * 4, terrain, { nest: n.id, aggro: true });
              if (d) this.fx.burst(d.x, d.y + 1, d.z, { count: 8, color: '#ff2a60', speed: 4, size: 0.2, life: 0.5 });
            }
          }
        }
      }
    }
    void onDestroyed;
  }

  // Nests act as "big targets" for guns and ramming
  targets(vehicle) {
    const out = [];
    for (const n of this.list) {
      if (!n.alive) continue;
      if (Math.abs(n.x - vehicle.pos.x) > 200 || Math.abs(n.z - vehicle.pos.z) > 200) continue;
      out.push({ x: n.x, y: n.y, z: n.z, radius: n.radius, mass: 1e9, nest: n, ramArmor: 0.6, hit: (dmg) => this.damage(n, dmg) });
    }
    return out;
  }

  damage(n, dmg) {
    if (!n.alive) return;
    n.hp -= dmg;
    n.flash = 1;
    if (n.hp <= 0) {
      n.alive = false;
      n.mesh.visible = false;
      this.fx.explosion(n.x, n.y, n.z, 8);
      this.fx.burst(n.x, n.y, n.z, { count: 40, color: '#ff2a60', color2: '#e8e0c8', speed: 14, size: 0.5, life: 1.5 });
      play('bigExplosion');
      this.onDestroyed && this.onDestroyed(n);
    }
  }
}
