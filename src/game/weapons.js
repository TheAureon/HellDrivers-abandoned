// Guns on your vehicle (they swivel to aim at the mouse) and all flying
// projectiles, including demon fireballs.
import * as THREE from 'three';
import { PERFORMANCE } from '../settings/world.js';
import { DEMON_AI } from '../settings/combat.js';
import { CLOSE_CALL } from '../settings/retention.js';
import { play } from '../core/audio.js';
import { clamp, dampAngle } from '../core/util.js';

const tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpS = new THREE.Vector3(), tmpP = new THREE.Vector3(), tmpC = new THREE.Color();
const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3();
const ZF = new THREE.Vector3(0, 0, 1);

function segPointDist2(ax, ay, az, bx, by, bz, px, py, pz) {
  const dx = bx - ax, dy = by - ay, dz = bz - az;
  const l2 = dx * dx + dy * dy + dz * dz || 1e-6;
  let t = ((px - ax) * dx + (py - ay) * dy + (pz - az) * dz) / l2;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  const cx = ax + dx * t - px, cy = ay + dy * t - py, cz = az + dz * t - pz;
  return cx * cx + cy * cy + cz * cz;
}

export class Weapons {
  constructor(scene, effects, demons, hooks) {
    this.scene = scene;
    this.fx = effects;
    this.demons = demons;
    this.hooks = hooks;
    this.shots = [];
    this.enemyShots = [];
    const mk = (geo, n) => {
      const m = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ color: '#ffffff' }), n);
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      m.frustumCulled = false;
      m.count = 0;
      for (let i = 0; i < n; i++) m.setColorAt(i, tmpC.set('#ffffff'));
      scene.add(m);
      return m;
    };
    this.bulletMesh = mk(new THREE.BoxGeometry(0.12, 0.12, 1), PERFORMANCE.maxProjectiles);
    this.orbMesh = mk(new THREE.IcosahedronGeometry(0.5, 0), PERFORMANCE.maxProjectiles + PERFORMANCE.maxEnemyProjectiles);
  }

  // ------------------------------------------------------------ player guns
  // aim: { point: Vector3, demon } ; ctx: { terrain, bigTargets, firing }
  updateGuns(dt, vehicle, aim, ctx) {
    vehicle.root.updateMatrixWorld(true);
    for (const rt of vehicle.partRt) {
      if (!rt || !rt.def.weapon) continue;
      const w = rt.def.weapon;
      rt.cooldown -= dt;
      // Swivel turret toward the aim point
      if (rt.turret) {
        const local = rt.group.worldToLocal(v1.copy(aim.point));
        local.y -= rt.turret.position.y + (rt.barrel ? rt.barrel.position.y : 0);
        const yaw = Math.atan2(local.x, local.z);
        const pitch = clamp(Math.atan2(local.y, Math.hypot(local.x, local.z)), -0.6, 1.25);
        rt.turret.rotation.y = dampAngle(rt.turret.rotation.y, yaw, 16, dt);
        if (rt.barrel) rt.barrel.rotation.x = -pitch;
        rt.group.updateMatrixWorld(true);
      }
      if (!ctx.firing || rt.cooldown > 0) continue;
      rt.cooldown = 1 / w.rate;
      const muzzle = rt.barrel && rt.muzzle ? rt.barrel.localToWorld(v2.copy(rt.muzzle)) : rt.group.getWorldPosition(v2).add(v3.set(0, 0.5, 0));
      const dir = v3.copy(aim.point).sub(muzzle);
      const dist = dir.length();
      dir.normalize();
      // don't shoot backwards through your own car if the aim point is basically on top of you
      if (dist < 1.5) dir.copy(vehicle.forward);
      this.fire(rt, w, muzzle.clone(), dir.clone(), vehicle, aim, ctx);
    }
  }

  fire(rt, w, muzzle, dir, vehicle, aim, ctx) {
    play(w.sound);
    const vel = vehicle.vel;
    if (w.kind === 'bullet') {
      const n = w.pellets || 1;
      for (let i = 0; i < n; i++) {
        const d = dir.clone();
        d.x += (Math.random() - 0.5) * w.spread * 2; d.y += (Math.random() - 0.5) * w.spread * 2; d.z += (Math.random() - 0.5) * w.spread * 2;
        d.normalize();
        this._spawn({ kind: 'bullet', pos: muzzle.clone(), vel: d.multiplyScalar(w.speed).add(vel), dmg: w.damage, life: w.range / w.speed, color: w.color, splash: 0, size: 1 });
      }
      this.fx.burst(muzzle.x, muzzle.y, muzzle.z, { count: 2, color: '#ffe080', speed: 3, size: 0.18, life: 0.08, gravity: 0, dir });
    } else if (w.kind === 'shell' || w.kind === 'rocket') {
      const d = dir.clone();
      d.x += (Math.random() - 0.5) * w.spread; d.y += (Math.random() - 0.5) * w.spread; d.z += (Math.random() - 0.5) * w.spread;
      d.normalize();
      this._spawn({ kind: w.kind, pos: muzzle.clone(), vel: d.multiplyScalar(w.speed).add(vel), dmg: w.damage, life: w.range / w.speed, color: w.color, splash: w.splash, size: w.kind === 'shell' ? 0.5 : 0.4 });
      this.fx.burst(muzzle.x, muzzle.y, muzzle.z, { count: w.kind === 'shell' ? 10 : 5, color: '#ffb040', color2: '#4a3a30', speed: 5, size: 0.3, life: 0.25, gravity: 0, dir });
      if (w.kind === 'shell') this.hooks.onRecoil && this.hooks.onRecoil(0.15);
    } else if (w.kind === 'flame') {
      // a cone of fire: damage everything in front
      this.fx.burst(muzzle.x, muzzle.y, muzzle.z, { count: 3, color: '#ff8a20', color2: '#ffd040', speed: w.range * 1.4, size: 0.35, life: 0.55, gravity: -2, drag: 1.2, grow: 2, dir, vel, spread: 0.25 });
      const cosA = Math.cos(w.spread);
      const check = (x, y, z, r, hit) => {
        v1.set(x - muzzle.x, y - muzzle.y, z - muzzle.z);
        const l = v1.length();
        if (l > w.range + r) return;
        if (v1.dot(dir) / (l || 1) < cosA && l > r * 1.5) return;
        hit();
      };
      this.demons.query(muzzle.x, muzzle.z, w.range + 2, (d) => {
        if (d.leech && Math.random() < 0.5) return;
        check(d.x, d.y + 0.6, d.z, d.def.radius, () => this.demons.damage(d, w.damage, { fire: true, burn: true, cause: 'shot' }));
      });
      for (const t of ctx.bigTargets) check(t.x, t.y, t.z, t.radius, () => t.hit(w.damage, { fire: true }));
    } else if (w.kind === 'tesla') {
      // Zap the closest demon to the aim point, then chain
      const hitList = [];
      let from = muzzle.clone();
      let best = null, bestD = Infinity;
      this.demons.query(aim.point.x, aim.point.z, 12, (d) => {
        const dd = Math.hypot(d.x - aim.point.x, d.z - aim.point.z);
        if (dd < bestD && Math.hypot(d.x - muzzle.x, d.z - muzzle.z) < w.range) { bestD = dd; best = d; }
      });
      if (!best) this.demons.query(muzzle.x, muzzle.z, w.range * 0.6, (d) => {
        const dd = Math.hypot(d.x - muzzle.x, d.z - muzzle.z);
        if (dd < bestD) { bestD = dd; best = d; }
      });
      let target = best;
      for (let k = 0; k < w.chains && target; k++) {
        hitList.push(target);
        const to = new THREE.Vector3(target.x, target.y + 0.7, target.z);
        this.fx.beam(from, to, w.color, 0.8, 0.15);
        this.fx.sparks(to.x, to.y, to.z, w.color, 4);
        this.demons.damage(target, w.damage * (k === 0 ? 1 : 0.7), { cause: 'shot' });
        from = to;
        let next = null, nd = Infinity;
        this.demons.query(to.x, to.z, 11, (d) => {
          if (hitList.includes(d)) return;
          const dd = Math.hypot(d.x - to.x, d.z - to.z);
          if (dd < nd) { nd = dd; next = d; }
        });
        target = next;
      }
      // also zap big targets near the aim point
      for (const t of ctx.bigTargets) {
        if (Math.hypot(t.x - aim.point.x, t.z - aim.point.z) < t.radius + 6 && Math.hypot(t.x - muzzle.x, t.z - muzzle.z) < w.range + t.radius) {
          this.fx.beam(muzzle, new THREE.Vector3(t.x, t.y, t.z), w.color, 1.2, 0.15);
          t.hit(w.damage, {});
        }
      }
      if (!hitList.length) this.fx.beam(muzzle, muzzle.clone().addScaledVector(dir, 6), w.color, 0.8, 0.08);
    } else if (w.kind === 'rail') {
      const end = muzzle.clone().addScaledVector(dir, w.range);
      // stop at the ground
      for (let s = 2; s < w.range; s += 2) {
        v1.copy(muzzle).addScaledVector(dir, s);
        if (v1.y < ctx.terrain.heightAt(v1.x, v1.z)) { end.copy(v1); break; }
      }
      this.fx.beam(muzzle, end, w.color, 0, 0.3);
      this.fx.beam(muzzle, end, '#ffffff', 0.25, 0.15);
      for (let s = 0; s < 1; s += 0.08) { v1.lerpVectors(muzzle, end, s); this.fx.burst(v1.x, v1.y, v1.z, { count: 1, color: w.color, speed: 1, size: 0.2, life: 0.4, gravity: 0 }); }
      const mid = v2.lerpVectors(muzzle, end, 0.5);
      const len = muzzle.distanceTo(end);
      this.demons.query(mid.x, mid.z, len / 2 + 2, (d) => {
        if (segPointDist2(muzzle.x, muzzle.y, muzzle.z, end.x, end.y, end.z, d.x, d.y + 0.7, d.z) < (d.def.radius + 0.6) ** 2) this.demons.damage(d, w.damage, { cause: 'shot' });
      });
      for (const t of ctx.bigTargets) {
        if (segPointDist2(muzzle.x, muzzle.y, muzzle.z, end.x, end.y, end.z, t.x, t.y, t.z) < (t.radius + 0.5) ** 2) t.hit(w.damage, {});
      }
      this.hooks.onRecoil && this.hooks.onRecoil(0.2);
    }
  }

  _spawn(s) {
    if (this.shots.length >= PERFORMANCE.maxProjectiles) this.shots.shift();
    s.color = new THREE.Color(s.color);
    this.shots.push(s);
  }

  enemyShoot(x, y, z, target, o = {}) {
    if (this.enemyShots.length >= PERFORMANCE.maxEnemyProjectiles) return;
    const speed = o.speed || DEMON_AI.projectileSpeed;
    const pos = new THREE.Vector3(x, y, z);
    const dir = target.clone().sub(pos);
    // lead the target a bit
    if (o.leadVel) dir.addScaledVector(o.leadVel, dir.length() / speed * 0.6);
    dir.normalize();
    if (o.spread) { dir.x += (Math.random() - 0.5) * o.spread; dir.z += (Math.random() - 0.5) * o.spread; dir.normalize(); }
    this.enemyShots.push({ pos, vel: dir.multiplyScalar(speed), dmg: o.damage || 8, life: o.life || 3.5, color: new THREE.Color(o.color || '#ff4020'), burn: !!o.burn, size: o.size || 0.45 });
    play('enemyShot');
  }

  enemyShootDir(x, y, z, dir, o = {}) {
    if (this.enemyShots.length >= PERFORMANCE.maxEnemyProjectiles) return;
    const speed = o.speed || DEMON_AI.projectileSpeed;
    this.enemyShots.push({ pos: new THREE.Vector3(x, y, z), vel: dir.clone().normalize().multiplyScalar(speed), dmg: o.damage || 8, life: o.life || 3.5, color: new THREE.Color(o.color || '#ff4020'), burn: !!o.burn, size: o.size || 0.6 });
  }

  // ------------------------------------------------------------ update
  update(dt, ctx) {
    const { terrain, bigTargets, vehicle } = ctx;
    // player projectiles
    for (let i = this.shots.length - 1; i >= 0; i--) {
      const s = this.shots[i];
      s.life -= dt;
      const ax = s.pos.x, ay = s.pos.y, az = s.pos.z;
      s.pos.addScaledVector(s.vel, dt);
      if (s.kind === 'rocket' && Math.random() < 0.6) this.fx.smoke(s.pos.x, s.pos.y, s.pos.z, 1, '#5a5050');
      let hit = false;
      const bx = s.pos.x, by = s.pos.y, bz = s.pos.z;
      const mx = (ax + bx) / 2, mz = (az + bz) / 2, half = Math.hypot(bx - ax, bz - az) / 2 + 3;
      this.demons.query(mx, mz, half, (d) => {
        if (hit || d.leech) return;
        const r = d.def.radius + (s.splash ? 0.3 : 0.15);
        const cy = d.y + (d.def.flying ? 0 : d.def.radius * 0.9);
        if (segPointDist2(ax, ay, az, bx, by, bz, d.x, cy, d.z) < r * r) {
          hit = true;
          if (!s.splash) {
            this.demons.damage(d, s.dmg, { cause: 'shot', vel: s.vel });
            this.fx.burst(bx, by, bz, { count: 3, color: '#a01010', speed: 4, size: 0.12, life: 0.3 });
            play('hit');
          }
        }
      });
      if (!hit) for (const t of bigTargets) {
        if (segPointDist2(ax, ay, az, bx, by, bz, t.x, t.y, t.z) < (t.radius + 0.2) ** 2) {
          hit = true;
          if (!s.splash) { t.hit(s.dmg, {}); this.fx.sparks(bx, by, bz, '#ffd060', 3); play('hit'); }
          break;
        }
      }
      const ground = terrain.heightAt(bx, bz);
      if (!hit && by < ground) {
        hit = true;
        if (!s.splash) this.fx.burst(bx, ground + 0.1, bz, { count: 3, color: '#8a7a6a', speed: 3, size: 0.12, life: 0.3 });
      }
      if (hit || s.life <= 0) {
        if (s.splash && (hit || s.life <= 0)) this.explode(bx, Math.max(by, ground + 0.2), bz, s.splash, s.dmg, bigTargets);
        this.shots.splice(i, 1);
      }
    }

    // enemy projectiles
    const vp = vehicle.pos, hull = vehicle.hull, cy = Math.cos(vehicle.yaw), sy = Math.sin(vehicle.yaw);
    for (let i = this.enemyShots.length - 1; i >= 0; i--) {
      const s = this.enemyShots[i];
      s.life -= dt;
      s.pos.addScaledVector(s.vel, dt);
      let dead = s.life <= 0;
      const ldx = s.pos.x - vp.x, ldz = s.pos.z - vp.z, ldy = s.pos.y - vp.y;
      if (!dead && Math.abs(ldx) < 8 && Math.abs(ldz) < 8 && ldy > -1.5 && ldy < hull.top + 0.6) {
        const lx = ldx * cy - ldz * sy, lz = ldx * sy + ldz * cy;
        if (lx > hull.minX - 0.3 && lx < hull.maxX + 0.3 && lz > hull.minZ - 0.3 && lz < hull.maxZ + 0.3) {
          s.near = false;
          vehicle.damageAt(s.pos, s.dmg, { burn: s.burn });
          this.fx.burst(s.pos.x, s.pos.y, s.pos.z, { count: 6, color: '#' + s.color.getHexString(), speed: 4, size: 0.2, life: 0.3 });
          dead = true;
        }
      }
      if (!dead && s.pos.y < terrain.heightAt(s.pos.x, s.pos.z)) {
        dead = true;
        this.fx.burst(s.pos.x, s.pos.y + 0.2, s.pos.z, { count: 4, color: '#' + s.color.getHexString(), speed: 3, size: 0.2, life: 0.3 });
      }
      // close call: a shot that came within a whisker of the car and flew on
      if (!dead) {
        const dist = Math.hypot(ldx, ldz);
        const edge = hull.radius + CLOSE_CALL.distance;
        if (dist < edge && Math.abs(ldy) < hull.top + 1.5) s.near = true;
        else if (s.near && dist > edge + 1) { s.near = false; s.passed = true; if (this.hooks.onNearMiss) this.hooks.onNearMiss(s); }
      }
      if (dead) this.enemyShots.splice(i, 1);
    }
  }

  explode(x, y, z, radius, dmg, bigTargets) {
    this.fx.explosion(x, y, z, radius);
    play('explosion');
    this.hooks.onExplosion && this.hooks.onExplosion(x, y, z, radius);
    this.demons.query(x, z, radius + 2, (d) => {
      const dist = Math.hypot(d.x - x, d.y - y, d.z - z);
      if (dist < radius + d.def.radius) {
        const fall = 1 - Math.min(1, dist / (radius + d.def.radius)) * 0.6;
        const killed = this.demons.damage(d, dmg * fall, { cause: 'shot' });
        if (!killed && d.def.mass < 800 && !d.leech) {
          d.airborne = true;
          const l = Math.max(0.5, Math.hypot(d.x - x, d.z - z));
          d.vx = ((d.x - x) / l) * 10; d.vz = ((d.z - z) / l) * 10; d.vy = 9;
        }
      }
    });
    for (const t of bigTargets) {
      const dist = Math.hypot(t.x - x, t.y - y, t.z - z);
      if (dist < radius + t.radius) t.hit(dmg * (1 - Math.min(1, dist / (radius + t.radius)) * 0.5), {});
    }
  }

  clear() { this.shots.length = 0; this.enemyShots.length = 0; }

  render() {
    let nb = 0, no = 0;
    for (const s of this.shots) {
      if (s.kind === 'bullet') {
        tmpQ.setFromUnitVectors(ZF, v1.copy(s.vel).normalize());
        tmpM.compose(s.pos, tmpQ, tmpS.set(1.2, 1.2, 1.8));
        this.bulletMesh.setMatrixAt(nb, tmpM);
        this.bulletMesh.setColorAt(nb, s.color);
        nb++;
      } else {
        tmpM.compose(s.pos, tmpQ.identity(), tmpS.setScalar(s.size));
        this.orbMesh.setMatrixAt(no, tmpM);
        this.orbMesh.setColorAt(no, s.color);
        no++;
      }
    }
    for (const s of this.enemyShots) {
      tmpQ.setFromAxisAngle(ZF, performance.now() / 100);
      tmpM.compose(s.pos, tmpQ, tmpS.setScalar(s.size));
      this.orbMesh.setMatrixAt(no, tmpM);
      this.orbMesh.setColorAt(no, s.color);
      no++;
    }
    this.bulletMesh.count = nb;
    this.orbMesh.count = no;
    this.bulletMesh.instanceMatrix.needsUpdate = true;
    this.orbMesh.instanceMatrix.needsUpdate = true;
    if (this.bulletMesh.instanceColor) this.bulletMesh.instanceColor.needsUpdate = true;
    if (this.orbMesh.instanceColor) this.orbMesh.instanceColor.needsUpdate = true;
    void tmpP;
  }
}
