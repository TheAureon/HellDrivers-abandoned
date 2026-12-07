// Ramming! Damage = closing speed × your weight × the part you hit with.
// Small demons splat. Heavy demons bounce you off. Spiky ones bite back.
import * as THREE from 'three';
import { RAM } from '../settings/combat.js';
import { JUICE } from '../settings/juice.js';
import { GRID } from '../settings/vehicle.js';
import { cellToLocal } from './vehicle.js';
import { play } from '../core/audio.js';

const C = GRID.cellSize;
const v1 = new THREE.Vector3(), v2 = new THREE.Vector3();

// Which part is at this spot on the vehicle (local x/z)? Returns {index, def} or null
function partAt(vehicle, lx, lz, ly = 0.3) {
  let best = null, bd = 1.1;
  vehicle.bp.parts.forEach((p, i) => {
    if (p.missing) return;
    cellToLocal(p.cell, v1);
    const d = Math.hypot(v1.x - lx, (v1.y - ly) * 0.5, v1.z - lz);
    if (d < bd) { bd = d; best = { index: i, def: vehicle.partRt[i] ? vehicle.partRt[i].def : null }; }
  });
  return best && best.def ? best : null;
}

export class Combat {
  constructor(game) { this.g = game; }

  // A demon is touching the vehicle
  demonContact(d, info) {
    const g = this.g, v = g.vehicle, def = d.def;
    const vel = v.vel;
    const closing = (vel.x - d.vx) * info.nx + (vel.z - d.vz) * info.nz; // >0: driving into it
    const part = partAt(v, info.lx, info.lz);
    // Buzzsaws grind anything touching them
    if (part && part.def.sawDps) {
      g.demons.damage(d, part.def.sawDps * g.dt, { cause: 'ram' });
      if (Math.random() < 0.5) g.fx.burst(d.x, d.y + 0.6, d.z, { count: 2, color: '#c01010', speed: 6, size: 0.12, life: 0.3 });
      if (!d.alive) return;
    }
    if (d.leech) return;
    const heavy = def.mass > v.mass * RAM.bounceMassRatio * (v.stats.plow ? 3 : 1);
    if (closing < RAM.minSpeed || d.ramCd > 0) {
      // just shove it out of the way
      if (!heavy) { d.x += info.nx * info.pen * 0.8; d.z += info.nz * info.pen * 0.8; }
      else this._pushVehicleOut(info.nx, info.nz, info.pen);
      return;
    }
    d.ramCd = RAM.hitCooldown;
    const mult = part && part.def.melee ? part.def.melee : 1;
    const tonnes = v.mass / 1000;
    const dmg = closing * tonnes * RAM.damageFactor * mult * (def.armor ?? 1);
    const willDie = dmg >= d.hp && !d.illusion;
    const contact = v2.set(d.x - info.nx * def.radius, d.y + 0.5, d.z - info.nz * def.radius);

    if (def.thorns) {
      const thorn = def.thorns * Math.min(2, Math.max(0.3, closing / 15)) * RAM.thornFactor * (part && part.def.melee ? 0.5 : 1);
      v.damageAt(contact, thorn, {});
      g.fx.sparks(contact.x, contact.y, contact.z, '#ffffff', 6);
    }
    if (heavy && !willDie) {
      // Bounce off!
      const bounce = closing * (1 + RAM.bounceRestitution);
      vel.x -= info.nx * bounce; vel.z -= info.nz * bounce;
      vel.x *= 1 - RAM.bounceSpeedLoss * 0.5; vel.z *= 1 - RAM.bounceSpeedLoss * 0.5;
      this._pushVehicleOut(info.nx, info.nz, info.pen);
      if (part) v.damagePartIndex(part.index, closing * RAM.selfDamageFactor * (def.mass / 1000) * (part.def.melee ? 0.5 : 1));
      else v.damageChassis(closing * RAM.selfDamageFactor * 0.5 * (def.mass / 1000));
      g.cam.addShake(Math.min(0.7, closing / 30));
      g.cam.kick(-info.nx, 0.2, -info.nz, Math.min(1.2, closing / 15));
      g.juice.hitStop(JUICE.bonkHitStop);
      play('crunch');
      g.fx.text(d.x, d.y + def.radius * 2 + 1, d.z, 'BONK!', '', { scale: 1.2 });
      g.fx.sparks(contact.x, contact.y, contact.z, '#ffffff', 10);
      g.demons.damage(d, dmg, { cause: 'ram', vel });
      d.stun = 0.4;
      return;
    }
    g.demons.damage(d, dmg, { cause: 'ram', vel });
    if (d.alive) {
      // knocked flying
      d.airborne = true;
      d.vx = vel.x * RAM.knockback + info.nx * 4; d.vz = vel.z * RAM.knockback + info.nz * 4; d.vy = 5 + closing * 0.35;
      d.stun = 0.6;
      play('thud');
    }
    // hitting things slows you a little (heavier things more)
    const k = def.mass / (v.mass + def.mass);
    vel.x -= info.nx * closing * k; vel.z -= info.nz * closing * k;
    g.cam.addShake(Math.min(0.25, 0.05 + closing / 120));
  }

  // Big things: bosses and nests
  bigContacts() {
    const g = this.g, v = g.vehicle;
    for (const t of g.bigTargets) {
      if (t.boss) continue; // bosses handle their own touching
      const dx = t.x - v.pos.x, dz = t.z - v.pos.z;
      const dist = Math.hypot(dx, dz);
      const reach = t.radius + v.hull.radius * 0.7;
      if (dist < reach && Math.abs(t.y - v.pos.y) < t.radius + 3) {
        const nx = dx / (dist || 1), nz = dz / (dist || 1);
        this.ramBig(t, { nx, nz, pen: reach - dist });
      }
    }
  }

  ramBig(t, info) {
    const g = this.g, v = g.vehicle, vel = v.vel;
    const closing = vel.x * info.nx + vel.z * info.nz;
    this._pushVehicleOut(info.nx, info.nz, info.pen);
    if (closing < RAM.minSpeed) return;
    const now = performance.now();
    const holder = t.nest || t.boss || t;
    if (holder.lastRam && now - holder.lastRam < RAM.hitCooldown * 1000) return;
    holder.lastRam = now;
    const local = v.root.worldToLocal(v1.set(v.pos.x + info.nx * 2, v.pos.y, v.pos.z + info.nz * 2));
    const part = partAt(v, local.x, local.z);
    const mult = part && part.def.melee ? part.def.melee : 1;
    const dmg = closing * (v.mass / 1000) * RAM.damageFactor * mult * (t.ramArmor ?? 1) * 1.5;
    t.hit(dmg, { ram: true });
    const bounce = closing * (1 + RAM.bounceRestitution);
    vel.x -= info.nx * bounce; vel.z -= info.nz * bounce;
    if (part) v.damagePartIndex(part.index, closing * RAM.selfDamageFactor * 4 * (part.def.melee ? 0.5 : 1));
    else v.damageChassis(closing * RAM.selfDamageFactor * 2);
    g.cam.addShake(Math.min(0.8, closing / 25));
    g.cam.kick(-info.nx, 0.2, -info.nz, Math.min(1.4, closing / 12));
    g.juice.hitStop(JUICE.bonkHitStop * 1.3);
    g.cam.punch(4);
    g.fx.sparks(v.pos.x + info.nx * 2, v.pos.y + 0.5, v.pos.z + info.nz * 2, '#ffd060', 12);
    g.fx.text(v.pos.x + info.nx * 3, v.pos.y + 3, v.pos.z + info.nz * 3, `-${Math.round(dmg)}`, '');
    play('crunch');
  }

  _pushVehicleOut(nx, nz, pen) {
    const v = this.g.vehicle;
    if (pen <= 0) return;
    const p = v.body.translation();
    const np = { x: p.x - nx * pen * 0.6, y: p.y, z: p.z - nz * pen * 0.6 };
    v.body.setTranslation(np, true);
    v.body.setNextKinematicTranslation(np);
    v.pos.set(np.x, np.y, np.z);
    const into = v.vel.x * nx + v.vel.z * nz;
    if (into > 0) { v.vel.x -= nx * into; v.vel.z -= nz * into; }
  }
}
