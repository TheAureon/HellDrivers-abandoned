// Entry point: sets up the renderer and starts the game.
import * as THREE from 'three';
import { initPhysics } from './core/physics.js';
import { Game } from './game/game.js';
import { PERFORMANCE } from './settings/world.js';

async function boot() {
  const canvas = document.getElementById('game');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, PERFORMANCE.maxPixelRatio));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = PERFORMANCE.shadows;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const physics = await initPhysics();
  const game = new Game(renderer, physics, canvas);
  window.__game = game;
  window.addEventListener('resize', () => game.resize());
  document.getElementById('loading').remove();
  game.start();
}

boot().catch((e) => {
  console.error(e);
  const l = document.getElementById('loading');
  if (l) l.querySelector('.sub').textContent = 'Something broke: ' + e.message;
});
