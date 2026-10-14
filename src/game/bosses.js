// Boss fights. Each region has an arena on its road; drive in and the boss
// appears. Bosses cycle through attacks listed in src/data/bosses.js.
import * as THREE from 'three';
import { BOSSES } from '../data/bosses.js';
import { DEMONS } from '../data/demons.js';
import { BOSS } from '../settings/combat.js';
import { buildGeometry, newFlatMaterial } from '../core/models.js';
import { clamp, dampAngle } from '../core/util.js';
import { play } from '../core/audio.js';

const v1 = new THREE.Vector3();

export class Bosses {
  constructor(scene, effects, demons, weapons, hooks) {
    this.scene = scene;
    this.fx = effects;
    this.demons = demons;
    this.weapons = weapons;
    this.hooks = hooks;
    this.active = null;
    this.cooldown = 0;
  }

  // Called every frame: spawn a boss if the player enters an arena
  check(ctx) {
    const { vehicle, regions, state, isUnlocked } = ctx;
    if (this.active) return;
    this.cooldown -= ctx.dt;
    if (this.cooldown > 0) return;
    for (const r of regions) {
      if (state.bossesBeaten.includes(r.id) || !isUnlocked(r)) continue;
      const a = r.arena;
      if (Math.hypot(vehicle.pos.x - a.x, vehicle.pos.z - a.z) < a.r * 0.8) { this.spawn(r, ctx); break; }
    }
  }

  spawn(region, ctx) {
    const def = BOSSES[region.def.boss];
    if (!def) return;
    const a = region.arena;
    const { vehicle, terrain } = ctx;
    // appear on the far side of the arena from the player
    const ang = Math.atan2(vehicle.pos.z - a.z, vehicle.pos.x - a.x) + Math.PI;
    const x = a.x + Math.cos(ang) * a.r * 0.5, z = a.z + Math.sin(ang) * a.r * 0.5;
    let mesh;
    if (def.mirror) {
      mesh = vehicle.makeEvilClone();
      mesh.scale.setScalar(def.scale);
    } else {
      const mat = newFlatMaterial();
      mat.emissive.set(def.tint || '#ff0000');
      mat.emissiveIntensity = 0.2;
      const model = DEMONS[def.model].model;
      const geo = buildGeometry(model, null, def.scale);
      mesh = new THREE.Mesh(geo, mat);
      mesh.castShadow = true;
      // every boss gets a little crown
      const top = geo.boundingBox.max.y;
      const crown = new THREE.Mesh(buildGeometry([
        ['cyl', 0.5, 0.25, 0.5, 0, 0, 0, '#ffd040'], ['cone', 0.12, 0.35, 0, 0.35, 0.28, 0, '#ffd040'], ['cone', 0.12, 0.35, 0, -0.35, 0.28, 0, '#ffd040'],
        ['cone', 0.12, 0.35, 0, 0, 0.28, 0.35, '#ffd040'], ['cone', 0.12, 0.35, 0, 0, 0.28, -0.35, '#ffd040'], ['ico', 0.1, 0, 0, 0, 0.1, 0.45, '#ff2040'],
      ], null, def.scale * 0.6), mat);
      crown.position.y = top + 0.1;
      mesh.add(crown);
      mesh.userData.mat = mat;
    }
    this.scene.add(mesh);
    const b = {
      def, region, mesh, x, z, y: terrain.heightAt(x, z), vx: 0, vz: 0, vy: 0, yaw: ang + Math.PI,
      hp: def.hp, maxHp: def.hp, radius: def.radius, state: 'intro', timer: 2.5, step: 0, flash: 0, contactCd: 0,
      ramCd: 0, chargeDir: null, shotsLeft: 0, shotT: 0, slamRing: null, airborne: false, mat: mesh.userData.mat,
    };
    b.y = this._groundY(b, terrain);
    this.active = b;
    play('boss');
    play('roar');
    this.fx.burst(x, b.y + 2, z, { count: 40, color: '#ff2a1a', color2: '#2a0a0a', speed: 12, size: 0.6, life: 1.2 });
    this.hooks.onBossStart && this.hooks.onBossStart(b);
  }

  _groundY(b, terrain) {
    let y = terrain.heightAt(b.x, b.z);
    const lq = terrain.liquidAt(b.x, b.z);
    if (b.def.swim && lq && y < lq.level) y = lq.level - 1.2;
    if (b.def.flying) y += b.def.flying + Math.sin(performance.now() / 500) * 0.8;
    return y;
  }

  bigTarget() {
    const b = this.active;
    if (!b || b.state === 'dying') return null;
    return { x: b.x, y: b.y + b.radius * 0.8, z: b.z, radius: b.radius, mass: b.def.mass, boss: b, ramArmor: b.def.ramArmor, hit: (dmg, o) => this.damage(dmg, o) };
  }

  damage(dmg) {
    const b = this.active;
    if (!b || b.state === 'dying' || b.state === 'intro') return;
    b.hp -= dmg;
    b.flash = 1;
    if (b.hp <= 0) {
      b.hp = 0;
      b.state = 'dying';
      b.timer = 2.2;
      play('roar');
      this.hooks.onBossDying && this.hooks.onBossDying(b);
    }
  }

  despawn() {
    if (!this.active) return;
    this.scene.remove(this.active.mesh);
    this.active = null;
    this.cooldown = 3;
  }

  update(dt, ctx) {
    const b = this.active;
    if (!b) return;
    const { vehicle, terrain } = ctx;
    const def = b.def;
    const dx = vehicle.pos.x - b.x, dz = vehicle.pos.z - b.z;
    const dist = Math.hypot(dx, dz);
    const a = b.region.arena;
    const enraged = b.hp < b.maxHp * BOSS.enrageAt;
    const spd = enraged ? BOSS.enrageSpeedup : 1;
    b.flash = Math.max(0, b.flash - dt * 5);
    b.contactCd -= dt; b.ramCd -= dt;
    if (b.mat) b.mat.emissiveIntensity = 0.2 + b.flash * 1.5 + (b.state === 'windup' ? 0.6 + Math.sin(performance.now() / 40) * 0.4 : 0);

    // Player ran away: reset
    if (Math.hypot(vehicle.pos.x - a.x, vehicle.pos.z - a.z) > BOSS.resetDistance && b.state !== 'dying') {
      this.hooks.onBossReset && this.hooks.onBossReset(b);
      this.despawn();
      return;
    }

    let wantX = 0, wantZ = 0, moveSpeed = 0;
    b.timer -= dt * (b.state === 'idle' ? spd : 1);
    switch (b.state) {
      case 'intro':
        b.yaw = dampAngle(b.yaw, Math.atan2(dx, dz), 3, dt);
        if (b.timer <= 0) { b.state = 'idle'; b.timer = 1.5; }
        break;
      case 'idle': {
        // walk toward the player, keep a little distance
        const keep = def.behaviors.includes('charge') ? 6 : 14;
        if (dist > keep) { wantX = dx; wantZ = dz; moveSpeed = def.speed * spd; }
        if (b.timer <= 0) this._nextAttack(b, ctx, enraged);
        break;
      }
      case 'windup':
        b.yaw = dampAngle(b.yaw, Math.atan2(dx, dz), 5, dt);
        if (Math.random() < dt * 20) this.fx.burst(b.x, b.y + 0.3, b.z, { count: 1, color: '#6a5a4a', speed: 4, size: 0.5, life: 0.5 });
        if (b.timer <= 0) {
          b.state = 'charge'; b.timer = 1.5;
          b.chargeDir = new THREE.Vector3(dx, 0, dz).normalize();
          play('roar');
        }
        break;
      case 'charge':
        wantX = b.chargeDir.x; wantZ = b.chargeDir.z; moveSpeed = def.speed * 3.4 * spd;
        if (Math.random() < dt * 30) this.fx.burst(b.x, b.y + 0.3, b.z, { count: 2, color: '#6a5a4a', speed: 3, size: 0.6, life: 0.6 });
        if (b.timer <= 0) { b.state = 'idle'; b.timer = 2.2; }
        break;
      case 'volley':
        b.yaw = dampAngle(b.yaw, Math.atan2(dx, dz), 6, dt);
        b.shotT -= dt;
        if (b.shotT <= 0 && b.shotsLeft > 0) {
          b.shotsLeft--;
          b.shotT = 0.22 / spd;
          this.weapons.enemyShoot(b.x, b.y + b.radius * 1.2, b.z, v1.set(vehicle.pos.x, vehicle.pos.y + 0.5, vehicle.pos.z), { damage: def.shotDamage, color: def.shotColor, speed: 34, leadVel: vehicle.vel, size: 0.8, burn: def.burns, spread: 0.06 });
        }
        if (b.shotsLeft <= 0 && b.shotT <= 0) { b.state = 'idle'; b.timer = 2; }
        break;
      case 'slamUp':
        b.vy -= 30 * dt;
        b.y += b.vy * dt;
        b.x += (dx / Math.max(1, dist)) * Math.min(dist, 14) * dt;
        b.z += (dz / Math.max(1, dist)) * Math.min(dist, 14) * dt;
        if (b.vy < 0 && b.y <= this._groundY(b, terrain)) {
          b.y = this._groundY(b, terrain);
          b.state = 'idle'; b.timer = 2.3;
          b.slamRing = { r: 0, max: 34, hit: false };
          this.fx.ring(b.x, b.y, b.z, 34, def.shotColor, 1.1);
          this.fx.burst(b.x, b.y + 0.5, b.z, { count: 30, color: '#6a5a4a', color2: def.shotColor, speed: 14, size: 0.6, life: 0.8, up: 0.2 });
          play('shock');
          this.hooks.onShake && this.hooks.onShake(0.6);
        }
        break;
      case 'dying':
        if (Math.random() < dt * 14) {
          const ox = (Math.random() - 0.5) * b.radius * 2, oz = (Math.random() - 0.5) * b.radius * 2;
          this.fx.explosion(b.x + ox, b.y + Math.random() * b.radius * 2, b.z + oz, 3);
          play('explosion');
        }
        b.mesh.rotation.z = Math.sin(performance.now() / 50) * 0.1;
        if (b.timer <= 0) {
          this.fx.explosion(b.x, b.y + b.radius, b.z, 14);
          this.fx.gore(b.x, b.y, b.z, def.tint || '#ff2020', 6);
          play('bigExplosion');
          this.scene.remove(b.mesh);
          this.active = null;
          this.cooldown = 5;
          this.hooks.onBossDefeated && this.hooks.onBossDefeated(b);
          return;
        }
        break;
    }

    // Shockwave ring from slam
    if (b.slamRing) {
      b.slamRing.r += 32 * dt;
      if (!b.slamRing.hit && Math.abs(dist - b.slamRing.r) < 2.8 && vehicle.grounded && vehicle.pos.y - b.y < 2.5) {
        b.slamRing.hit = true;
        vehicle.damageAt(v1.set(vehicle.pos.x, vehicle.pos.y - 0.5, vehicle.pos.z), def.shotDamage * 2.5, {});
        vehicle.vel.y = 9;
        this.hooks.onShake && this.hooks.onShake(0.5);
      }
      if (b.slamRing.r > b.slamRing.max) b.slamRing = null;
    }

    // Movement
    if (moveSpeed > 0) {
      const l = Math.hypot(wantX, wantZ) || 1;
      b.vx += ((wantX / l) * moveSpeed - b.vx) * Math.min(1, 4 * dt);
      b.vz += ((wantZ / l) * moveSpeed - b.vz) * Math.min(1, 4 * dt);
    } else { b.vx *= Math.exp(-4 * dt); b.vz *= Math.exp(-4 * dt); }
    if (b.state !== 'slamUp' && b.state !== 'dying') {
      let nx = b.x + b.vx * dt, nz = b.z + b.vz * dt;
      // stay inside the arena
      const ax = nx - a.x, az = nz - a.z, al = Math.hypot(ax, az);
      if (al > a.r - b.radius) { nx = a.x + (ax / al) * (a.r - b.radius); nz = a.z + (az / al) * (a.r - b.radius); if (b.state === 'charge') { b.state = 'idle'; b.timer = 1.8; this.hooks.onShake && this.hooks.onShake(0.3); } }
      b.x = nx; b.z = nz;
      b.y = this._groundY(b, terrain);
      if (Math.hypot(b.vx, b.vz) > 0.5 && b.state !== 'volley') b.yaw = dampAngle(b.yaw, Math.atan2(b.vx, b.vz), 5, dt);
    }

    // Touching the vehicle
    const reach = b.radius + vehicle.hull.radius * 0.75;
    if (dist < reach && Math.abs(vehicle.pos.y - (b.y + b.radius * 0.5)) < b.radius + 2 && b.state !== 'dying') {
      const nx = dx / (dist || 1), nz = dz / (dist || 1);
      this.hooks.onBossContact && this.hooks.onBossContact(b, { nx, nz, pen: reach - dist });
      if (b.contactCd <= 0) {
        b.contactCd = 0.8;
        const dmg = def.contactDamage * (b.state === 'charge' ? 1.8 : 1);
        vehicle.damageAt(v1.set(vehicle.pos.x - nx * 1.5, vehicle.pos.y + 0.3, vehicle.pos.z - nz * 1.5), dmg, { burn: def.burns });
        const push = b.state === 'charge' ? 22 : 10;
        vehicle.vel.x += nx * push; vehicle.vel.z += nz * push;
        this.hooks.onShake && this.hooks.onShake(b.state === 'charge' ? 0.7 : 0.35);
        play('crunch');
        if (b.state === 'charge') { b.state = 'idle'; b.timer = 1.6; }
      }
    }

    // pose
    const bob = b.state === 'idle' || b.state === 'charge' ? Math.abs(Math.sin(performance.now() / (b.state === 'charge' ? 70 : 160))) * 0.3 : 0;
    b.mesh.position.set(b.x, b.y + bob, b.z);
    b.mesh.rotation.y = b.yaw;
    const sq = 1 + b.flash * 0.06;
    if (!b.def.mirror) b.mesh.scale.set(sq, 2 - sq, sq);
  }

  _nextAttack(b, ctx, enraged) {
    const def = b.def;
    const beh = def.behaviors[b.step % def.behaviors.length];
    b.step++;
    const { terrain } = ctx;
    switch (beh) {
      case 'charge': b.state = 'windup'; b.timer = enraged ? 0.6 : 0.95; break;
      case 'volley': b.state = 'volley'; b.shotsLeft = enraged ? 9 : 6; b.shotT = 0.3; break;
      case 'barrage': {
        const n = enraged ? 22 : 15;
        for (let i = 0; i < n; i++) {
          const ang = (i / n) * Math.PI * 2 + b.step;
          this.weapons.enemyShootDir(b.x, b.y + b.radius, b.z, v1.set(Math.cos(ang), 0, Math.sin(ang)), { damage: def.shotDamage, color: def.shotColor, speed: 20, life: 3, size: 0.9, burn: def.burns });
        }
        play('enemyShot');
        b.state = 'idle'; b.timer = 2.4;
        break;
      }
      case 'summon': {
        const n = enraged ? 6 : 4;
        for (let i = 0; i < n; i++) {
          const ang = Math.random() * Math.PI * 2;
          const d = this.demons.spawn(def.minion, b.x + Math.cos(ang) * (b.radius + 3), b.z + Math.sin(ang) * (b.radius + 3), terrain, { fromBoss: true, aggro: true });
          if (d) this.fx.burst(d.x, d.y + 1, d.z, { count: 10, color: '#ff2a60', speed: 5, size: 0.25, life: 0.6 });
        }
        play('roar');
        b.state = 'idle'; b.timer = 2.5;
        break;
      }
      case 'slam':
        b.state = 'slamUp'; b.vy = 16;
        break;
      default: b.state = 'idle'; b.timer = 1;
    }
    void clamp;
  }
}
