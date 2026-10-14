// Broken-off parts tumble away (real physics), then turn into scrap piles
// you can drive over to collect. Scrap is used to repair from the driver's seat.
import * as THREE from 'three';
import { R, GROUP, groups } from '../core/physics.js';
import { PERFORMANCE } from '../settings/world.js';
import { buildGeometry, flatMaterial } from '../core/models.js';
import { play } from '../core/audio.js';

const tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpS = new THREE.Vector3(), tmpP = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);

export class Scrap {
  constructor(scene, physicsWorld, effects) {
    this.scene = scene;
    this.world = physicsWorld;
    this.fx = effects;
    this.debris = [];
    this.piles = [];
    const geo = buildGeometry([
      ['box', 0.6, 0.25, 0.5, 0, 0.12, 0, '#8a8a90', 0, 20, 0], ['box', 0.4, 0.2, 0.3, 0.2, 0.3, 0.1, '#6a5a4a', 15, -30, 10],
      ['cyl', 0.2, 0.1, 0.2, -0.2, 0.3, -0.1, '#b0b0b8', 70, 0, 0], ['box', 0.1, 0.5, 0.1, 0, 0.3, -0.2, '#c08a3a', 0, 0, 30],
    ]);
    this.mesh = new THREE.InstancedMesh(geo, flatMaterial(), PERFORMANCE.maxScrap);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);
    this.glow = new THREE.InstancedMesh(new THREE.TorusGeometry(0.9, 0.06, 3, 16).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffd040', transparent: true, opacity: 0.7 }), PERFORMANCE.maxScrap);
    this.glow.count = 0;
    this.glow.frustumCulled = false;
    scene.add(this.glow);
  }

  // A part flies off the vehicle
  spawnDebris(group, pos, quat, vehVel, value) {
    if (this.debris.length >= PERFORMANCE.maxDebris) {
      const old = this.debris.shift();
      this._settle(old);
    }
    group.position.copy(pos);
    group.quaternion.copy(quat);
    this.scene.add(group);
    const body = this.world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(pos.x, pos.y, pos.z)
      .setRotation({ x: quat.x, y: quat.y, z: quat.z, w: quat.w })
      .setLinvel(vehVel.x * 0.6 + (Math.random() - 0.5) * 8, 5 + Math.random() * 5, vehVel.z * 0.6 + (Math.random() - 0.5) * 8)
      .setAngvel({ x: (Math.random() - 0.5) * 12, y: (Math.random() - 0.5) * 12, z: (Math.random() - 0.5) * 12 })
      .setLinearDamping(0.3).setAngularDamping(0.5));
    this.world.createCollider(R.ColliderDesc.cuboid(0.28, 0.28, 0.28).setDensity(2).setRestitution(0.3).setFriction(0.8)
      .setCollisionGroups(groups(GROUP.DEBRIS, GROUP.WORLD)), body);
    this.debris.push({ group, body, life: 2.6, value });
  }

  _settle(d) {
    const t = d.body.translation();
    this.world.removeRigidBody(d.body);
    this.scene.remove(d.group);
    this.addPile(t.x, t.y, t.z, d.value);
    this.fx.smoke(t.x, t.y + 0.3, t.z, 4, '#6a6a6a');
  }

  addPile(x, y, z, value) {
    if (this.piles.length >= PERFORMANCE.maxScrap) this.piles.shift();
    this.piles.push({ x, y, z, value, rot: Math.random() * 6, t: Math.random() * 6, age: 0, vx: 0, vz: 0 });
  }

  clearAll() {
    for (const d of this.debris) { this.world.removeRigidBody(d.body); this.scene.remove(d.group); }
    this.debris = [];
    this.piles = [];
  }

  // Returns scrap collected this frame
  update(dt, vehicle, terrain) {
    for (let i = this.debris.length - 1; i >= 0; i--) {
      const d = this.debris[i];
      d.life -= dt;
      const t = d.body.translation(), r = d.body.rotation();
      d.group.position.set(t.x, t.y, t.z);
      d.group.quaternion.set(r.x, r.y, r.z, r.w);
      if (Math.random() < dt * 6) this.fx.smoke(t.x, t.y, t.z, 1);
      if (d.life <= 0 || t.y < -60) {
        this.debris.splice(i, 1);
        const lq = terrain.liquidAt(t.x, t.z);
        const sank = (lq && (lq.type === 'lava' || lq.type === 'slag') && terrain.heightAt(t.x, t.z) < lq.level) || t.y < -20;
        if (sank) {
          this.world.removeRigidBody(d.body);
          this.scene.remove(d.group);
          this.fx.fire(t.x, (lq ? lq.level : t.y) + 0.2, t.z, 6);
        } else this._settle(d);
      }
    }

    let got = 0;
    const vp = vehicle.pos;
    const magnet = 5 + (vehicle.stats.magnet || 0);
    for (let i = this.piles.length - 1; i >= 0; i--) {
      const p = this.piles[i];
      p.age += dt; p.t += dt;
      const dx = vp.x - p.x, dz = vp.z - p.z, dist = Math.hypot(dx, dz);
      if (dist < magnet && p.age > 0.6) {
        const pull = (1 - dist / magnet) * 30 + 6;
        p.x += (dx / dist) * pull * dt; p.z += (dz / dist) * pull * dt;
        p.y += (vp.y - p.y) * Math.min(1, dt * 4);
      } else {
        const lq = terrain.liquidAt(p.x, p.z);
        const gh = terrain.heightAt(p.x, p.z);
        p.y = lq && lq.type === 'water' && gh < lq.level ? lq.level : Math.max(gh, p.y - dt * 10);
      }
      if (dist < 2.2 + vehicle.hull.radius * 0.5 && p.age > 0.6) {
        got += p.value;
        this.fx.burst(p.x, p.y + 0.5, p.z, { count: 6, color: '#ffd040', speed: 4, size: 0.12, life: 0.4 });
        this.piles.splice(i, 1);
        play('pickup');
      }
    }
    // draw
    this.piles.forEach((p, i) => {
      tmpQ.setFromAxisAngle(UP, p.rot + p.t * 0.8);
      tmpM.compose(tmpP.set(p.x, p.y + 0.2 + Math.sin(p.t * 3) * 0.12, p.z), tmpQ, tmpS.setScalar(1.3));
      this.mesh.setMatrixAt(i, tmpM);
      tmpM.compose(tmpP.set(p.x, p.y + 0.1, p.z), tmpQ.identity(), tmpS.setScalar(1 + Math.sin(p.t * 4) * 0.15));
      this.glow.setMatrixAt(i, tmpM);
    });
    this.mesh.count = this.glow.count = this.piles.length;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.glow.instanceMatrix.needsUpdate = true;
    return got;
  }
}
