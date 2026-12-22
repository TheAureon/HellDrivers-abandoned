// The Garage: freeform grid building. Parts snap to a grid and attach to any
// face of the chassis or of other parts. Done entirely from the driver's seat.
import * as THREE from 'three';
import { PARTS, PART_MODELS, CHASSIS, PART_CATEGORIES } from '../data/parts.js';
import { GRID } from '../settings/vehicle.js';
import { Blueprint, chassisCells, key } from '../game/blueprint.js';
import { cellToLocal, CELL_BASE_Y } from '../game/vehicle.js';
import { cachedGeometry } from '../core/models.js';
import { play } from '../core/audio.js';
import { partStatLine } from './shop.js';
import { IS_TOUCH } from '../core/device.js';

const C = GRID.cellSize;
const ZAXIS = new THREE.Vector3(0, 0, 1);

export class Builder {
  constructor(root, game) {
    this.game = game;
    this.el = document.createElement('div');
    this.el.className = 'hidden';
    root.appendChild(this.el);
    this.active = false;
    this.selected = null;
    this.raycaster = new THREE.Raycaster();
    this.ghostMatOk = new THREE.MeshBasicMaterial({ color: '#60ff60', transparent: true, opacity: 0.55, depthWrite: false });
    this.ghostMatBad = new THREE.MeshBasicMaterial({ color: '#ff4040', transparent: true, opacity: 0.45, depthWrite: false });
    this.missingMat = new THREE.MeshBasicMaterial({ color: '#ff2020', transparent: true, opacity: 0.25, depthWrite: false, wireframe: true });
    this.ghost = null;
    this.ghostId = null;
    this.extras = [];
  }

  enter() {
    const g = this.game;
    this.active = true;
    g.cam.mode = 'orbit';
    g.cam.orbit = { yaw: 2.4, pitch: 0.5, dist: 7 };
    this.el.classList.remove('hidden');
    const inv = g.state.inventory;
    if (!this.selected || !(inv[this.selected] > 0)) this.selected = Object.keys(inv).find((k) => PARTS[k] && inv[k] > 0) || null;
    this._decorate();
    this.renderPanels();
    this.msg(IS_TOUCH ? 'Tap a part on the left, then tap your vehicle to bolt it on.' : 'Click a part on the left, then click on your vehicle to bolt it on.');
  }

  exit() {
    this.active = false;
    this.el.classList.add('hidden');
    this._clearGhost();
    this._clearExtras();
    this.game.cam.mode = 'chase';
    this.game.cam.snap = true;
  }

  _clearExtras() {
    for (const e of this.extras) e.parent && e.parent.remove(e);
    this.extras = [];
  }

  // grid floor + red wireframes for missing (destroyed) parts
  _decorate() {
    this._clearExtras();
    const v = this.game.vehicle;
    const { hw, hl } = chassisCells(v.bp.chassis);
    const size = Math.max(hw, hl) * 2 + GRID.sideReach * 2 + 1;
    const grid = new THREE.GridHelper(size * C, size, '#ff8a3a', '#6a2a1a');
    grid.position.y = CELL_BASE_Y - C / 2 - 0.02;
    grid.material.transparent = true;
    grid.material.opacity = 0.5;
    v.root.add(grid);
    this.extras.push(grid);
    v.bp.parts.forEach((p, i) => {
      if (!p.missing) return;
      const m = new THREE.Mesh(new THREE.BoxGeometry(C * 0.9, C * 0.9, C * 0.9), this.missingMat);
      cellToLocal(p.cell, m.position);
      m.userData = { kind: 'part', index: i, missing: true };
      v.root.add(m);
      this.extras.push(m);
    });
  }

  msg(t) { const e = this.el.querySelector('.builder-msg'); if (e) e.textContent = t; }

  renderPanels() {
    const g = this.game, s = g.state, v = g.vehicle, bp = v.bp;
    const st = v.stats;
    const owned = Object.values(CHASSIS).filter((c) => c.id === 'rustbucket' || (s.inventory['chassis:' + c.id] || 0) > 0);
    const invHtml = PART_CATEGORIES.map((cat) => {
      const items = Object.values(PARTS).filter((p) => p.category === cat.id && (s.inventory[p.id] || 0) > 0);
      if (!items.length) return '';
      return `<div class="inv-cat">${cat.name}</div>` + items.map((p) => `<div class="inv-item ${this.selected === p.id ? 'sel' : ''}" data-part="${p.id}" title="${p.desc}">
        <span>${p.name}</span><span class="n">×${s.inventory[p.id]}</span></div>`).join('');
    }).join('') || '<p style="font-size:13px;opacity:.8">Your trunk is empty! Buy parts in the shop first.</p>';
    const sel = this.selected && PARTS[this.selected];
    const bar = (val, max) => `<div class="statbar"><div style="width:${Math.max(2, Math.min(100, (val / max) * 100))}%"></div></div>`;
    const next = g.nextGateRegion();
    const needs = next ? (next.def.gate.needs || []).map((n) => {
      const ok = (st[n.stat] || 0) >= n.min;
      return `<div class="need ${ok ? 'ok' : 'no'}">${ok ? '✔' : '✘'} ${n.label}</div>`;
    }).join('') : '';
    this.el.innerHTML = `
      <div class="panel builder-left">
        <h2 style="font-size:24px;margin-bottom:6px">🔧 GARAGE</h2>
        <label style="font-size:12px;opacity:.8">CHASSIS</label>
        <select data-a="chassis">${owned.map((c) => `<option value="${c.id}" ${c.id === bp.chassisId ? 'selected' : ''}>${c.name} (${c.kind})</option>`).join('')}</select>
        <div style="font-size:12px;opacity:.75;margin-top:4px">${bp.chassis.desc}</div>
        <div class="inv">${invHtml}</div>
        ${sel ? `<div style="font-size:12px;border-top:1px solid #4a1a10;padding-top:6px"><b>${sel.name}</b><br>${sel.desc}<br><span style="opacity:.75">${partStatLine(sel)}</span></div>` : ''}
        <button class="primary" data-a="done" style="margin-top:10px">Done (Esc)</button>
      </div>
      <div class="panel builder-right">
        <h3 style="margin-top:0">${bp.chassis.name}</h3>
        <div class="stat-row"><span>Parts</span><b>${st.parts} / ${st.maxParts}</b></div>${bar(st.parts, st.maxParts)}
        <div class="stat-row"><span>Weight</span><b>${Math.round(st.mass)} kg</b></div>${bar(st.mass, 9000)}
        <div class="stat-row"><span>Engine</span><b>${Math.round(st.power)} hp</b></div>${bar(st.power, 2500)}
        <div class="stat-row"><span>Power / weight</span><b>${st.powerToWeight.toFixed(2)}</b></div>${bar(st.powerToWeight, 0.35)}
        <div class="stat-row"><span>Top speed</span><b>${Math.round(st.topSpeed * 3.6)} km/h</b></div>${bar(st.topSpeed, 50)}
        <div class="stat-row"><span>Acceleration</span><b>${st.accel.toFixed(1)}</b></div>${bar(st.accel, 30)}
        <div class="stat-row"><span>Turning</span><b>${st.turn.toFixed(2)}</b></div>${bar(st.turn, 3)}
        <div class="stat-row"><span>Firepower</span><b>${Math.round(st.firepower)} dps</b></div>${bar(st.firepower, 600)}
        <div class="stat-row"><span>Armor (part HP)</span><b>${Math.round(st.armorHp)}</b></div>${bar(st.armorHp, 5000)}
        <div class="stat-row"><span>Ram bonus</span><b>×${st.melee.toFixed(1)}</b></div>
        <div class="stat-row"><span>Heat shields</span><b>${st.heatResist}</b></div>
        <div class="stat-row"><span>Floats on water</span><b>${st.floats ? 'YES' : `no (${st.buoyancy}/${Math.round(st.mass)} kg)`}</b></div>
        <div class="stat-row"><span>Hovers</span><b>${st.hovering ? 'YES' : st.hover ? `no (${st.hover}/${Math.round(st.mass)} kg)` : 'no'}</b></div>
        <div class="stat-row"><span>Ice grip</span><b>${Math.round(st.iceGripFactor * 100)}%</b></div>
        ${next ? `<h3>Needed for ${next.def.name}</h3>${needs || '<div>Nothing special!</div>'}<div style="opacity:.75;font-size:12px;margin-top:4px">${next.def.gate.hint}</div>` : ''}
      </div>
      <div class="builder-msg"></div>
      <div class="panel builder-help">${IS_TOUCH
        ? '<b>Tap</b> bolt on part · <b>Long-press</b> remove part · <b>Drag</b> spin camera · <b>Pinch</b> zoom'
        : '<b>Left-click</b> bolt on part · <b>Right-click</b> remove part · <b>Right-drag</b> spin camera · <b>Wheel</b> zoom'}</div>`;
    this.el.querySelectorAll('[data-part]').forEach((e) => e.addEventListener('click', () => { this.selected = e.dataset.part; play('click'); this._clearGhost(); this.renderPanels(); }));
    this.el.querySelector('[data-a=done]').onclick = () => g.closeBuilder();
    this.el.querySelector('[data-a=chassis]').onchange = (e) => this.switchChassis(e.target.value);
    this.el.querySelectorAll('.panel').forEach((p) => p.classList.add('interactive'));
  }

  switchChassis(id) {
    const g = this.game, s = g.state, v = g.vehicle;
    const old = v.bp;
    const bp = new Blueprint({ chassis: id, parts: [] });
    const occ = bp.occupancy();
    for (const p of old.parts) {
      if (occ.has(key(p.cell)) || !bp.inBounds(p.cell)) { if (!p.missing) s.inventory[p.id] = (s.inventory[p.id] || 0) + 1; continue; }
      bp.parts.push({ ...p, cell: [...p.cell], face: [...p.face] });
      bp.invalidate();
    }
    for (const r of bp.pruneDisconnected()) s.inventory[r] = (s.inventory[r] || 0) + 1;
    bp.parts = bp.parts.filter((p) => !p.missing);
    bp.invalidate();
    bp.chassisHp = bp.chassis.hp;
    v.setBlueprint(bp);
    const p = v.pos;
    v.spawnAt(p.x, g.world.heightAt(p.x, p.z) + 2, p.z, v.yaw);
    v.invuln = 0;
    play('place');
    this._decorate();
    this.renderPanels();
    this.msg(`Switched to the ${bp.chassis.name}. Parts that didn't fit went back in your trunk.`);
  }

  _clearGhost() {
    if (this.ghost) { this.ghost.parent && this.ghost.parent.remove(this.ghost); this.ghost = null; this.ghostId = null; }
  }

  _makeGhost(id) {
    const def = PARTS[id], M = PART_MODELS[def.model];
    const g = new THREE.Group();
    for (const k of ['base', 'turret', 'barrel', 'spin']) {
      if (!M[k] || !M[k].length) continue;
      const geo = cachedGeometry(def.model + ':' + k, M[k]);
      const m = new THREE.Mesh(geo, this.ghostMatOk);
      if (k === 'turret') m.position.y = M.turretY || 0;
      if (k === 'barrel') m.position.y = (M.turretY || 0) + (M.barrelY || 0);
      if (k === 'spin' && M.spinOffset) m.position.set(...M.spinOffset);
      g.add(m);
    }
    return g;
  }

  // Figure out which grid cell the mouse is pointing at
  _pick() {
    const g = this.game, v = g.vehicle, I = g.input;
    this.raycaster.setFromCamera({ x: I.mouse.nx, y: I.mouse.ny }, g.camera);
    const targets = [];
    v.root.traverse((o) => { if (o.isMesh && o.userData.kind && o !== this.ghost) targets.push(o); });
    const hits = this.raycaster.intersectObjects(targets, false).filter((h) => !this.ghost || !isChildOf(h.object, this.ghost));
    if (!hits.length) return null;
    const hit = hits[0];
    const ud = hit.object.userData;
    const rootQInv = v.root.quaternion.clone().invert();
    const n = hit.face.normal.clone().applyMatrix3(new THREE.Matrix3().getNormalMatrix(hit.object.matrixWorld)).applyQuaternion(rootQInv);
    const ax = Math.abs(n.x), ay = Math.abs(n.y), az = Math.abs(n.z);
    const face = ax > ay && ax > az ? [Math.sign(n.x), 0, 0] : ay > az ? [0, Math.sign(n.y), 0] : [0, 0, Math.sign(n.z)];
    let src;
    if (ud.kind === 'part') src = v.bp.parts[ud.index].cell;
    else {
      const lp = v.root.worldToLocal(hit.point.clone()).addScaledVector(new THREE.Vector3(...face), -0.05);
      src = [Math.round(lp.x / C), Math.round((lp.y - CELL_BASE_Y) / C), Math.round(lp.z / C)];
      const occ = v.bp.occupancy();
      if (!occ.has(key(src)) || occ.get(key(src)).type === 'part') {
        // snap to the closest chassis cell
        const { body, cabin } = chassisCells(v.bp.chassis);
        let best = null, bd = Infinity;
        for (const c of [...body, ...cabin]) {
          const d = (c[0] - lp.x / C) ** 2 + (c[1] - (lp.y - CELL_BASE_Y) / C) ** 2 + (c[2] - lp.z / C) ** 2;
          if (d < bd) { bd = d; best = c; }
        }
        src = best;
      }
    }
    return { hit, ud, face, src, target: [src[0] + face[0], src[1] + face[1], src[2] + face[2]] };
  }

  update() {
    const g = this.game, I = g.input, v = g.vehicle, s = g.state;
    if (!this.active) return;
    // camera
    const o = g.cam.orbit;
    o.yaw -= I.mouse.dragX * 0.008;
    o.pitch = Math.max(-0.2, Math.min(1.4, o.pitch + I.mouse.dragY * 0.006));
    o.dist = Math.max(2.5, Math.min(22, o.dist + I.mouse.wheel * 0.8));
    if (I.hit('Escape')) { g.closeBuilder(); return; }

    const pick = this._pick();
    // ghost preview
    if (pick && this.selected && (s.inventory[this.selected] || 0) > 0 && (!pick.ud.missing)) {
      if (this.ghostId !== this.selected) { this._clearGhost(); this.ghost = this._makeGhost(this.selected); this.ghostId = this.selected; v.root.add(this.ghost); }
      cellToLocal(pick.target, this.ghost.position);
      const def = PARTS[this.selected];
      if (def.directional) this.ghost.quaternion.setFromUnitVectors(ZAXIS, new THREE.Vector3(...pick.face));
      else this.ghost.quaternion.identity();
      const err = v.bp.canPlace(pick.target);
      const mat = err ? this.ghostMatBad : this.ghostMatOk;
      this.ghost.traverse((m) => { if (m.isMesh) m.material = mat; });
      this.ghost.visible = true;
      this.pendingErr = err;
    } else if (this.ghost) this.ghost.visible = false;

    if (I.mouse.clicked && pick) {
      if (!this.selected || !(s.inventory[this.selected] > 0)) { this.msg('Select a part from your trunk on the left first.'); play('error'); }
      else {
        const err = v.bp.canPlace(pick.target);
        if (err) { this.msg(err); play('error'); }
        else {
          v.bp.place(this.selected, pick.target, pick.face);
          s.inventory[this.selected]--;
          v.rebuild();
          play('place');
          this.msg(`Bolted on: ${PARTS[this.selected].name}`);
          if (!(s.inventory[this.selected] > 0)) this._clearGhost();
          this._decorate();
          this.renderPanels();
        }
      }
    }
    if (I.mouse.rightClicked && pick && pick.ud.kind === 'part') {
      const i = pick.ud.index;
      const p = v.bp.parts[i];
      if (!p.missing) s.inventory[p.id] = (s.inventory[p.id] || 0) + 1;
      v.bp.remove(i);
      const fell = v.bp.pruneDisconnected();
      for (const id of fell) s.inventory[id] = (s.inventory[id] || 0) + 1;
      v.rebuild();
      play('remove');
      this.msg(p.missing ? 'Cleared away the wreckage.' : `Removed ${PARTS[p.id].name}${fell.length ? ` (and ${fell.length} part${fell.length > 1 ? 's' : ''} attached to it)` : ''}. Back in the trunk.`);
      this._clearGhost();
      this._decorate();
      this.renderPanels();
    }
  }
}

function isChildOf(o, parent) {
  while (o) { if (o === parent) return true; o = o.parent; }
  return false;
}
