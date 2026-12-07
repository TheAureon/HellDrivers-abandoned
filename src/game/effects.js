// Visual effects: particles (gore, sparks, fire, smoke), blood splats on the
// ground, beams (lightning, railgun), shockwave rings, explosions and
// floating text ("SPLAT!").
import * as THREE from 'three';
import { PERFORMANCE } from '../settings/world.js';

const tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpS = new THREE.Vector3(), tmpP = new THREE.Vector3(), tmpC = new THREE.Color();
const UP = new THREE.Vector3(0, 1, 0);

export class Effects {
  constructor(scene, camera, uiRoot) {
    this.scene = scene;
    this.camera = camera;
    // ---- particles
    const N = (this.N = PERFORMANCE.maxParticles);
    this.pMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: '#ffffff' }), N);
    this.pMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.pMesh.frustumCulled = false;
    this.pMesh.count = 0;
    for (let i = 0; i < N; i++) this.pMesh.setColorAt(i, tmpC.set('#ffffff'));
    scene.add(this.pMesh);
    this.p = { x: new Float32Array(N), y: new Float32Array(N), z: new Float32Array(N), vx: new Float32Array(N), vy: new Float32Array(N), vz: new Float32Array(N), life: new Float32Array(N), max: new Float32Array(N), size: new Float32Array(N), grav: new Float32Array(N), drag: new Float32Array(N), grow: new Float32Array(N), rot: new Float32Array(N) };
    this.pCount = 0;

    // ---- ground splats
    const D = 140;
    this.dMesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 0.05, 7), new THREE.MeshLambertMaterial({ color: '#ffffff', flatShading: true }), D);
    this.dMesh.frustumCulled = false;
    this.dMesh.count = 0;
    for (let i = 0; i < D; i++) this.dMesh.setColorAt(i, tmpC.set('#600000'));
    scene.add(this.dMesh);
    this.decals = [];
    this.dNext = 0;
    this.D = D;

    // ---- beams (lightning, rails)
    const B = 128;
    this.bPos = new Float32Array(B * 6);
    this.bCol = new Float32Array(B * 6);
    const bg = new THREE.BufferGeometry();
    bg.setAttribute('position', new THREE.BufferAttribute(this.bPos, 3).setUsage(THREE.DynamicDrawUsage));
    bg.setAttribute('color', new THREE.BufferAttribute(this.bCol, 3).setUsage(THREE.DynamicDrawUsage));
    this.bLines = new THREE.LineSegments(bg, new THREE.LineBasicMaterial({ vertexColors: true }));
    this.bLines.frustumCulled = false;
    scene.add(this.bLines);
    this.beams = [];
    this.B = B;

    // ---- rings & flashes
    this.rings = [];
    this.ringGeo = new THREE.TorusGeometry(1, 0.15, 4, 28);
    this.ringGeo.rotateX(Math.PI / 2);
    this.flashGeo = new THREE.IcosahedronGeometry(1, 1);
    this.flashes = [];

    // ---- floating text
    this.textRoot = document.createElement('div');
    this.textRoot.className = 'floaters';
    uiRoot.appendChild(this.textRoot);
    this.texts = [];

    // ---- soul orbs: glowing bits that fly from a kill into your car
    const O = (this.O = 64);
    this.oMesh = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.22, 0), new THREE.MeshBasicMaterial({ color: '#ffd040' }), O);
    this.oMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.oMesh.frustumCulled = false;
    this.oMesh.count = 0;
    scene.add(this.oMesh);
    this.orbs = [];
    this.orbTarget = null;   // a Vector3 the orbs home in on (the car)
    this.onOrb = null;       // called each time one arrives
  }

  // Spawn n orbs that pop out, hang for a beat, then zip into orbTarget.
  soulOrbs(x, y, z, n) {
    for (let k = 0; k < n; k++) {
      if (this.orbs.length >= this.O) this.orbs.shift();
      const a = Math.random() * Math.PI * 2, sp = 3 + Math.random() * 4;
      this.orbs.push({ x, y: y + 0.6, z, vx: Math.cos(a) * sp, vy: 6 + Math.random() * 5, vz: Math.sin(a) * sp, t: 0, delay: 0.25 + k * 0.05 + Math.random() * 0.1, spin: Math.random() * 6 });
    }
  }

  // ------------------------------------------------------------ particles
  burst(x, y, z, o = {}) {
    const count = o.count ?? 10;
    const col = tmpC.set(o.color ?? '#ff3020');
    const col2 = o.color2 ? new THREE.Color(o.color2) : null;
    for (let k = 0; k < count; k++) {
      if (this.pCount >= this.N) this._kill(Math.floor(Math.random() * this.N));
      const i = this.pCount++;
      const P = this.p;
      const sp = (o.speed ?? 6) * (0.4 + Math.random() * 0.8);
      const th = Math.random() * Math.PI * 2;
      const up = o.up ?? 0.6;
      const spread = o.spread ?? 1;
      let dx = Math.cos(th) * spread, dz = Math.sin(th) * spread, dy = up + Math.random() * (1 - up * 0.5);
      if (o.dir) { dx = o.dir.x + dx * 0.3; dy = o.dir.y + dy * 0.3; dz = o.dir.z + dz * 0.3; }
      const l = Math.hypot(dx, dy, dz) || 1;
      P.x[i] = x + (Math.random() - 0.5) * (o.jitter ?? 0.3);
      P.y[i] = y + (Math.random() - 0.5) * (o.jitter ?? 0.3);
      P.z[i] = z + (Math.random() - 0.5) * (o.jitter ?? 0.3);
      P.vx[i] = (dx / l) * sp; P.vy[i] = (dy / l) * sp; P.vz[i] = (dz / l) * sp;
      if (o.vel) { P.vx[i] += o.vel.x; P.vy[i] += o.vel.y; P.vz[i] += o.vel.z; }
      P.max[i] = P.life[i] = (o.life ?? 0.8) * (0.6 + Math.random() * 0.7);
      P.size[i] = (o.size ?? 0.25) * (0.6 + Math.random() * 0.8);
      P.grav[i] = o.gravity ?? 20;
      P.drag[i] = o.drag ?? 0.5;
      P.grow[i] = o.grow ?? 0;
      P.rot[i] = Math.random() * 6;
      this.pMesh.setColorAt(i, col2 && Math.random() < 0.5 ? col2 : col);
    }
    this.pMesh.instanceColor.needsUpdate = true;
  }

  _kill(i) {
    const j = --this.pCount;
    if (i === j) return;
    const P = this.p;
    for (const k in P) P[k][i] = P[k][j];
    this.pMesh.getColorAt(j, tmpC);
    this.pMesh.setColorAt(i, tmpC);
  }

  // A splatted demon: chunks + blood + a ground stain
  gore(x, y, z, color, size = 1, vel = null) {
    this.burst(x, y + 0.5 * size, z, { count: Math.round(10 + size * 8), color, color2: '#8a0a0a', speed: 7 * Math.sqrt(size), up: 0.7, size: 0.28 * Math.sqrt(size), life: 1.1, vel });
    this.burst(x, y + 0.4 * size, z, { count: Math.round(8 + size * 6), color: '#c01010', color2: '#ff3030', speed: 5 * Math.sqrt(size), up: 0.9, size: 0.15, life: 0.7 });
    this.splat(x, y, z, 1.2 + size * 0.9);
  }

  splat(x, y, z, r, color = '#5a0606') {
    const i = this.dNext;
    this.dNext = (this.dNext + 1) % this.D;
    this.dMesh.count = Math.max(this.dMesh.count, i + 1);
    this.decals[i] = { x, y: y + 0.06, z, r: r * (0.8 + Math.random() * 0.4), life: 40, rot: Math.random() * 6 };
    this.dMesh.setColorAt(i, tmpC.set(color).multiplyScalar(0.8 + Math.random() * 0.4));
    this.dMesh.instanceColor.needsUpdate = true;
    this._setDecal(i);
  }

  _setDecal(i) {
    const d = this.decals[i];
    const s = d.r * Math.min(1, d.life / 5);
    tmpQ.setFromAxisAngle(UP, d.rot);
    tmpM.compose(tmpP.set(d.x, d.y, d.z), tmpQ, tmpS.set(s, 1, s * 0.8));
    this.dMesh.setMatrixAt(i, tmpM);
    this.dMesh.instanceMatrix.needsUpdate = true;
  }

  sparks(x, y, z, color = '#ffd060', count = 6) {
    this.burst(x, y, z, { count, color, speed: 8, up: 0.3, size: 0.1, life: 0.35, gravity: 15 });
  }

  smoke(x, y, z, count = 2, color = '#3a3030') {
    this.burst(x, y, z, { count, color, speed: 1, up: 1, size: 0.5, life: 1.2, gravity: -3, drag: 1.5, grow: 1.2, jitter: 0.6 });
  }

  fire(x, y, z, count = 2) {
    this.burst(x, y, z, { count, color: '#ff8a20', color2: '#ffd040', speed: 1.5, up: 1, size: 0.3, life: 0.5, gravity: -6, drag: 1, grow: -0.3, jitter: 0.4 });
  }

  explosion(x, y, z, radius = 4) {
    this.burst(x, y, z, { count: Math.round(14 + radius * 5), color: '#ff7a10', color2: '#ffd040', speed: radius * 3, up: 0.5, size: 0.4 + radius * 0.06, life: 0.6, gravity: 4, drag: 2.5, grow: 0.8 });
    this.burst(x, y, z, { count: Math.round(6 + radius * 2), color: '#2a2020', color2: '#4a3a30', speed: radius * 1.5, up: 0.8, size: 0.7, life: 1.4, gravity: -2, drag: 2, grow: 1.5 });
    this.flash(x, y, z, radius * 0.8, '#ffb040');
  }

  flash(x, y, z, r, color) {
    const m = new THREE.Mesh(this.flashGeo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, depthWrite: false }));
    m.position.set(x, y, z);
    m.scale.setScalar(r * 0.3);
    this.scene.add(m);
    this.flashes.push({ m, life: 0.25, max: 0.25, r });
  }

  ring(x, y, z, maxR, color = '#ff6020', dur = 0.9) {
    const m = new THREE.Mesh(this.ringGeo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, depthWrite: false }));
    m.position.set(x, y + 0.3, z);
    this.scene.add(m);
    const r = { m, life: dur, max: dur, maxR, x, z };
    this.rings.push(r);
    return r;
  }

  // ------------------------------------------------------------ beams
  beam(a, b, color = '#8ae0ff', jag = 0.6, life = 0.12) {
    const pts = [];
    const segs = jag > 0 ? 6 : 1;
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const p = new THREE.Vector3().lerpVectors(a, b, t);
      if (i > 0 && i < segs) p.add(new THREE.Vector3((Math.random() - 0.5) * jag, (Math.random() - 0.5) * jag, (Math.random() - 0.5) * jag));
      pts.push(p);
    }
    for (let i = 0; i < pts.length - 1; i++) this.beams.push({ a: pts[i], b: pts[i + 1], life, color: new THREE.Color(color) });
    while (this.beams.length > this.B) this.beams.shift();
  }

  // ------------------------------------------------------------ text
  // opts.scale makes it bigger, opts.life keeps it up longer
  text(x, y, z, str, cls = '', opts = {}) {
    if (this.texts.length > 24) { const t = this.texts.shift(); t.el.remove(); }
    const el = document.createElement('div');
    el.className = 'floater ' + cls;
    el.textContent = str;
    this.textRoot.appendChild(el);
    const life = opts.life ?? 1.2;
    const tilt = cls === 'souls' || cls === 'small' || cls === 'scrap' ? 0 : (Math.random() - 0.5) * 16;
    this.texts.push({ el, pos: new THREE.Vector3(x, y, z), life, max: life, tilt, scale: opts.scale ?? 1, drift: (Math.random() - 0.5) * 1.2 });
  }

  // ------------------------------------------------------------ update
  update(dt) {
    const P = this.p;
    for (let i = this.pCount - 1; i >= 0; i--) {
      P.life[i] -= dt;
      if (P.life[i] <= 0) { this._kill(i); continue; }
      const dr = Math.exp(-P.drag[i] * dt);
      P.vx[i] *= dr; P.vz[i] *= dr; P.vy[i] = P.vy[i] * dr - P.grav[i] * dt;
      P.x[i] += P.vx[i] * dt; P.y[i] += P.vy[i] * dt; P.z[i] += P.vz[i] * dt;
    }
    for (let i = 0; i < this.pCount; i++) {
      const t = P.life[i] / P.max[i];
      const s = Math.max(0.01, P.size[i] * (t * 0.7 + 0.3) * (1 + P.grow[i] * (1 - t)));
      P.rot[i] += dt * 4;
      tmpQ.setFromAxisAngle(UP, P.rot[i]);
      tmpM.compose(tmpP.set(P.x[i], P.y[i], P.z[i]), tmpQ, tmpS.set(s, s, s));
      this.pMesh.setMatrixAt(i, tmpM);
    }
    this.pMesh.count = this.pCount;
    this.pMesh.instanceMatrix.needsUpdate = true;
    if (this.pMesh.instanceColor) this.pMesh.instanceColor.needsUpdate = true;

    for (let i = 0; i < this.decals.length; i++) {
      const d = this.decals[i];
      if (!d || d.life <= 0) continue;
      d.life -= dt;
      if (d.life < 5) this._setDecal(i);
    }

    // beams
    let n = 0;
    for (let i = this.beams.length - 1; i >= 0; i--) {
      const b = this.beams[i];
      b.life -= dt;
      if (b.life <= 0) { this.beams.splice(i, 1); continue; }
    }
    for (const b of this.beams) {
      if (n >= this.B) break;
      this.bPos.set([b.a.x, b.a.y, b.a.z, b.b.x, b.b.y, b.b.z], n * 6);
      this.bCol.set([b.color.r, b.color.g, b.color.b, b.color.r, b.color.g, b.color.b], n * 6);
      n++;
    }
    this.bLines.geometry.setDrawRange(0, n * 2);
    this.bLines.geometry.attributes.position.needsUpdate = true;
    this.bLines.geometry.attributes.color.needsUpdate = true;

    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.life -= dt;
      const t = 1 - r.life / r.max;
      r.radius = r.maxR * t;
      r.m.scale.set(r.radius, 1 + t * 2, r.radius);
      r.m.material.opacity = 0.9 * (1 - t);
      if (r.life <= 0) { this.scene.remove(r.m); r.m.material.dispose(); this.rings.splice(i, 1); }
    }
    for (let i = this.flashes.length - 1; i >= 0; i--) {
      const f = this.flashes[i];
      f.life -= dt;
      const t = 1 - f.life / f.max;
      f.m.scale.setScalar(f.r * (0.3 + t));
      f.m.material.opacity = 0.9 * (1 - t);
      if (f.life <= 0) { this.scene.remove(f.m); f.m.material.dispose(); this.flashes.splice(i, 1); }
    }

    // soul orbs
    const tgt = this.orbTarget;
    for (let i = this.orbs.length - 1; i >= 0; i--) {
      const o = this.orbs[i];
      o.t += dt; o.spin += dt * 10;
      if (o.t < o.delay || !tgt) {
        const dr = Math.exp(-3 * dt);
        o.vx *= dr; o.vz *= dr; o.vy = o.vy * dr - 9 * dt;
      } else {
        // home in, accelerating
        const dx = tgt.x - o.x, dy = tgt.y + 0.8 - o.y, dz = tgt.z - o.z;
        const d = Math.hypot(dx, dy, dz);
        if (d < 1.2) { this.orbs.splice(i, 1); if (this.onOrb) this.onOrb(); continue; }
        const pull = 30 + (o.t - o.delay) * 120;
        const k = Math.exp(-6 * dt);
        o.vx = o.vx * k + (dx / d) * pull * (1 - k) * 2;
        o.vy = o.vy * k + (dy / d) * pull * (1 - k) * 2;
        o.vz = o.vz * k + (dz / d) * pull * (1 - k) * 2;
        if (o.t > o.delay + 2.5) { this.orbs.splice(i, 1); continue; }
      }
      o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt;
    }
    for (let i = 0; i < this.orbs.length; i++) {
      const o = this.orbs[i];
      const s = 1 + Math.sin(o.spin * 2) * 0.25;
      tmpQ.setFromAxisAngle(UP, o.spin);
      tmpM.compose(tmpP.set(o.x, o.y, o.z), tmpQ, tmpS.set(s, s, s));
      this.oMesh.setMatrixAt(i, tmpM);
    }
    this.oMesh.count = this.orbs.length;
    this.oMesh.instanceMatrix.needsUpdate = true;

    // floating text
    const w = window.innerWidth, h = window.innerHeight;
    for (let i = this.texts.length - 1; i >= 0; i--) {
      const t = this.texts[i];
      t.life -= dt;
      if (t.life <= 0) { t.el.remove(); this.texts.splice(i, 1); continue; }
      t.pos.y += dt * 1.5;
      t.pos.x += dt * t.drift;
      tmpP.copy(t.pos).project(this.camera);
      if (tmpP.z > 1) { t.el.style.display = 'none'; continue; }
      t.el.style.display = '';
      // pop in with an overshoot, hold, then shrink away
      const age = t.max - t.life;
      const pop = age < 0.18 ? backOut(age / 0.18) : 1;
      const out = t.life < 0.25 ? 0.6 + 0.4 * (t.life / 0.25) : 1;
      const sc = t.scale * pop * out;
      t.el.style.transform = `translate(${((this.mirror ? -tmpP.x : tmpP.x) * 0.5 + 0.5) * w}px, ${(-tmpP.y * 0.5 + 0.5) * h}px) translate(-50%, -50%) rotate(${t.tilt * (1 - age)}deg) scale(${sc.toFixed(3)})`;
      t.el.style.opacity = String(Math.min(1, t.life * 2.5));
    }
  }

  clearText() { for (const t of this.texts) t.el.remove(); this.texts = []; this.orbs.length = 0; this.oMesh.count = 0; }
}

// 0 -> 1 with a springy overshoot past 1
function backOut(x) { const c = 2.2; const t = x - 1; return 1 + (c + 1) * t * t * t + c * t * t; }
