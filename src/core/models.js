// Turns the "list of shapes" model format from the data files into 3D geometry.
// Every model becomes ONE merged mesh with per-vertex colors (cheap to draw).
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const DEG = Math.PI / 180;
const cache = new Map();
const tmpColor = new THREE.Color();

function shapeGeometry(shape, sx, sy, sz) {
  switch (shape) {
    case 'box': return new THREE.BoxGeometry(sx, sy, sz);
    case 'cyl': return new THREE.CylinderGeometry(sx, sz, sy, 8);
    case 'cone': return new THREE.ConeGeometry(sx, sy, 6);
    case 'ico': return new THREE.IcosahedronGeometry(sx, 0);
    case 'wedge': {
      const g = new THREE.BoxGeometry(sx, sy, sz);
      const pos = g.attributes.position;
      for (let i = 0; i < pos.count; i++) if (pos.getY(i) > 0 && pos.getZ(i) > 0) pos.setY(i, -sy / 2);
      return g;
    }
    default: return new THREE.BoxGeometry(sx, sy, sz);
  }
}

// prims: [[shape, sx, sy, sz, px, py, pz, color, rx, ry, rz], ...]
// colorMap: optional function to remap colors (e.g. palette tokens like '@rock')
export function buildGeometry(prims, colorMap = null, scale = 1) {
  if (!prims || prims.length === 0) return null;
  const parts = [];
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  for (const p of prims) {
    const [shape, sx, sy, sz, px, py, pz, color, rx = 0, ry = 0, rz = 0] = p;
    let g = shapeGeometry(shape, sx, sy, sz);
    if (g.index) g = g.toNonIndexed();
    e.set(rx * DEG, ry * DEG, rz * DEG);
    q.setFromEuler(e);
    m.compose(new THREE.Vector3(px * scale, py * scale, pz * scale), q, new THREE.Vector3(scale, scale, scale));
    g.applyMatrix4(m);
    const c = colorMap ? colorMap(color) : color;
    tmpColor.set(c);
    const n = g.attributes.position.count;
    const cols = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      cols[i * 3] = tmpColor.r; cols[i * 3 + 1] = tmpColor.g; cols[i * 3 + 2] = tmpColor.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    if (g.attributes.uv) g.deleteAttribute('uv');
    parts.push(g);
  }
  const merged = mergeGeometries(parts, false);
  merged.computeVertexNormals();
  merged.computeBoundingSphere();
  merged.computeBoundingBox();
  return merged;
}

export function cachedGeometry(key, prims, colorMap, scale) {
  if (!cache.has(key)) cache.set(key, buildGeometry(prims, colorMap, scale));
  return cache.get(key);
}

// One shared flat-shaded material for everything with vertex colors.
let sharedMat = null;
export function flatMaterial() {
  if (!sharedMat) sharedMat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  return sharedMat;
}
export function newFlatMaterial(opts = {}) {
  return new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, ...opts });
}

// Main color of a model (first shape) - used for gore particles.
export function mainColor(prims) {
  return prims && prims.length ? prims[0][7] : '#ff0000';
}
