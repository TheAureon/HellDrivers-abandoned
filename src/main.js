// Entry point: sets up the renderer and starts the game.
import * as THREE from 'three';
import { initPhysics } from './core/physics.js';
import { Game } from './game/game.js';
import { PERFORMANCE } from './settings/world.js';
import { IS_TOUCH } from './core/device.js';

async function boot() {
  const canvas = document.getElementById('game');
  if (IS_TOUCH) document.body.classList.add('touch');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !IS_TOUCH, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, PERFORMANCE.maxPixelRatio));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = PERFORMANCE.shadows;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const physics = await initPhysics();
  const game = new Game(renderer, physics, canvas);
  window.__game = game;
  window.addEventListener('resize', () => game.resize());
  window.addEventListener('orientationchange', () => setTimeout(() => game.resize(), 250));
  // phones: pause when you switch apps or lock the screen
  document.addEventListener('visibilitychange', () => { if (document.hidden && game.mode === 'play') game.pause(); });
  if (IS_TOUCH) {
    const rot = document.getElementById('rotate');
    rot.querySelector('button').addEventListener('click', () => rot.classList.add('dismissed'));
  }
  document.getElementById('loading').remove();
  game.start();
}

boot().catch((e) => {
  console.error(e);
  const l = document.getElementById('loading');
  if (l) l.querySelector('.sub').textContent = 'Something broke: ' + e.message;
});
