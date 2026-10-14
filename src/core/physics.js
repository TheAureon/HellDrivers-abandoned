// Rapier physics setup. Used for: the car vs. the world (terrain, rocks, walls,
// buildings) and for broken-off parts tumbling to the ground.
import RAPIER from '@dimforge/rapier3d-compat';
import { DRIVING } from '../settings/vehicle.js';

export let R = null;

export const GROUP = { WORLD: 1, CAR: 2, DEBRIS: 4 };
export const groups = (member, filter) => (member << 16) | filter;

export async function initPhysics() {
  await RAPIER.init({});
  R = RAPIER;
  const world = new RAPIER.World({ x: 0, y: -DRIVING.gravity, z: 0 });
  world.timestep = 1 / 60;
  return world;
}

const worldOnly = () => groups(0xffff, GROUP.WORLD);

export function addStaticBox(world, x, y, z, hx, hy, hz, rotY = 0) {
  const body = world.createRigidBody(R.RigidBodyDesc.fixed().setTranslation(x, y, z)
    .setRotation({ x: 0, y: Math.sin(rotY / 2), z: 0, w: Math.cos(rotY / 2) }));
  const col = world.createCollider(R.ColliderDesc.cuboid(hx, hy, hz).setCollisionGroups(groups(GROUP.WORLD, 0xffff)).setFriction(0.2), body);
  return { body, col };
}

export function addStaticBall(world, x, y, z, r) {
  const body = world.createRigidBody(R.RigidBodyDesc.fixed().setTranslation(x, y, z));
  const col = world.createCollider(R.ColliderDesc.ball(r).setCollisionGroups(groups(GROUP.WORLD, 0xffff)).setFriction(0.2), body);
  return { body, col };
}

export function addStaticCylinder(world, x, y, z, halfH, r) {
  const body = world.createRigidBody(R.RigidBodyDesc.fixed().setTranslation(x, y, z));
  const col = world.createCollider(R.ColliderDesc.cylinder(halfH, r).setCollisionGroups(groups(GROUP.WORLD, 0xffff)).setFriction(0.2), body);
  return { body, col };
}

// Cast a ray against the static world only (terrain, rocks, walls). Returns distance or null.
export function rayWorld(world, ox, oy, oz, dx, dy, dz, maxDist) {
  const ray = new R.Ray({ x: ox, y: oy, z: oz }, { x: dx, y: dy, z: dz });
  const hit = world.castRay(ray, maxDist, true, undefined, worldOnly());
  if (!hit) return null;
  return hit.timeOfImpact ?? hit.toi;
}
