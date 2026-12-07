// The player's vehicle: driving physics, visuals built from the blueprint,
// damage, parts breaking off, and in-vehicle repairs.
import * as THREE from 'three';
import { R, GROUP, groups } from '../core/physics.js';
import { DRIVING, SURFACES, LIQUIDS, GRID } from '../settings/vehicle.js';
import { DAMAGE } from '../settings/combat.js';
import { REPAIR } from '../settings/economy.js';
import { PARTS, PART_MODELS } from '../data/parts.js';
import { Blueprint, chassisCells, key, NEIGHBORS } from './blueprint.js';
import { cachedGeometry, buildGeometry, newFlatMaterial } from '../core/models.js';
import { clamp, damp, lerp, dampAngle } from '../core/util.js';

const C = GRID.cellSize;
const BASE_Y = -0.25 + C / 2;
const ZAXIS = new THREE.Vector3(0, 0, 1);
const v3 = new THREE.Vector3(), v3b = new THREE.Vector3();

export const CELL_BASE_Y = BASE_Y;

export function cellToLocal(cell, out = new THREE.Vector3()) {
  return out.set(cell[0] * C, BASE_Y + cell[1] * C, cell[2] * C);
}

export class Vehicle {
  constructor(scene, physicsWorld, blueprintData, hooks = {}) {
    this.scene = scene;
    this.world = physicsWorld;
    this.hooks = hooks;
    this.root = new THREE.Group();
    this.root.rotation.order = 'YXZ';
    scene.add(this.root);
    this.partRt = [];
    this.wheels = [];
    this.chassisMeshes = [];

    // Physics: a kinematic ball moved by a character controller
    const Rd = DRIVING.ballRadius;
    this.body = physicsWorld.createRigidBody(R.RigidBodyDesc.kinematicPositionBased().setTranslation(0, 10, 0));
    this.collider = physicsWorld.createCollider(
      R.ColliderDesc.ball(Rd).setCollisionGroups(groups(GROUP.CAR, GROUP.WORLD)), this.body);
    this.kcc = physicsWorld.createCharacterController(0.05);
    this.kcc.setMaxSlopeClimbAngle((58 * Math.PI) / 180);
    this.kcc.setMinSlopeSlideAngle((70 * Math.PI) / 180);
    this.kcc.enableAutostep(0.45, 0.3, false);
    this.kcc.enableSnapToGround(0.45);
    this.kcc.setSlideEnabled(true);
    this.queryGroups = groups(0xffff, GROUP.WORLD);

    this.yaw = 0;
    this.yawRate = 0;
    this.vel = new THREE.Vector3();
    this.grounded = false;
    this.supported = false;
    this.pos = new THREE.Vector3(0, 10, 0);
    this.prevPos = new THREE.Vector3(0, 10, 0);
    this.prevYaw = 0;
    this.pitch = 0; this.roll = 0;
    this.boostTank = 1;
    this.boosting = false;
    this.jumpCd = 0;
    this.invuln = 0;
    this.steerVis = 0;
    this.throttle = 0;
    this.inLiquid = null;
    this.ground = null;
    this.wrecked = false;
    this.lastGroundVy = 0;

    this.setBlueprint(new Blueprint(blueprintData));
  }

  // ------------------------------------------------------------ building
  setBlueprint(bp) {
    this.bp = bp;
    this.rebuild();
  }

  rebuild() {
    for (const rt of this.partRt) if (rt && rt.group) this.root.remove(rt.group);
    for (const m of this.chassisMeshes) this.root.remove(m);
    this.partRt = [];
    this.wheels = [];
    this.chassisMeshes = [];
    this._buildChassis();
    this.bp.parts.forEach((p, i) => { this.partRt[i] = null; if (!p.missing) this._buildPart(i); });
    this.refreshStats();
  }

  refreshStats() {
    this.bp.invalidate();
    this.stats = this.bp.stats();
    this._computeHull();
  }

  _computeHull() {
    const { body, cabin } = chassisCells(this.bp.chassis);
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity, y1 = -Infinity;
    const add = (c) => {
      x0 = Math.min(x0, c[0]); x1 = Math.max(x1, c[0]); z0 = Math.min(z0, c[2]); z1 = Math.max(z1, c[2]); y1 = Math.max(y1, c[1]);
    };
    body.forEach(add); cabin.forEach(add);
    this.bp.parts.forEach((p) => { if (!p.missing) add(p.cell); });
    this.hull = {
      minX: x0 * C - C / 2 - 0.15, maxX: x1 * C + C / 2 + 0.15, minZ: z0 * C - C / 2, maxZ: z1 * C + C / 2,
      top: BASE_Y + y1 * C + C / 2,
    };
    this.hull.radius = Math.max(-this.hull.minX, this.hull.maxX, -this.hull.minZ, this.hull.maxZ);
  }

  _buildChassis() {
    const ch = this.bp.chassis;
    const { hw, hl, h } = chassisCells(ch);
    const W = (hw * 2 + 1) * C, L = (hl * 2 + 1) * C, H = h * C;
    const yb = BASE_Y - C / 2;
    const prims = [
      ['box', W * 0.98, H * 0.98, L * 0.98, 0, yb + H / 2, 0, ch.color],
      ['box', W * 1.01, 0.12, L * 1.01, 0, yb + 0.1, 0, ch.trim],
      ['box', W * 0.6, H * 0.4, 0.06, 0, yb + H * 0.5, L / 2, '#1a1a1a'],
      ['box', 0.22, 0.14, 0.06, W * 0.36, yb + H * 0.7, L / 2 + 0.01, '#fff4a0'],
      ['box', 0.22, 0.14, 0.06, -W * 0.36, yb + H * 0.7, L / 2 + 0.01, '#fff4a0'],
      ['box', 0.2, 0.12, 0.06, W * 0.38, yb + H * 0.7, -L / 2 - 0.01, '#ff2020'],
      ['box', 0.2, 0.12, 0.06, -W * 0.38, yb + H * 0.7, -L / 2 - 0.01, '#ff2020'],
    ];
    if (ch.id === 'hotrod' || ch.kind === 'car') prims.push(['box', W * 0.3, 0.04, L * 0.4, 0, yb + H + 0.01, L * 0.25, ch.trim]);
    // Cabin (the driver lives here, forever)
    const cy = BASE_Y + h * C, cz = -0.5 * C, CW = 3 * C, CL = 2 * C;
    if (ch.tracks) {
      prims.push(['cyl', CW * 0.42, C * 0.55, CW * 0.48, 0, cy - C * 0.2, cz, ch.trim]);
      prims.push(['ico', 0.2, 0, 0, 0, cy + 0.2, cz, '#e0b090'], ['cyl', 0.24, 0.16, 0.24, 0, cy + 0.32, cz, '#4a5a2a'],
        ['box', 0.28, 0.06, 0.05, 0, cy + 0.22, cz + 0.18, '#101010']);
    } else {
      prims.push(
        ['box', CW * 0.96, C * 0.42, CL * 0.96, 0, cy - C * 0.29, cz, ch.color],
        ['box', CW * 0.9, 0.08, CL * 0.86, 0, cy + C * 0.44, cz - 0.04, ch.color],
        ['box', 0.08, C * 0.5, 0.08, CW * 0.44, cy + 0.12, cz + CL * 0.42, ch.trim],
        ['box', 0.08, C * 0.5, 0.08, -CW * 0.44, cy + 0.12, cz + CL * 0.42, ch.trim],
        ['box', 0.08, C * 0.5, 0.08, CW * 0.44, cy + 0.12, cz - CL * 0.44, ch.trim],
        ['box', 0.08, C * 0.5, 0.08, -CW * 0.44, cy + 0.12, cz - CL * 0.44, ch.trim],
        ['ico', 0.19, 0, 0, 0.18, cy + 0.12, cz + 0.05, '#e0b090'],
        ['box', 0.3, 0.07, 0.06, 0.18, cy + 0.15, cz + 0.22, '#101010'],
        ['box', 0.36, 0.12, 0.36, 0.18, cy + 0.3, cz + 0.02, '#3a2a1a'],
        ['cyl', 0.13, 0.03, 0.13, 0.18, cy - 0.04, cz + 0.32, '#202020', 70, 0, 0],
      );
    }
    const geo = buildGeometry(prims);
    const mat = newFlatMaterial();
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true;
    mesh.userData = { kind: 'chassis' };
    this.root.add(mesh);
    this.chassisMeshes.push(mesh);
    this.chassisMat = mat;

    // Wheels or tracks
    if (ch.tracks) {
      const tg = buildGeometry([['box', 0.5, 0.7, L * 1.05, 0, 0, 0, '#2a2a2a'], ['box', 0.52, 0.12, L * 1.0, 0, 0.28, 0, '#3a3a3a']]);
      for (const sx of [-1, 1]) {
        const m = new THREE.Mesh(tg, mat);
        m.position.set(sx * (W / 2 + 0.25), -0.38, 0);
        m.castShadow = true;
        m.userData = { kind: 'chassis' };
        this.root.add(m);
        this.chassisMeshes.push(m);
      }
    } else {
      const wr = ch.wheels === 6 ? 0.48 : 0.42;
      const wg = buildGeometry([['cyl', wr, 0.34, wr, 0, 0, 0, '#1e1e1e', 0, 0, 90], ['cyl', wr * 0.5, 0.36, wr * 0.5, 0, 0, 0, '#8a8a8a', 0, 0, 90]]);
      const zs = ch.wheels === 6 ? [L / 2 - 0.5, 0, -L / 2 + 0.5] : [L / 2 - 0.45, -L / 2 + 0.45];
      zs.forEach((z, zi) => {
        for (const sx of [-1, 1]) {
          const m = new THREE.Mesh(wg, mat);
          m.position.set(sx * (W / 2 + 0.12), -0.75 + wr, z);
          m.rotation.order = 'YXZ';
          m.castShadow = true;
          m.userData = { kind: 'chassis' };
          this.root.add(m);
          this.chassisMeshes.push(m);
          this.wheels.push({ mesh: m, front: zi === 0, r: wr });
        }
      });
    }
  }

  _buildPart(i) {
    const p = this.bp.parts[i];
    const def = PARTS[p.id];
    const M = PART_MODELS[def.model];
    const mat = newFlatMaterial();
    if (M.glow) { mat.emissive.set(M.glow); mat.emissiveIntensity = 0.3; }
    const g = new THREE.Group();
    cellToLocal(p.cell, g.position);
    if (def.directional) g.quaternion.setFromUnitVectors(ZAXIS, v3.set(p.face[0], p.face[1], p.face[2]));
    const tag = { kind: 'part', index: i };
    const mk = (prims, k) => {
      const geo = cachedGeometry(def.model + ':' + k, prims);
      if (!geo) return null;
      const m = new THREE.Mesh(geo, mat);
      m.castShadow = true;
      m.userData = tag;
      return m;
    };
    const base = mk(M.base, 'base');
    if (base) g.add(base);
    let turret = null, barrel = null, spin = null;
    if (M.turret) {
      turret = new THREE.Group();
      turret.position.y = M.turretY || 0;
      const tm = mk(M.turret, 'turret'); if (tm) turret.add(tm);
      barrel = new THREE.Group();
      barrel.position.y = M.barrelY || 0;
      const bm = mk(M.barrel, 'barrel'); if (bm) barrel.add(bm);
      turret.add(barrel);
      g.add(turret);
    }
    if (M.spin) {
      spin = new THREE.Group();
      if (M.spinOffset) spin.position.set(...M.spinOffset);
      const sm = mk(M.spin, 'spin'); if (sm) spin.add(sm);
      g.add(spin);
    }
    this.root.add(g);
    this.partRt[i] = {
      index: i, def, group: g, turret, barrel, spin, spinAxis: M.spinAxis || 'y', mat, glow: M.glow,
      muzzle: M.muzzle ? new THREE.Vector3(...M.muzzle) : null, flame: M.flame, flash: 0, cooldown: Math.random() * 0.2, burn: 0, yaw: 0, pitch: 0,
    };
  }

  // ------------------------------------------------------------ placement
  spawnAt(x, y, z, yaw = 0) {
    this.body.setTranslation({ x, y, z }, true);
    this.body.setNextKinematicTranslation({ x, y, z });
    this.pos.set(x, y, z);
    this.prevPos.set(x, y, z);
    this.yaw = this.prevYaw = yaw;
    this.vel.set(0, 0, 0);
    this.yawRate = 0;
    this.invuln = DAMAGE.invulnerableAfterRespawn;
    this.wrecked = false;
  }

  get speed() { return Math.hypot(this.vel.x, this.vel.z); }
  get forward() { return v3b.set(Math.sin(this.yaw), 0, Math.cos(this.yaw)); }
  get mass() { return this.stats.mass; }

  // ------------------------------------------------------------ driving
  physicsStep(dt, c, env) {
    const s = this.stats, T = env.terrain;
    const Rd = DRIVING.ballRadius;
    const p = this.body.translation();
    this.prevPos.copy(this.pos);
    this.prevYaw = this.yaw;
    const gi = T.groundInfo(p.x, p.z);
    this.ground = gi;
    const lq = gi.region.def.terrain.liquid;
    const level = lq ? lq.level : -Infinity;
    const bottom = p.y - Rd;
    const liquidDef = lq ? LIQUIDS[lq.type] : null;
    const overLiquid = lq && gi.height < level;

    // Floating & hovering
    let support = null;
    if (s.hovering) support = Math.max(gi.height, overLiquid ? level : -Infinity) + DRIVING.hoverHeight + Rd;
    else if (overLiquid && s.buoyancy >= s.mass && lq.type !== 'lava' && lq.type !== 'slag') support = level + Rd * 0.35;
    if (support !== null && support < gi.height + Rd) support = null;
    this.supported = support !== null && p.y <= support + 0.4;
    this.inLiquid = overLiquid && bottom < level - 0.05 && !s.hovering ? lq : null;
    this.floating = this.supported && !s.hovering;
    const onGround = this.grounded || this.supported;

    // Basis vectors
    const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw);
    const rx = -Math.cos(this.yaw), rz = Math.sin(this.yaw);
    let vF = this.vel.x * fx + this.vel.z * fz;
    let vS = this.vel.x * rx + this.vel.z * rz;

    // Grip & drag from surface / liquid
    let grip = s.grip * (SURFACES[gi.surface]?.grip ?? 1);
    if (gi.surface === 'ice') grip = s.grip * s.iceTraction;
    let speedMul = 1, drag = SURFACES[gi.surface]?.drag ?? 0;
    if (s.hovering) grip = DRIVING.hoverGrip;
    if (this.inLiquid) {
      if (this.floating) { speedMul = DRIVING.floatSpeedFactor; grip *= 0.55; }
      else if (lq.type === 'water' && level - bottom > 1.2) speedMul = DRIVING.sinkSpeedFactor;
      drag += liquidDef.drag * (this.floating ? 0.3 : 1);
      if (liquidDef.stickyDrag) drag += liquidDef.stickyDrag * (s.mass / 1500) * (s.tracks ? 0.15 : 1);
    }
    drag += env.extraDrag || 0;

    // Boost
    this.boosting = false;
    if (c.boost && s.boost > 0 && this.boostTank > 0.02 && onGround) {
      this.boosting = true;
      this.boostTank = Math.max(0, this.boostTank - DRIVING.boostDrainPerSec * dt);
    } else this.boostTank = Math.min(1, this.boostTank + DRIVING.boostRegenPerSec * dt);

    const top = s.topSpeed * speedMul * (this.boosting ? DRIVING.boostTopSpeed : 1);
    let accel = s.accel * speedMul;
    if (this.boosting) accel += DRIVING.boostAccel * Math.sqrt(s.boost) * Math.sqrt(1500 / s.mass);

    this.throttle = c.throttle;
    if (onGround) {
      const t = c.handbrake ? 0 : c.throttle;
      if (t > 0 || this.boosting) {
        const tt = this.boosting ? 1 : t;
        if (vF < -0.5) vF += DRIVING.brakeStrength * dt;
        else vF += accel * tt * Math.max(0, 1 - Math.pow(Math.max(0, vF) / top, 2)) * dt;
      } else if (t < 0) {
        if (vF > 0.5) vF -= DRIVING.brakeStrength * dt;
        else vF -= accel * 0.7 * Math.max(0, 1 - Math.pow(Math.max(0, -vF) / (top * DRIVING.reverseSpeedFactor), 2)) * dt;
      } else {
        vF *= Math.exp(-DRIVING.coastDrag * dt);
        vF -= Math.sign(vF) * Math.min(Math.abs(vF), 1.5 * dt);
      }
      if (c.handbrake) vF *= Math.exp(-DRIVING.handbrakeDrag * dt);
      const gripNow = DRIVING.gripStrength * grip * (c.handbrake ? DRIVING.handbrakeGrip : 1);
      vS *= Math.exp(-gripNow * dt);
      if (vF > top * 1.02 && !this.boosting) vF = damp(vF, top, 2, dt);
    }
    vF -= DRIVING.airDrag * vF * Math.abs(vF) * dt;
    const dragK = Math.exp(-drag * dt);
    vF *= dragK; vS *= dragK;

    // Steering
    const absF = Math.abs(vF);
    let sf = clamp(absF / DRIVING.steerSpeedForFullTurn, 0, 1);
    if (s.tracks) sf = Math.max(sf, 0.75);
    const loss = 1 - DRIVING.highSpeedSteerLoss * clamp(absF / s.topSpeed, 0, 1);
    const dir = vF < -0.5 && !(s.tracks && absF < 1) ? -1 : 1;
    let targetRate = -c.steer * s.turn * sf * loss * dir * (c.handbrake ? DRIVING.handbrakeTurnBoost : 1);
    if (!onGround) targetRate *= DRIVING.airControl;
    if (gi.surface === 'ice' && !s.hovering) targetRate *= 0.8 + 0.2 * s.iceGripFactor;
    this.yawRate = damp(this.yawRate, targetRate, onGround ? 10 : 2, dt);
    this.yaw += this.yawRate * dt;
    this.steerVis = damp(this.steerVis, c.steer, 10, dt);

    let vx = fx * vF + rx * vS, vz = fz * vF + rz * vS;

    // Hills push you back down (engine must overcome this)
    if (this.grounded && !this.supported) {
      const n = T.normalAt(p.x, p.z, v3);
      const g = DRIVING.slopeGravity * n.y;
      vx += n.x * g * dt; vz += n.z * g * dt;
    }

    // Vertical
    const grav = DRIVING.gravity * (env.gravityScale || 1);
    let vy = this.vel.y;
    this.jumpCd -= dt;
    if (this.supported) {
      vy = clamp((support - p.y) * 7, -6, 10);
      if (this.floating) vy += Math.sin(performance.now() / 400) * 0.3;
    } else if (this.grounded) vy = -2;
    else vy -= grav * dt;
    if (c.jump && s.jump > 0 && onGround && this.jumpCd <= 0) {
      vy = DRIVING.jumpVelocity * Math.min(2.2, Math.sqrt(s.jump)) * clamp(Math.sqrt(2200 / s.mass), 0.35, 1.3);
      this.jumpCd = DRIVING.jumpCooldown;
      this.supported = false;
      this.hooks.onJump && this.hooks.onJump();
    }
    if (this.grounded && !this.supported) vy -= DRIVING.downforce * dt;

    // Move with collisions
    const desired = { x: vx * dt, y: vy * dt, z: vz * dt };
    const fallVy = vy;
    this.kcc.computeColliderMovement(this.collider, desired, undefined, this.queryGroups);
    const mv = this.kcc.computedMovement();
    const wasGrounded = this.grounded;
    this.grounded = this.kcc.computedGrounded();
    const np = { x: p.x + mv.x, y: p.y + mv.y, z: p.z + mv.z };
    // never fall through the world
    const floor = T.heightAt(np.x, np.z) + Rd * 0.6;
    if (np.y < floor - 0.5) np.y = floor;
    this.body.setNextKinematicTranslation(np);
    this.pos.set(np.x, np.y, np.z);

    // Collisions with walls/rocks slow you down (the ground itself doesn't)
    const nCol = this.kcc.numComputedCollisions();
    let lostSpeed = 0;
    for (let i = 0; i < nCol; i++) {
      const col = this.kcc.computedCollision(i);
      if (!col) continue;
      const n = col.normal1;
      if (n.y > 0.55) continue; // floor / gentle slope
      const hl = Math.hypot(n.x, n.z);
      if (hl < 0.01) continue;
      const nx = n.x / hl, nz = n.z / hl;
      const into = vx * nx + vz * nz;
      if (into < 0) {
        vx -= nx * into; vz -= nz * into;
        lostSpeed = Math.max(lostSpeed, -into);
      }
    }
    if (lostSpeed > 9 && this.hooks.onCrash) this.hooks.onCrash(lostSpeed);
    // air time & landings (for juice: thump, dust, "BIG AIR")
    if (!this.grounded && !this.supported) this.airT = (this.airT || 0) + dt;
    else {
      if (!wasGrounded && this.airT > 0.2 && fallVy < -6 && this.hooks.onLand) this.hooks.onLand(-fallVy, this.airT);
      this.airT = 0;
    }
    if (this.grounded && !this.supported) {
      this.lastGroundVy = clamp(mv.y / dt, -30, 18);
      vy = this.lastGroundVy;
    } else if (wasGrounded && !this.grounded && vy < this.lastGroundVy && this.lastGroundVy > 0) {
      vy = this.lastGroundVy; // launched off a ramp
    }
    if (!this.grounded && !this.supported && mv.y > vy * dt + 0.01 && vy < 0) vy = mv.y / dt; // landed on something
    this.vel.set(vx, vy, vz);

    // Hazards
    if (this.invuln > 0) this.invuln -= dt;
    if (this.inLiquid && liquidDef) {
      if (liquidDef.damagePerSecond > 0) {
        const dmg = liquidDef.damagePerSecond / (1 + 1.6 * s.heatResist) * dt;
        this.damageBottom(dmg, true);
      }
      if (lq.type === 'water' && !this.floating && level - bottom > 1.4) this.damageBottom(liquidDef.floodDamagePerSecond * dt, false);
    }
  }

  // ------------------------------------------------------------ visuals
  updateVisual(dt, alpha, terrain, time) {
    const px = lerp(this.prevPos.x, this.pos.x, alpha), py = lerp(this.prevPos.y, this.pos.y, alpha), pz = lerp(this.prevPos.z, this.pos.z, alpha);
    this.root.position.set(px, py, pz);
    const yaw = this.prevYaw + (this.yaw - this.prevYaw) * alpha;
    // Tilt to match the ground
    let tp = 0, tr = 0;
    if (this.grounded && !this.supported) {
      const h = this.hull, len = (h.maxZ - h.minZ) * 0.5, wid = (h.maxX - h.minX) * 0.5;
      const fx = Math.sin(yaw), fz = Math.cos(yaw), lx = Math.cos(yaw), lz = -Math.sin(yaw);
      const hf = terrain.heightAt(px + fx * len, pz + fz * len), hb = terrain.heightAt(px - fx * len, pz - fz * len);
      const hl = terrain.heightAt(px + lx * wid, pz + lz * wid), hr = terrain.heightAt(px - lx * wid, pz - lz * wid);
      tp = -Math.atan2(hf - hb, len * 2);
      tr = Math.atan2(hl - hr, wid * 2);
      tp = clamp(tp, -0.6, 0.6); tr = clamp(tr, -0.5, 0.5);
    } else if (!this.supported) {
      tp = clamp(-Math.atan2(this.vel.y, Math.max(4, this.speed)) * 0.6, -0.5, 0.5);
    } else if (this.floating) {
      tp = Math.sin(time * 1.3) * 0.05; tr = Math.sin(time * 1.7) * 0.06;
    }
    // Body lean when cornering & accelerating
    tr += clamp(this.yawRate * this.speed * 0.004, -0.08, 0.08);
    tp += clamp(this.throttle * -0.025, -0.03, 0.03);
    this.pitch = damp(this.pitch, tp, 10, dt);
    this.roll = damp(this.roll, tr, 10, dt);
    this.root.rotation.set(this.pitch, yaw, this.roll);

    // Wheels
    const fwdSpeed = this.vel.x * Math.sin(this.yaw) + this.vel.z * Math.cos(this.yaw);
    for (const w of this.wheels) {
      w.mesh.rotation.x += (fwdSpeed / w.r) * dt;
      if (w.front) w.mesh.rotation.y = -this.steerVis * 0.45;
    }
    // Part effects
    for (const rt of this.partRt) {
      if (!rt) continue;
      if (rt.spin) {
        const sp = rt.def.sawDps ? 25 : rt.def.stats?.power ? 20 + this.speed : 18;
        rt.spin.rotation[rt.spinAxis] += sp * dt;
      }
      if (rt.flash > 0 || rt.burn > 0) {
        rt.flash = Math.max(0, rt.flash - dt * 6);
        if (rt.burn > 0) rt.mat.emissive.setRGB(1, 0.35 + Math.random() * 0.2, 0).multiplyScalar(0.5 + Math.random() * 0.3);
        else rt.mat.emissive.setRGB(rt.flash, rt.flash * 0.9, rt.flash * 0.8);
        rt.mat.emissiveIntensity = 1;
      } else if (rt.glow) { rt.mat.emissive.set(rt.glow); rt.mat.emissiveIntensity = 0.3; }
      else if (rt.mat.emissiveIntensity !== 0) { rt.mat.emissive.setRGB(0, 0, 0); }
    }
    if (this.chassisFlash > 0) {
      this.chassisFlash = Math.max(0, this.chassisFlash - dt * 6);
      this.chassisMat.emissive.setRGB(this.chassisFlash, this.chassisFlash * 0.4, this.chassisFlash * 0.3);
    }
    // invulnerability blink
    this.root.visible = !(this.invuln > 0 && Math.floor(time * 12) % 2 === 0 && this.invuln < DAMAGE.invulnerableAfterRespawn - 0.1);
  }

  // Burning parts tick down here
  updateBurns(dt) {
    for (const rt of this.partRt) {
      if (!rt || rt.burn <= 0) continue;
      rt.burn -= dt;
      this._damagePart(rt.index, DAMAGE.burnDamagePerSecond * dt / (1 + this.stats.heatResist * 0.8), true);
    }
  }

  partWorldPos(i, out = new THREE.Vector3()) {
    const rt = this.partRt[i];
    if (rt) return rt.group.getWorldPosition(out);
    return this.root.localToWorld(cellToLocal(this.bp.parts[i].cell, out));
  }

  // ------------------------------------------------------------ damage
  damageAt(worldPoint, amount, opts = {}) {
    if (this.invuln > 0 || this.wrecked || amount <= 0) return;
    const local = this.root.worldToLocal(v3.copy(worldPoint));
    let best = -1, bestD = Infinity;
    this.bp.parts.forEach((p, i) => {
      if (p.missing) return;
      const d = cellToLocal(p.cell, v3b).distanceTo(local);
      if (d < bestD) { bestD = d; best = i; }
    });
    const toChassis = best < 0 || bestD > DAMAGE.partHitSpread + C || Math.random() < DAMAGE.chassisDamageShare;
    if (toChassis) this.damageChassis(amount);
    else {
      this._damagePart(best, amount);
      if (opts.burn && this.partRt[best]) this.partRt[best].burn = DAMAGE.burnDuration;
    }
    return best;
  }

  damageChassis(amount) {
    if (this.invuln > 0 || this.wrecked) return;
    this.bp.chassisHp -= amount;
    this.chassisFlash = 1;
    this.hooks.onHurt && this.hooks.onHurt(amount);
    if (this.bp.chassisHp <= 0) {
      this.bp.chassisHp = 0;
      this.wrecked = true;
      this.hooks.onWrecked && this.hooks.onWrecked();
    }
  }

  // Lava/water hurts the bottom of the vehicle
  damageBottom(amount, burn) {
    if (this.invuln > 0 || this.wrecked) return;
    const low = [];
    this.bp.parts.forEach((p, i) => { if (!p.missing && p.cell[1] <= 0) low.push(i); });
    if (low.length && Math.random() < 0.75) {
      const i = low[Math.floor(Math.random() * low.length)];
      this._damagePart(i, amount * 1.6);
      if (burn && this.partRt[i] && Math.random() < 0.05) this.partRt[i].burn = 1.5;
    } else this.damageChassis(amount);
  }

  // Ramming self-damage hits the part on the impact side
  damagePartIndex(i, amount) { this._damagePart(i, amount); }

  _damagePart(i, amount, silent = false) {
    if (this.invuln > 0 || this.wrecked) return;
    const p = this.bp.parts[i];
    if (!p || p.missing) return;
    p.hp -= amount;
    const rt = this.partRt[i];
    if (rt && !silent) rt.flash = 1;
    if (!silent && this.hooks.onPartHit) this.hooks.onPartHit(i);
    if (p.hp <= 0) this.breakPart(i);
  }

  breakPart(i) {
    const p = this.bp.parts[i];
    if (p.missing) return;
    p.missing = true;
    p.hp = 0;
    this.bp.invalidate();
    const lost = [i];
    // Anything only attached through this part falls off too
    const conn = this.bp.connectedSet();
    this.bp.parts.forEach((q, j) => {
      if (!q.missing && !conn.has(j)) { q.missing = true; q.hp = 0; lost.push(j); }
    });
    this.bp.invalidate();
    for (const j of lost) {
      const rt = this.partRt[j];
      if (rt) {
        rt.group.updateMatrixWorld(true);
        const wp = new THREE.Vector3(), wq = new THREE.Quaternion();
        rt.group.getWorldPosition(wp);
        rt.group.getWorldQuaternion(wq);
        this.root.remove(rt.group);
        this.partRt[j] = null;
        this.hooks.onPartLost && this.hooks.onPartLost(rt, wp, wq, this.bp.parts[j]);
      }
    }
    this.refreshStats();
  }

  // ------------------------------------------------------------ repair
  // One repair step. Returns a short description or null when nothing is left to fix.
  repairStep(state) {
    const ch = this.bp.chassis;
    if (this.bp.chassisHp < ch.hp) {
      if (state.scrap < 1) return { noScrap: true };
      state.scrap -= 1;
      this.bp.chassisHp = Math.min(ch.hp, this.bp.chassisHp + REPAIR.hpPerScrap);
      return { what: 'chassis' };
    }
    const damaged = this.bp.parts.findIndex((p) => !p.missing && p.hp < PARTS[p.id].hp);
    if (damaged >= 0) {
      if (state.scrap < 1) return { noScrap: true };
      state.scrap -= 1;
      const p = this.bp.parts[damaged];
      p.hp = Math.min(PARTS[p.id].hp, p.hp + REPAIR.hpPerScrap);
      return { what: 'part', index: damaged };
    }
    // Re-attach missing parts that touch the vehicle
    const occ = this.bp.occupancy();
    const missing = this.bp.parts.findIndex((p) => p.missing && NEIGHBORS.some((n) => {
      const o = occ.get(key([p.cell[0] + n[0], p.cell[1] + n[1], p.cell[2] + n[2]]));
      return o && (o.type !== 'part' || !this.bp.parts[o.index].missing);
    }));
    if (missing >= 0) {
      const p = this.bp.parts[missing];
      const cost = PARTS[p.id].scrap;
      if (state.scrap < cost) return { noScrap: true, need: cost, part: p.id };
      state.scrap -= cost;
      p.missing = false;
      p.hp = PARTS[p.id].hp;
      this._buildPart(missing);
      this.refreshStats();
      return { what: 'rebuild', index: missing, part: p.id };
    }
    return null;
  }

  needsRepair() {
    return this.bp.chassisHp < this.bp.chassis.hp || this.bp.parts.some((p) => p.missing || p.hp < PARTS[p.id].hp);
  }

  // Free full repair (used after being towed)
  fullRepair() {
    this.bp.chassisHp = this.bp.chassis.hp;
    for (const p of this.bp.parts) { p.missing = false; p.hp = PARTS[p.id].hp; }
    this.rebuild();
  }

  // A dark copy of the vehicle model (for the Mirror Wastes boss)
  makeEvilClone() {
    const g = new THREE.Group();
    const mat = new THREE.MeshLambertMaterial({ color: '#2a1040', emissive: '#4a0a6a', emissiveIntensity: 0.5, flatShading: true });
    this.root.updateMatrixWorld(true);
    const inv = this.root.matrixWorld.clone().invert();
    this.root.traverse((o) => {
      if (o.isMesh) {
        const m = new THREE.Mesh(o.geometry, mat);
        m.applyMatrix4(inv.clone().multiply(o.matrixWorld));
        g.add(m);
      }
    });
    return g;
  }

  dispose() {
    this.scene.remove(this.root);
    this.world.removeCharacterController(this.kcc);
    this.world.removeRigidBody(this.body);
  }
}
