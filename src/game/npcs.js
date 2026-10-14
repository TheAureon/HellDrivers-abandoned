// Shops, quest givers and border guards. They all sit IN THE ROAD, because
// you can never leave your car. You talk to them by honking.
import * as THREE from 'three';
import { buildGeometry, flatMaterial, newFlatMaterial } from '../core/models.js';
import { addStaticBox } from '../core/physics.js';
import { DEMONS } from '../data/demons.js';

export const TALK_RADIUS = 20;

function signTexture(text, bg = '#2a1010', fg = '#ffd040') {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, 512, 128);
  g.strokeStyle = fg; g.lineWidth = 8; g.strokeRect(6, 6, 500, 116);
  g.fillStyle = fg;
  let size = 54;
  g.font = `bold ${size}px Impact, 'Arial Black', sans-serif`;
  while (g.measureText(text).width > 470 && size > 18) { size -= 2; g.font = `bold ${size}px Impact, 'Arial Black', sans-serif`; }
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, 256, 68);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function marker(color) {
  const m = new THREE.Mesh(buildGeometry([['box', 0.35, 1.2, 0.35, 0, 0.9, 0, color], ['box', 0.35, 0.35, 0.35, 0, 0, 0, color]]), new THREE.MeshBasicMaterial({ vertexColors: true }));
  return m;
}

export class NPCs {
  constructor(scene, physicsWorld, layout, terrain, walls) {
    this.scene = scene;
    this.list = [];
    for (const r of layout.regions) {
      for (const s of r.shops) this._shop(s, terrain, physicsWorld);
      for (const q of r.questSpots) this._questGiver(q, terrain, physicsWorld);
    }
    for (const b of walls.barriers) this._guard(b, terrain);
  }

  _place(group, x, z, dx, dz, terrain, yOff = 0) {
    group.position.set(x, terrain.heightAt(x, z) + yOff, z);
    group.rotation.y = Math.atan2(-dx, -dz); // face oncoming traffic
    this.scene.add(group);
  }

  _shop(s, terrain, physicsWorld) {
    const g = new THREE.Group();
    const k = s.keeper.color;
    const stall = buildGeometry([
      ['box', 7, 1.3, 1.4, 0, 0.65, 0, '#5a3a24'], ['box', 7.2, 0.15, 1.6, 0, 1.35, 0, '#8a6a4a'],
      ['box', 0.3, 4, 0.3, -3.4, 2, -1.6, '#3a2a1a'], ['box', 0.3, 4, 0.3, 3.4, 2, -1.6, '#3a2a1a'],
      ['box', 0.3, 3.4, 0.3, -3.4, 1.7, 0.6, '#3a2a1a'], ['box', 0.3, 3.4, 0.3, 3.4, 1.7, 0.6, '#3a2a1a'],
      ['box', 7.6, 0.2, 3.4, 0, 3.9, -0.5, '#c02020', 12, 0, 0], ['box', 1.5, 0.22, 3.42, -2.5, 3.91, -0.5, '#f0e0c0', 12, 0, 0],
      ['box', 1.5, 0.22, 3.42, 0.5, 3.91, -0.5, '#f0e0c0', 12, 0, 0], ['box', 1.5, 0.22, 3.42, 3.3, 3.91, -0.5, '#f0e0c0', 12, 0, 0],
      ['box', 0.8, 2.2, 0.8, 5, 1.1, 0.5, '#c02020'], ['box', 0.6, 0.6, 0.1, 5, 1.6, 0.92, '#e0e0e0'], ['cyl', 0.06, 1.2, 0.06, 5.5, 1.3, 0.5, '#202020', 0, 0, 30],
      ['box', 1.2, 0.5, 0.8, -2, 1.6, 0.1, '#7a7a80'], ['cyl', 0.25, 0.6, 0.25, 2, 1.7, 0.1, '#5a5a5a'],
    ]);
    g.add(new THREE.Mesh(stall, flatMaterial()));
    const keeperModel = DEMONS.imp.model.map((p) => (p[7] === '#c8382a' || p[7] === '#d8483a' ? [...p.slice(0, 7), k, ...p.slice(8)] : p));
    const keeper = new THREE.Mesh(buildGeometry(keeperModel, null, 1.5), newFlatMaterial());
    keeper.position.set(0, 0.2, -0.9);
    g.add(keeper);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(6, 1.5), new THREE.MeshBasicMaterial({ map: signTexture(s.name), side: THREE.DoubleSide }));
    sign.position.set(0, 4.9, 0.4);
    g.add(sign);
    const mk = marker('#40ff60');
    mk.position.set(0, 6.4, 0);
    g.add(mk);
    for (const m of g.children) m.castShadow = true;
    this._place(g, s.x, s.z, s.dx, s.dz, terrain);
    addStaticBox(physicsWorld, s.x, terrain.heightAt(s.x, s.z) + 1, s.z, 3.6, 1.5, 1.0, g.rotation.y);
    this.list.push({ kind: 'shop', id: s.id, name: s.name, keeper: s.keeper, lines: s.lines, data: s, x: s.x, z: s.z, group: g, keeperMesh: keeper, marker: mk, region: s.region });
  }

  _questGiver(q, terrain, physicsWorld) {
    const g = new THREE.Group();
    const c = q.quest.giver.color;
    const geo = buildGeometry([
      ['box', 1.2, 0.15, 1.2, 0, 0.9, 0, '#6a4a2a'], ['box', 0.1, 0.9, 0.1, -0.5, 0.45, -0.5, '#4a3a1a'], ['box', 0.1, 0.9, 0.1, 0.5, 0.45, -0.5, '#4a3a1a'],
      ['box', 0.1, 0.9, 0.1, -0.5, 0.45, 0.5, '#4a3a1a'], ['box', 0.1, 0.9, 0.1, 0.5, 0.45, 0.5, '#4a3a1a'], ['box', 1.2, 1.2, 0.12, 0, 1.6, -0.55, '#6a4a2a'],
      ['box', 0.8, 1.0, 0.5, 0, 1.5, -0.1, c], ['ico', 0.32, 0, 0, 0, 2.3, -0.1, c], ['box', 0.08, 0.06, 0.04, -0.1, 2.35, 0.2, '#101010'], ['box', 0.08, 0.06, 0.04, 0.1, 2.35, 0.2, '#101010'],
      ['box', 0.25, 0.8, 0.25, -0.2, 0.9, 0.35, c, 80, 0, 0], ['box', 0.25, 0.8, 0.25, 0.2, 0.9, 0.35, c, 80, 0, 0],
      ['box', 0.06, 1.6, 0.06, 0.6, 1.8, 0.3, '#5a3a1a'], ['box', 1.2, 0.8, 0.05, 0.6, 2.6, 0.32, '#d8c090'],
    ]);
    g.add(new THREE.Mesh(geo, flatMaterial()));
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.7), new THREE.MeshBasicMaterial({ map: signTexture('WILL TALK', '#d8c090', '#2a1a10') }));
    sign.position.set(0.6, 2.6, 0.36);
    g.add(sign);
    const mk = marker('#ffd040');
    mk.position.set(0, 3.6, 0);
    g.add(mk);
    this._place(g, q.x, q.z, q.dx, q.dz, terrain);
    addStaticBox(physicsWorld, q.x, terrain.heightAt(q.x, q.z) + 1, q.z, 0.8, 1.2, 0.8);
    this.list.push({ kind: 'quest', id: q.quest.id, name: q.quest.giver.name, quest: q.quest, x: q.x, z: q.z, group: g, marker: mk, region: q.region });
  }

  _guard(b, terrain) {
    const g = new THREE.Group();
    const p = b.passage;
    // stand on the near side of the gate (inside the earlier region), off to one side
    const side = p.axis === 'x' ? { x: -p.nx * 6, z: 12 } : { x: 12, z: -p.nz * 6 };
    const x = b.x + side.x, z = b.z + side.z;
    const guard = new THREE.Mesh(buildGeometry(DEMONS.imp.model.map((q) => (q[7] === '#c8382a' ? [...q.slice(0, 7), '#3a3a6a', ...q.slice(8)] : q)), null, 1.6), flatMaterial());
    g.add(guard);
    g.add(new THREE.Mesh(buildGeometry([['box', 1.8, 2.4, 1.8, 0, 1.2, -1.3, '#4a4a5a'], ['box', 2, 0.2, 2, 0, 2.5, -1.3, '#2a2a3a'], ['box', 0.1, 3, 0.1, 1.1, 1.5, 0.5, '#202020'], ['box', 2.4, 0.15, 0.15, 2.2, 2.6, 0.5, '#e02020']]), flatMaterial()));
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(4, 1), new THREE.MeshBasicMaterial({ map: signTexture('BORDER CONTROL', '#2a2a40', '#ff4040'), side: THREE.DoubleSide }));
    sign.position.set(0, 3.6, -1.3);
    g.add(sign);
    g.position.set(x, terrain.heightAt(x, z), z);
    g.rotation.y = Math.atan2(-(p.nx || 0), -(p.nz || 0)) + Math.PI;
    this.scene.add(g);
    this.list.push({ kind: 'guard', barrier: b, name: 'Border Demon', x, z, group: g, region: p.from });
  }

  nearest(x, z) {
    let best = null, bd = TALK_RADIUS;
    for (const n of this.list) {
      if (n.kind === 'guard' && n.barrier.open) continue;
      const d = Math.hypot(n.x - x, n.z - z);
      if (d < bd) { bd = d; best = n; }
    }
    return best;
  }

  update(dt, time, questStateFn) {
    for (const n of this.list) {
      if (n.marker) {
        n.marker.rotation.y += dt * 2;
        n.marker.position.y = (n.kind === 'shop' ? 6.4 : 3.6) + Math.sin(time * 3) * 0.2;
        if (n.kind === 'quest') {
          const st = questStateFn(n.quest.id);
          n.marker.visible = st !== 'claimed';
          n.marker.material.color.set(st === 'complete' ? '#40ff60' : st === 'active' ? '#808080' : '#ffffff');
        }
      }
      if (n.keeperMesh) n.keeperMesh.position.y = 0.2 + Math.abs(Math.sin(time * 2 + n.x)) * 0.1;
    }
  }

  // little hop when honked at
  react(n) { n.group.position.y += 0.6; setTimeout(() => { n.group.position.y -= 0.6; }, 150); }
}
