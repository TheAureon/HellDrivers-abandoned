// Third-person chase camera, plus an orbit mode for the garage/builder.
import * as THREE from 'three';
import { CAMERA } from '../settings/vehicle.js';
import { clamp, damp, dampAngle } from '../core/util.js';

export class ChaseCamera {
  constructor(camera) {
    this.cam = camera;
    this.mode = 'chase';
    this.yaw = 0;
    this.trauma = 0;
    this.pos = new THREE.Vector3();
    this.look = new THREE.Vector3();
    this.orbit = { yaw: 0.6, pitch: 0.45, dist: 9 };
    this.zoom = 1;
    this.snap = true;
    this.shakeScale = 1;   // player setting (0 = no shake)
    this.fovKick = 0;      // extra degrees of FOV that spring back
    this.kickV = new THREE.Vector3(); // positional jolt that springs back
    this.roll = 0;
  }

  addShake(amount) { this.trauma = Math.min(1, this.trauma + amount * this.shakeScale); }

  // Widen the view for a moment: makes impacts and boosts feel faster.
  punch(deg) { this.fovKick = Math.min(18, this.fovKick + deg * Math.max(0.3, this.shakeScale)); }

  // Jolt the camera in a direction (e.g. the way the car was going when it hit something).
  kick(x, y, z, amount) {
    const s = amount * this.shakeScale;
    this.kickV.x += x * s; this.kickV.y += y * s; this.kickV.z += z * s;
    this.roll += (Math.random() - 0.5) * 0.06 * s;
  }

  update(dt, vehicle, terrain, time) {
    const cam = this.cam;
    const p = vehicle.root.position;
    const h = vehicle.hull;
    const size = h ? h.radius : 2;
    let target = new THREE.Vector3(), look = new THREE.Vector3();
    if (this.mode === 'chase') {
      // follow the direction you're moving when going fast, otherwise your heading
      this.yaw = this.snap ? vehicle.yaw : dampAngle(this.yaw, vehicle.yaw, CAMERA.followStiffness * 0.7, dt);
      const dist = (CAMERA.distance + size * 1.1) * this.zoom;
      const height = (CAMERA.height + (h ? h.top : 1) * 0.7) * this.zoom;
      target.set(p.x - Math.sin(this.yaw) * dist, p.y + height, p.z - Math.cos(this.yaw) * dist);
      look.set(p.x + Math.sin(this.yaw) * CAMERA.lookAhead, p.y + 1.4, p.z + Math.cos(this.yaw) * CAMERA.lookAhead);
      const ground = terrain.heightAt(target.x, target.z) + 1.2;
      if (target.y < ground) target.y = ground;
      const speedRatio = clamp(vehicle.speed / Math.max(10, vehicle.stats.topSpeed), 0, 1.5);
      this.fovKick = damp(this.fovKick, 0, 6, dt);
      this.baseFov = damp(this.baseFov ?? cam.fov, CAMERA.fovBase + CAMERA.fovSpeedBonus * speedRatio, 3, dt);
      cam.fov = this.baseFov + this.fovKick;
      cam.updateProjectionMatrix();
    } else if (this.mode === 'orbit' || this.mode === 'title') {
      if (this.mode === 'title') this.orbit.yaw += dt * 0.15;
      const o = this.orbit;
      const d = o.dist + size;
      target.set(p.x + Math.sin(o.yaw + vehicle.yaw) * Math.cos(o.pitch) * d, p.y + 0.6 + Math.sin(o.pitch) * d, p.z + Math.cos(o.yaw + vehicle.yaw) * Math.cos(o.pitch) * d);
      look.set(p.x, p.y + (this.mode === 'title' ? 1.2 : 0.6), p.z);
      cam.fov = damp(cam.fov, 50, 5, dt);
      this.baseFov = cam.fov;
      cam.updateProjectionMatrix();
    }
    if (this.snap) { this.pos.copy(target); this.look.copy(look); this.snap = false; }
    else {
      const k = this.mode === 'chase' ? CAMERA.followStiffness : 8;
      this.pos.x = damp(this.pos.x, target.x, k, dt);
      this.pos.y = damp(this.pos.y, target.y, k, dt);
      this.pos.z = damp(this.pos.z, target.z, k, dt);
      this.look.x = damp(this.look.x, look.x, k * 2, dt);
      this.look.y = damp(this.look.y, look.y, k * 2, dt);
      this.look.z = damp(this.look.z, look.z, k * 2, dt);
    }
    cam.position.copy(this.pos);
    // springy jolt from impacts
    cam.position.add(this.kickV);
    this.kickV.multiplyScalar(Math.exp(-10 * dt));
    // screen shake
    this.trauma = Math.max(0, this.trauma - CAMERA.shakeDecay * dt);
    const s = this.trauma * this.trauma;
    if (s > 0.001) {
      cam.position.x += (Math.random() - 0.5) * s * 1.6;
      cam.position.y += (Math.random() - 0.5) * s * 1.2;
      cam.position.z += (Math.random() - 0.5) * s * 1.6;
    }
    cam.lookAt(this.look);
    // a little roll sells the shake
    this.roll = damp(this.roll, 0, 7, dt);
    const r = this.roll + (s > 0.001 ? (Math.random() - 0.5) * s * 0.05 : 0);
    if (r) cam.rotateZ(r);
  }
}
