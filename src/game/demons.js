// All the regular demons. Each demon type is drawn as one "instanced mesh"
// so even big crowds are cheap to draw.
import * as THREE from 'three';
import { DEMONS } from '../data/demons.js';
import { PERFORMANCE } from '../settings/world.js';
import { DEMON_AI } from '../settings/combat.js';
import { ELITE } from '../settings/retention.js';
import { buildGeometry, newFlatMaterial, mainColor } from '../core/models.js';
import { clamp, dampAngle } from '../core/util.js';
import { play } from '../core/audio.js';

const tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpS = new THREE.Vector3(), tmpP = new THREE.Vector3(), tmpC = new THREE.Color(), tmpE = new THREE.Euler();
const CELL = 6;

export class Demons {
  constructor(scene, effects, hooks) {
    this.scene = scene;
    this.fx = effects;
    this.hooks = hooks;
    this.list = [];
    this.types = {};
    this.grid = new Map();
    for (const [id, def] of Object.entries(DEMONS)) {
      def.id = id;
      const geo = buildGeometry(def.model);
      const mesh = new THREE.InstancedMesh(geo, newFlatMaterial(), PERFORMANCE.maxDemons);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.count = 0;
      mesh.castShadow = true;
      mesh.frustumCulled = false;
      for (let i = 0; i < PERFORMANCE.maxDemons; i++) mesh.setColorAt(i, tmpC.setRGB(1, 1, 1));
      scene.add(mesh);
      this.types[id] = { def, mesh, color: mainColor(def.model) };
    }
  }

  get count() { return this.list.length; }

  spawn(typeId, x, z, terrain, opts = {}) {
    if (this.list.length >= PERFORMANCE.maxDemons) return null;
    const t = this.types[typeId];
    if (!t) { console.warn('Unknown demon', typeId); return null; }
    const def = t.def;
    const d = {
      type: typeId, def, x, z, y: terrain.heightAt(x, z), vx: 0, vz: 0, vy: 0, yaw: Math.random() * 6.28,
      hp: def.hp * (opts.hpMul || 1), maxHp: def.hp * (opts.hpMul || 1), flash: 0, ramCd: 0.5, attackCd: 1, shotCd: 1 + Math.random() * 2,
      airborne: false, stun: 0, burn: 0, leech: null, alive: true, phase: Math.random() * 10, nest: opts.nest || null,
      illusion: def.illusionChance ? Math.random() < def.illusionChance : false, wanderX: x, wanderZ: z, wanderT: 0,
      spawnT: 0, fromBoss: !!opts.fromBoss, aggro: !!opts.aggro, elite: !!opts.elite,
    };
    if (d.elite) d.illusion = false;
    d.y = this._groundY(d, terrain);
    this.list.push(d);
    return d;
  }

  _groundY(d, terrain) {
    const h = terrain.heightAt(d.x, d.z);
    const lq = terrain.liquidAt(d.x, d.z);
    let y = h;
    if (d.def.swim && lq && h < lq.level) y = lq.level - 0.35;
    if (d.def.flying) y = Math.max(h, lq ? lq.level : -Infinity) + d.def.flying + Math.sin(d.phase * 2) * 0.4;
    return y;
  }

  _rebuildGrid() {
    this.grid.clear();
    for (const d of this.list) {
      const k = Math.floor(d.x / CELL) * 100000 + Math.floor(d.z / CELL);
      let arr = this.grid.get(k);
      if (!arr) { arr = []; this.grid.set(k, arr); }
      arr.push(d);
    }
  }

  query(x, z, r, cb) {
    const c0 = Math.floor((x - r) / CELL), c1 = Math.floor((x + r) / CELL);
    const r0 = Math.floor((z - r) / CELL), r1 = Math.floor((z + r) / CELL);
    for (let c = c0; c <= c1; c++) for (let rr = r0; rr <= r1; rr++) {
      const arr = this.grid.get(c * 100000 + rr);
      if (arr) for (const d of arr) if (d.alive) cb(d);
    }
  }

  // ------------------------------------------------------------ damage
  damage(d, amount, opts = {}) {
    if (!d.alive) return false;
    if (d.illusion) { this.pop(d); return true; }
    if (opts.fire && d.def.fireImmune) amount *= 0.15;
    d.hp -= amount;
    d.flash = 1;
    if (opts.burn && !d.def.fireImmune) d.burn = 3;
    const dead = d.hp <= 0;
    this.hooks.onHit && this.hooks.onHit(d, amount, opts, dead);
    if (dead) { this.kill(d, opts.cause || 'shot', opts.vel); return true; }
    return false;
  }

  // Mirror illusions just shatter
  pop(d) {
    d.alive = false;
    this.fx.burst(d.x, d.y + 0.8, d.z, { count: 14, color: '#e0e8ff', color2: '#ff60ff', speed: 6, size: 0.2, life: 0.6 });
    this.fx.text(d.x, d.y + 2, d.z, 'just a reflection!', 'small');
    play('smash');
  }

  kill(d, cause, vel = null) {
    if (!d.alive) return;
    d.alive = false;
    const t = this.types[d.type];
    const size = d.def.radius;
    this.fx.gore(d.x, d.y, d.z, t.color, size, vel ? { x: vel.x * 0.4, y: 0, z: vel.z * 0.4 } : null);
    play(cause === 'ram' ? 'splat' : size > 1.2 ? 'crunch' : 'splat');
    this.hooks.onKill && this.hooks.onKill(d, cause);
  }

  clear() { this.list.length = 0; }

  // ------------------------------------------------------------ update
  update(dt, ctx) {
    const { vehicle, terrain, safeZones, time } = ctx;
    const vp = vehicle.pos;
    const vyaw = vehicle.yaw, cy = Math.cos(vyaw), sy = Math.sin(vyaw);
    const hull = vehicle.hull;
    this._rebuildGrid();
    let leeches = 0;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const d = this.list[i];
      if (!d.alive) { this.list.splice(i, 1); continue; }
      const def = d.def;
      d.flash = Math.max(0, d.flash - dt * 5);
      d.ramCd -= dt; d.attackCd -= dt; d.shotCd -= dt; d.spawnT += dt;
      d.phase += dt * (def.speed > 0 ? 1 + Math.hypot(d.vx, d.vz) * 0.3 : 1);

      // Burning
      if (d.burn > 0) {
        d.burn -= dt;
        if (Math.random() < dt * 10) this.fx.fire(d.x, d.y + 0.8, d.z, 1);
        if (this.damage(d, 10 * dt, { cause: 'burn' })) continue;
      }

      // Attached leeches ride along
      if (d.leech) {
        leeches++;
        tmpP.copy(d.leech).applyMatrix4(vehicle.root.matrixWorld);
        d.x = tmpP.x; d.y = tmpP.y; d.z = tmpP.z;
        if (d.attackCd <= 0) {
          d.attackCd = 1 / def.attackRate;
          vehicle.damageAt(tmpP, def.damage, {});
        }
        const spinning = Math.abs(vehicle.yawRate) > 1.3 && vehicle.speed > 2.5;
        if ((spinning && Math.random() < dt * 2.5) || vehicle.vel.y > 4 || ctx.shake) {
          d.leech = null;
          d.airborne = true;
          d.vx = (Math.random() - 0.5) * 14; d.vz = (Math.random() - 0.5) * 14; d.vy = 7;
          d.stun = 1;
        }
        continue;
      }

      const dx = vp.x - d.x, dz = vp.z - d.z;
      const dist = Math.hypot(dx, dz);
      if (dist > PERFORMANCE.despawn && !d.fromBoss) { d.alive = false; this.list.splice(i, 1); continue; }

      // Knocked through the air
      if (d.airborne) {
        d.vy -= DEMON_AI.knockbackGravity * dt;
        d.x += d.vx * dt; d.z += d.vz * dt; d.y += d.vy * dt;
        const gy = this._groundY(d, terrain);
        if (d.y <= gy && d.vy < 0) {
          d.y = gy; d.airborne = false;
          const impact = -d.vy;
          d.vx *= 0.3; d.vz *= 0.3; d.vy = 0;
          if (impact > 14 && this.damage(d, impact * 1.5, { cause: 'ram' })) continue;
        }
        continue;
      }
      if (d.stun > 0) { d.stun -= dt; d.vx *= 0.9; d.vz *= 0.9; }

      // Decide where to go
      let tx = 0, tz = 0, wantSpeed = def.speed;
      const inSafe = safeZones.some((s) => Math.hypot(s.x - d.x, s.z - d.z) < DEMON_AI.shopSafeRadius);
      const playerSafe = ctx.playerSafe;
      const aggro = (dist < DEMON_AI.aggroRange || d.aggro) && !playerSafe && !ctx.playerHidden;
      if (inSafe) {
        const s = safeZones.find((z) => Math.hypot(z.x - d.x, z.z - d.z) < DEMON_AI.shopSafeRadius);
        tx = d.x - s.x; tz = d.z - s.z;
      } else if (aggro && d.stun <= 0) {
        if (def.behavior === 'ranged') {
          const want = def.range * 0.55;
          if (dist > def.range * 0.75) { tx = dx; tz = dz; }
          else if (dist < def.range * 0.35) { tx = -dx; tz = -dz; }
          else { tx = -dz * (d.phase % 20 < 10 ? 1 : -1); tz = dx * (d.phase % 20 < 10 ? 1 : -1); wantSpeed *= 0.6; }
          void want;
        } else {
          // lead the target a little
          tx = dx + vehicle.vel.x * 0.3; tz = dz + vehicle.vel.z * 0.3;
        }
      } else {
        d.wanderT -= dt;
        if (d.wanderT <= 0) { d.wanderT = 2 + Math.random() * 4; d.wanderX = d.x + (Math.random() - 0.5) * 20; d.wanderZ = d.z + (Math.random() - 0.5) * 20; }
        tx = d.wanderX - d.x; tz = d.wanderZ - d.z; wantSpeed *= 0.35;
      }
      if (def.behavior === 'turret') wantSpeed = 0;
      const tl = Math.hypot(tx, tz) || 1;
      let dvx = (tx / tl) * wantSpeed, dvz = (tz / tl) * wantSpeed;

      // separation
      if (!def.flying) {
        this.query(d.x, d.z, def.radius + 1, (o) => {
          if (o === d || o.leech) return;
          const ox = d.x - o.x, oz = d.z - o.z;
          const ol = Math.hypot(ox, oz), min = def.radius + o.def.radius;
          if (ol < min && ol > 0.001) { const push = (min - ol) / min * 6; dvx += (ox / ol) * push; dvz += (oz / ol) * push; }
        });
      }
      const accel = d.stun > 0 ? 0 : 8;
      d.vx += (dvx - d.vx) * Math.min(1, accel * dt);
      d.vz += (dvz - d.vz) * Math.min(1, accel * dt);
      let nx = d.x + d.vx * dt, nz = d.z + d.vz * dt;
      if (def.swim) {
        const lq = terrain.liquidAt(nx, nz);
        if (!lq || terrain.heightAt(nx, nz) > lq.level - 0.3) { nx = d.x; nz = d.z; d.vx *= -0.5; d.vz *= -0.5; }
      }
      d.x = nx; d.z = nz;
      d.y = this._groundY(d, terrain);
      if (Math.hypot(d.vx, d.vz) > 0.3) d.yaw = dampAngle(d.yaw, Math.atan2(d.vx, d.vz), 8, dt);
      if (aggro && (def.behavior === 'ranged' || def.behavior === 'turret')) d.yaw = dampAngle(d.yaw, Math.atan2(dx, dz), 6, dt);

      // Walking into lava is a bad idea for most demons
      if (!def.flying && !def.fireImmune && !def.swim) {
        const lq = terrain.liquidAt(d.x, d.z);
        if (lq && (lq.type === 'lava' || lq.type === 'slag') && terrain.heightAt(d.x, d.z) < lq.level) {
          if (Math.random() < dt * 8) this.fx.fire(d.x, d.y, d.z, 1);
          if (this.damage(d, 40 * dt, { cause: 'lava' })) continue;
        }
      }

      // Ranged attacks
      if (aggro && (def.behavior === 'ranged' || def.behavior === 'turret') && d.shotCd <= 0 && dist < def.range && !d.illusion) {
        d.shotCd = 1 / def.shotRate * (0.8 + Math.random() * 0.4);
        const h = d.y + (def.flying ? 0 : def.radius * 1.2);
        this.hooks.onShoot && this.hooks.onShoot(d, d.x, h, d.z);
      }

      // Contact with the vehicle (using the vehicle's box shape)
      const ldx = d.x - vp.x, ldz = d.z - vp.z;
      if (Math.abs(ldx) < 12 && Math.abs(ldz) < 12 && Math.abs(d.y - vp.y) < 4 + (def.flying ? 2 : 0)) {
        const lx = ldx * cy - ldz * sy, lz = ldx * sy + ldz * cy;
        const cx = clamp(lx, hull.minX, hull.maxX), cz = clamp(lz, hull.minZ, hull.maxZ);
        const ox = lx - cx, oz = lz - cz;
        const od = Math.hypot(ox, oz);
        const inside = lx === cx && lz === cz;
        if (od < def.radius || inside) {
          // normal from vehicle to demon in world space
          let nlx = ox, nlz = oz;
          if (inside || od < 0.001) { nlx = lx; nlz = lz; }
          const nl = Math.hypot(nlx, nlz) || 1;
          nlx /= nl; nlz /= nl;
          const nwx = nlx * cy + nlz * sy, nwz = -nlx * sy + nlz * cy;
          const info = { lx: cx, lz: cz, nx: nwx, nz: nwz, pen: def.radius - (inside ? -0.2 : od) };
          this.hooks.onContact && this.hooks.onContact(d, info);
          if (!d.alive) continue;
          if (d.illusion) { this.pop(d); continue; }
          if (def.behavior === 'leech' && !d.leech && !d.airborne && aggro) {
            d.leech = new THREE.Vector3(cx + nlx * 0.3, 0.3, cz + nlz * 0.3);
            continue;
          }
          if (def.damage > 0 && d.attackCd <= 0 && aggro && !d.airborne) {
            d.attackCd = 1 / def.attackRate;
            tmpP.set(d.x - nwx * def.radius, d.y + 0.6, d.z - nwz * def.radius);
            vehicle.damageAt(tmpP, def.damage, { burn: def.burns });
            this.fx.sparks(tmpP.x, tmpP.y, tmpP.z, def.burns ? '#ff8020' : '#ffd060', 4);
          }
        }
      }
    }
    this.leechCount = leeches;
  }

  render(time) {
    for (const id in this.types) this.types[id].mesh.count = 0;
    for (const d of this.list) {
      if (!d.alive) continue;
      const t = this.types[d.type];
      const i = t.mesh.count++;
      const moving = Math.min(1, Math.hypot(d.vx, d.vz) / 3);
      const bob = d.def.flying ? Math.sin(d.phase * 3) * 0.2 : Math.abs(Math.sin(d.phase * 5)) * 0.15 * moving;
      const sq = 1 + d.flash * 0.25;
      const spawnS = Math.min(1, d.spawnT * 3) * (d.elite ? ELITE.scale : 1);
      if (d.elite && Math.random() < 0.2) this.fx.burst(d.x, d.y + d.def.radius * 1.2, d.z, { count: 1, color: '#ffd040', color2: '#fff0a0', speed: 1.5, up: 1, size: 0.18, life: 0.6, gravity: -3, jitter: d.def.radius * 1.5 });
      tmpE.set(d.airborne ? d.phase * 3 : Math.sin(d.phase * 5) * 0.08 * moving, d.yaw, d.leech ? 0.4 : 0);
      tmpQ.setFromEuler(tmpE);
      tmpM.compose(tmpP.set(d.x, d.y + bob, d.z), tmpQ, tmpS.set(sq * spawnS, (2 - sq) * spawnS, sq * spawnS));
      t.mesh.setMatrixAt(i, tmpM);
      if (d.flash > 0) tmpC.setRGB(1 + d.flash * 3, 1 + d.flash * 3, 1 + d.flash * 3);
      else if (d.burn > 0) tmpC.setRGB(1.8, 0.9, 0.4);
      else if (d.elite) { const p = 1.3 + Math.sin(time * 6 + d.phase) * 0.35; tmpC.setRGB(p * 1.4, p * 1.1, p * 0.3); }
      else if (d.illusion) tmpC.setRGB(1.1, 1.1, 1.3);
      else tmpC.setRGB(1, 1, 1);
      t.mesh.setColorAt(i, tmpC);
    }
    for (const id in this.types) {
      const m = this.types[id].mesh;
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
  }
}
