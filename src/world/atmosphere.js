// Lights, fog, sky color and floating weather particles. Smoothly changes
// to match whichever region you're in.
import * as THREE from 'three';
import { PERFORMANCE } from '../settings/world.js';

const WEATHER = {
  ash: { color: '#b0a8a0', fall: 1.2, drift: 0.6, size: 0.12 },
  embers: { color: '#ff8a30', fall: -1.5, drift: 1.0, size: 0.12 },
  snow: { color: '#ffffff', fall: 2.5, drift: 1.2, size: 0.14 },
  rain: { color: '#a0c0d0', fall: 18, drift: 0.2, size: 0.12 },
  spores: { color: '#ff6080', fall: -0.4, drift: 1.4, size: 0.14 },
  dust: { color: '#c08a6a', fall: 0.4, drift: 3.0, size: 0.14 },
  sparkle: { color: '#e0c0ff', fall: -0.3, drift: 0.8, size: 0.12 },
};
const DEFAULT_WEATHER = { ash: 'ash', lava: 'embers', bone: 'ash', flood: 'rain', swamp: 'spores', ice: 'snow', foundry: 'embers', canyon: 'dust', mirror: 'sparkle', throne: 'embers' };

export class Atmosphere {
  constructor(scene) {
    this.scene = scene;
    this.fogColor = new THREE.Color('#5a2a1a');
    this.skyColor = new THREE.Color('#5a2a1a');
    scene.fog = new THREE.Fog(this.fogColor, 50, PERFORMANCE.viewDistance);
    scene.background = this.skyColor;

    this.hemi = new THREE.HemisphereLight('#ffd0b0', '#402018', 1.6);
    scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight('#ffd8b0', 2.2);
    this.sun.position.set(40, 80, 30);
    if (PERFORMANCE.shadows) {
      this.sun.castShadow = true;
      this.sun.shadow.mapSize.set(1024, 1024);
      const c = this.sun.shadow.camera;
      c.left = -40; c.right = 40; c.top = 40; c.bottom = -40; c.near = 1; c.far = 200;
      this.sun.shadow.bias = -0.0015;
    }
    scene.add(this.sun);
    scene.add(this.sun.target);

    // weather particles
    const N = 700;
    this.wN = N;
    const pos = new Float32Array(N * 3);
    for (let i = 0; i < N * 3; i++) pos[i] = (Math.random() - 0.5) * 60;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.wMat = new THREE.PointsMaterial({ color: '#ffffff', size: 0.18, transparent: true, opacity: 0.8, depthWrite: false });
    this.points = new THREE.Points(g, this.wMat);
    this.points.frustumCulled = false;
    scene.add(this.points);
    this.weather = WEATHER.ash;
    this.targetFog = new THREE.Color();
    this.targetSky = new THREE.Color();
    this.flash = 0;
  }

  setRegion(region, instant = false) {
    const pal = region.def.palette;
    this.targetFog.set(pal.fog);
    this.targetSky.set(pal.sky);
    this.weather = WEATHER[region.def.weather || DEFAULT_WEATHER[region.id]] || WEATHER.ash;
    this.wMat.color.set(this.weather.color);
    this.wMat.size = this.weather.size;
    this.hemi.groundColor.set(pal.ground).multiplyScalar(0.5);
    if (instant) { this.fogColor.copy(this.targetFog); this.skyColor.copy(this.targetSky); }
  }

  update(dt, focus, time) {
    const k = 1 - Math.exp(-1.5 * dt);
    this.fogColor.lerp(this.targetFog, k);
    this.skyColor.lerp(this.targetSky, k);
    if (this.flash > 0) {
      this.flash = Math.max(0, this.flash - dt * 3);
      this.scene.background = this.skyColor.clone().lerp(new THREE.Color('#ffffff'), this.flash * 0.5);
    } else this.scene.background = this.skyColor;
    this.sun.position.set(focus.x + 40, focus.y + 80, focus.z + 30);
    this.sun.target.position.copy(focus);

    // weather particles wrap around the camera focus
    const pos = this.points.geometry.attributes.position.array;
    const w = this.weather, S = 30;
    for (let i = 0; i < this.wN; i++) {
      const j = i * 3;
      pos[j] += Math.sin(time * 0.7 + i) * w.drift * dt;
      pos[j + 1] -= w.fall * dt * (0.6 + (i % 7) / 10);
      pos[j + 2] += Math.cos(time * 0.5 + i * 1.3) * w.drift * dt;
      for (let a = 0; a < 3; a++) {
        const c = a === 1 ? focus.y + 6 : a === 0 ? focus.x : focus.z;
        const range = a === 1 ? 14 : S;
        if (pos[j + a] < c - range) pos[j + a] += range * 2;
        else if (pos[j + a] > c + range) pos[j + a] -= range * 2;
      }
    }
    this.points.geometry.attributes.position.needsUpdate = true;
  }
}
