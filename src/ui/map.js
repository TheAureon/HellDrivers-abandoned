// The world map (M key) and the picture used by the minimap.
import { LIQUIDS } from '../settings/vehicle.js';
import { formatNumber } from '../core/util.js';
import { IS_TOUCH } from '../core/device.js';

// Paint a top-down picture of the world, one pixel per terrain sample.
export function renderWorldImage(world) {
  const T = world.terrain, L = world.layout;
  const c = document.createElement('canvas');
  c.width = T.nx; c.height = T.nz;
  const g = c.getContext('2d');
  const img = g.createImageData(T.nx, T.nz);
  const hex = (s) => [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16)];
  const cache = new Map();
  const col = (s) => { if (!cache.has(s)) cache.set(s, hex(s)); return cache.get(s); };
  for (let iz = 0; iz < T.nz; iz++) {
    for (let ix = 0; ix < T.nx; ix++) {
      const i = iz * T.nx + ix;
      const x = ix * T.sp, z = iz * T.sp;
      const r = L.regionAt(x, z);
      const pal = r.def.palette;
      const h = T.heights[i];
      let c0 = col(pal.ground);
      const lq = r.def.terrain.liquid;
      if (lq && h < lq.level) c0 = col(LIQUIDS[lq.type].color);
      else if (T.road[i] > 128) c0 = col(pal.road);
      const hl = ix > 0 ? T.heights[i - 1] : h;
      const shade = Math.max(0.55, Math.min(1.35, 1 + (h - hl) * 0.12));
      img.data[i * 4] = Math.min(255, c0[0] * shade);
      img.data[i * 4 + 1] = Math.min(255, c0[1] * shade);
      img.data[i * 4 + 2] = Math.min(255, c0[2] * shade);
      img.data[i * 4 + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  // walls
  g.fillStyle = '#000';
  for (let c2 = 0; c2 <= L.cols; c2++) g.fillRect((c2 * L.C) / T.sp - 1, 0, 2, T.nz);
  for (let r2 = 0; r2 <= L.rows; r2++) g.fillRect(0, (r2 * L.C) / T.sp - 1, T.nx, 2);
  for (const p of L.passages) {
    const w = 44 / T.sp;
    g.fillStyle = p.from.def.palette.road;
    if (p.axis === 'x') g.fillRect(p.x / T.sp - 2, p.z / T.sp - w / 2, 4, w);
    else g.fillRect(p.x / T.sp - w / 2, p.z / T.sp - 2, w, 4);
  }
  return c;
}

export class MapView {
  constructor(root, game) {
    this.game = game;
    this.el = document.createElement('div');
    this.el.className = 'screen dim hidden';
    root.appendChild(this.el);
    this.open = false;
  }

  show() {
    const g = this.game;
    this.open = true;
    const regions = g.world.regions;
    const stats = g.vehicle.stats;
    const info = regions.map((r) => {
      const unlocked = g.progress.isUnlocked(r);
      const beaten = g.state.bossesBeaten.includes(r.id);
      const total = g.nests.totalIn(r.id), alive = g.nests.aliveIn(r.id);
      const needs = (r.def.gate.needs || []).map((n) => {
        const ok = (stats[n.stat] || 0) >= n.min;
        return `<span class="need ${ok ? 'ok' : 'no'}">${ok ? '✔' : '✘'} ${n.label}</span>`;
      }).join(' &nbsp; ');
      return `<div class="map-region ${unlocked ? '' : 'locked'}">
        <div class="rn">${r.def.order}. ${r.def.name} ${beaten ? '👑' : ''} ${unlocked ? '' : '🔒'}</div>
        <div>Nests: ${total - alive}/${total} destroyed ${alive === 0 ? '<b style="color:var(--good)">CLEARED</b>' : ''} · Boss: ${beaten ? 'beaten' : 'alive'}</div>
        ${needs ? `<div>${needs}</div>` : ''}
        <div style="opacity:.75;font-style:italic">${r.def.gate.hint}</div></div>`;
    }).join('');
    this.el.innerHTML = `<div class="map-wrap"><canvas class="map-canvas interactive"></canvas>
      <div class="panel map-info"><h2 style="font-size:24px">Map of Hell</h2>
      <div style="font-size:12px;margin-bottom:6px">🟩 shop &nbsp; 🟨 quest &nbsp; 🟪 nest &nbsp; 🟥 boss &nbsp; ⬜ you</div>
      <div>Souls: <b>${formatNumber(g.state.souls)}</b> · Scrap: <b>${formatNumber(g.state.scrap)}</b></div>${info}
      <div class="map-close"><button data-a="close">Close${IS_TOUCH ? '' : ' (M)'}</button></div></div></div>`;
    this.el.querySelector('[data-a=close]').onclick = () => g.closeMap();
    if (IS_TOUCH) this.el.querySelector('canvas').addEventListener('click', () => g.closeMap());
    this.el.classList.remove('hidden');
    this._draw();
  }

  _draw() {
    const g = this.game, T = g.world.terrain, L = g.world.layout;
    const cv = this.el.querySelector('canvas');
    const scale = Math.min((window.innerWidth * 0.68) / T.nx, (window.innerHeight * 0.8) / T.nz);
    cv.width = Math.floor(T.nx * scale);
    cv.height = Math.floor(T.nz * scale);
    const ctx = cv.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(g.mapImage, 0, 0, cv.width, cv.height);
    const k = scale / T.sp;
    // locked regions
    for (const r of L.regions) {
      if (!g.progress.isUnlocked(r)) { ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(r.x0 * k, r.z0 * k, L.C * k, L.C * k); }
      ctx.fillStyle = '#fff';
      ctx.strokeStyle = '#000';
      ctx.lineWidth = 4;
      ctx.font = `bold ${Math.max(11, 15 * scale / 2)}px Impact, sans-serif`;
      ctx.textAlign = 'center';
      const label = `${r.def.order}. ${r.def.name}${g.progress.isUnlocked(r) ? '' : ' 🔒'}`;
      ctx.strokeText(label, r.cx * k, r.z0 * k + 22);
      ctx.fillText(label, r.cx * k, r.z0 * k + 22);
    }
    const dot = (x, z, color, rad) => { ctx.fillStyle = color; ctx.strokeStyle = '#000'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x * k, z * k, rad, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); };
    for (const n of g.nests.list) if (n.alive) dot(n.x, n.z, '#ff2a90', 4);
    for (const n of g.npcs.list) {
      if (n.kind === 'shop') dot(n.x, n.z, '#40ff60', 5);
      if (n.kind === 'quest' && g.progress.questStatus(n.id) !== 'claimed') dot(n.x, n.z, '#ffd040', 4.5);
    }
    for (const r of L.regions) if (!g.state.bossesBeaten.includes(r.id)) dot(r.arena.x, r.arena.z, '#ff0000', 7);
    // player arrow
    const v = g.vehicle;
    ctx.save();
    ctx.translate(v.pos.x * k, v.pos.z * k);
    ctx.rotate(-v.yaw + Math.PI);
    ctx.fillStyle = '#fff'; ctx.strokeStyle = '#000'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, -10); ctx.lineTo(7, 8); ctx.lineTo(0, 4); ctx.lineTo(-7, 8); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
  }

  hide() { this.open = false; this.el.classList.add('hidden'); }
}
