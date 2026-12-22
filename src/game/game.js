// The game: ties every system together and runs the main loop.
import * as THREE from 'three';
import { GameWorld } from '../world/world.js';
import { Atmosphere } from '../world/atmosphere.js';
import { REGIONS } from '../data/regions/index.js';
import { PARTS, CHASSIS } from '../data/parts.js';
import { BOSSES } from '../data/bosses.js';
import { Input } from '../core/input.js';
import { initAudio, play, setEngine, setMusicIntensity } from '../core/audio.js';
import { newGameState, loadGame, saveGame, hasSave, deleteSave } from '../core/save.js';
import { rayWorld } from '../core/physics.js';
import { weightedPick, clamp, distToPolyline, pointAlong } from '../core/util.js';
import { PERFORMANCE } from '../settings/world.js';
import { ECONOMY, REPAIR } from '../settings/economy.js';
import { RAM, DEMON_AI } from '../settings/combat.js';
import { Vehicle } from './vehicle.js';
import { Blueprint } from './blueprint.js';
import { ChaseCamera } from './camera.js';
import { Effects } from './effects.js';
import { Juice } from './juice.js';
import { JUICE } from '../settings/juice.js';
import { Retention } from './retention.js';
import { ELITE, CLOSE_CALL } from '../settings/retention.js';
import { Demons } from './demons.js';
import { Weapons } from './weapons.js';
import { Scrap } from './scrap.js';
import { Nests } from './nests.js';
import { NPCs } from './npcs.js';
import { Bosses } from './bosses.js';
import { Progress } from './progress.js';
import { Combat } from './combat.js';
import { HUD } from '../ui/hud.js';
import { Menus } from '../ui/menus.js';
import { Shop } from '../ui/shop.js';
import { Builder } from '../ui/builder.js';
import { MapView, renderWorldImage } from '../ui/map.js';
import { Dialogue } from '../ui/dialogue.js';
import { TouchControls } from '../ui/touch.js';
import { IS_TOUCH } from '../core/device.js';

const STEP = 1 / 60;

export class Game {
  constructor(renderer, physics, canvas) {
    this.renderer = renderer;
    this.physics = physics;
    this.canvas = canvas;
    this.gfx = loadGfx();
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.3, PERFORMANCE.viewDistance + 60);
    this.input = new Input(canvas);
    this.atmo = new Atmosphere(this.scene);
    this.world = new GameWorld(this.scene, physics, REGIONS);
    this.mapImage = renderWorldImage(this.world);

    const uiRoot = document.getElementById('ui');
    this.fx = new Effects(this.scene, this.camera, uiRoot);
    this.juice = new Juice(uiRoot, this.gfx);
    this.state = loadGame() || newGameState();
    this.demons = new Demons(this.scene, this.fx, {
      onKill: (d, cause) => this.onDemonKilled(d, cause),
      onHit: (d, amount, opts, dead) => this.onDemonHit(d, amount, opts, dead),
      onContact: (d, info) => this.combat.demonContact(d, info),
      onShoot: (d, x, y, z) => this.weapons.enemyShoot(x, y, z, new THREE.Vector3(this.vehicle.pos.x, this.vehicle.pos.y + 0.4, this.vehicle.pos.z), { damage: d.def.shotDamage, color: d.def.shotColor, burn: d.def.burns, leadVel: this.vehicle.vel }),
    });
    this.weapons = new Weapons(this.scene, this.fx, this.demons, {
      onRecoil: (a) => this.cam.addShake(a),
      onNearMiss: (shot) => this.onCloseCall(shot),
      onExplosion: (x, y, z, r) => { const d = Math.hypot(x - this.vehicle.pos.x, z - this.vehicle.pos.z); if (d < 30) this.cam.addShake(Math.min(0.4, r / d * 0.3)); },
    });
    this.scrap = new Scrap(this.scene, physics, this.fx);
    this.nests = new Nests(this.scene, this.world.layout, this.world.terrain, this.state, this.fx);
    this.nests.onDestroyed = (n) => this.onNestDestroyed(n);
    this.npcs = new NPCs(this.scene, physics, this.world.layout, this.world.terrain, this.world.walls);
    this.bosses = new Bosses(this.scene, this.fx, this.demons, this.weapons, {
      onBossStart: (b) => this.onBossStart(b),
      onBossDefeated: (b) => this.onBossDefeated(b),
      onBossDying: () => { this.cam.addShake(0.6); },
      onBossReset: (b) => this.hud.toast(`${b.def.name} got bored and went home. (You drove too far away.)`),
      onShake: (a) => this.cam.addShake(a),
      onBossContact: (b, info) => this.combat.ramBig(this.bosses.bigTarget(), info),
    });
    this.progress = new Progress(this.state, this.world.layout, this.nests);
    this.combat = new Combat(this);
    this.vehicle = new Vehicle(this.scene, physics, this.state.blueprint, this._vehicleHooks());
    this.cam = new ChaseCamera(this.camera);
    this.fx.orbTarget = this.vehicle.pos;
    this.orbChain = 0;
    this.orbLast = 0;
    this.fx.onOrb = () => {
      const now = performance.now();
      this.orbChain = now - this.orbLast < 400 ? this.orbChain + 1 : 0;
      this.orbLast = now;
      play('orb', { pitch: 1 + Math.min(this.orbChain, 16) * 0.06 });
      this.hud.pulseSouls();
    };

    this.hud = new HUD(uiRoot);
    this.dialogue = new Dialogue(uiRoot);
    this.shop = new Shop(uiRoot, this);
    this.builder = new Builder(uiRoot, this);
    this.map = new MapView(uiRoot, this);
    this.menus = new Menus(uiRoot, this);
    this.touch = IS_TOUCH ? new TouchControls(uiRoot, this) : null;
    this.retention = new Retention(this);
    this.retention.seedFrom(this.state);

    this.raycaster = new THREE.Raycaster();
    this.aim = { point: new THREE.Vector3(), target: null };
    this.bigTargets = [];
    this.mode = 'title';
    this.acc = 0;
    this.time = 0;
    this.dt = 0;
    this.spawnT = 0;
    this.saveT = 0;
    this.combo = 0;
    this.comboT = 0;
    this.comboSouls = 0;
    this.repairing = false;
    this.repairT = 0;
    this.mirrorT = 0;
    this.mirrored = false;
    this.currentRegion = null;
    this.promptHtml = '';
    this.playerSafe = false;

    this._placeAtSpawn();
    this.applyGraphics();
    this.menus.title(hasSave());
    this.cam.mode = 'title';
    this.cam.snap = true;
  }

  _vehicleHooks() {
    return {
      onPartLost: (rt, pos, quat, p) => {
        this.scrap.spawnDebris(rt.group, pos, quat, this.vehicle.vel, PARTS[p.id].scrap);
        this.fx.sparks(pos.x, pos.y, pos.z, '#ffd060', 10);
        this.fx.text(pos.x, pos.y + 1.5, pos.z, `${PARTS[p.id].name} fell off!`, 'small');
        play('partBreak');
        this.state.stats.partsLost++;
        this.cam.addShake(0.25);
        this.juice.hitStop(JUICE.partLostHitStop);
        this.juice.flash('#ff2010', 0.18);
      },
      onPartHit: () => play('partHit'),
      onHurt: (a) => this.hud.hurtFlash(a),
      onWrecked: () => this.onWrecked(),
      onCrash: (speed) => {
        play('crunch');
        this.cam.addShake(Math.min(0.8, speed / 30));
        const v = this.vehicle;
        if (speed > 16) this.juice.hitStop(JUICE.crashHitStop * Math.min(2, speed / 20));
        this.cam.kick(Math.sin(v.yaw), 0, Math.cos(v.yaw), Math.min(1.2, speed / 25));
        const front = new THREE.Vector3(v.pos.x + Math.sin(v.yaw) * 2, v.pos.y, v.pos.z + Math.cos(v.yaw) * 2);
        v.damageAt(front, (speed - 8) * 2.2 * Math.sqrt(v.mass / 1500));
        this.fx.sparks(front.x, front.y, front.z, '#ffd060', 10);
      },
      onJump: () => {
        play('jump');
        const p = this.vehicle.pos;
        this.fx.burst(p.x, p.y - 0.5, p.z, { count: 16, color: '#ffb040', color2: '#5a5a5a', speed: 6, size: 0.4, life: 0.5, up: -0.5 });
        this.cam.punch(5);
      },
      onLand: (impact, airT) => {
        const v = this.vehicle, p = v.pos;
        const k = Math.min(1, impact / 25);
        play('land', { vol: 0.4 + k * 0.6, pitch: 1.2 - k * 0.4 });
        this.cam.addShake(0.1 + k * 0.35);
        this.cam.kick(0, -1, 0, 0.3 + k * 0.6);
        const col = this.currentRegion ? this.currentRegion.def.palette.ground2 : '#6a5a4a';
        this.fx.burst(p.x, p.y - 0.6, p.z, { count: Math.round(8 + k * 18), color: col, color2: '#3a3030', speed: 4 + k * 6, up: 0.15, size: 0.4, life: 0.7, gravity: 4, drag: 2, grow: 1 });
        if (impact > 14) this.fx.ring(p.x, p.y - 0.8, p.z, 3 + k * 4, '#d0b080', 0.5);
        if (airT > JUICE.landingMinAir) {
          const secs = airT.toFixed(1);
          this.fx.text(p.x, p.y + 3, p.z, airT > 1.4 ? `HUGE AIR! ${secs}s` : `BIG AIR ${secs}s`, 'air', { scale: Math.min(1.6, 0.8 + airT * 0.4) });
          play('bigAir', { pitch: Math.min(1.5, 0.9 + airT * 0.2) });
          const st = this.state.stats;
          if (!st.bestAir || airT > st.bestAir) {
            if (st.bestAir) this.hud.toast(`New best air time: ${secs}s!`, 'gold', 2.5);
            st.bestAir = airT;
          }
        }
        if (airT > 0.5) this.retention.event('air', +airT.toFixed(2));
      },
    };
  }

  // ------------------------------------------------------------ setup
  resize() {
    this.camera.aspect = innerWidth / innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(innerWidth, innerHeight);
  }

  setGraphics(o) {
    Object.assign(this.gfx, o);
    try { localStorage.setItem('helldrive-gfx', JSON.stringify(this.gfx)); } catch { /* ignore */ }
    this.applyGraphics();
  }

  applyGraphics() {
    this.cam.shakeScale = this.gfx.shake ?? 1;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, PERFORMANCE.maxPixelRatio) * this.gfx.res);
    this.renderer.setSize(innerWidth, innerHeight);
    if (this.renderer.shadowMap.enabled !== this.gfx.shadows) {
      this.renderer.shadowMap.enabled = this.gfx.shadows;
      this.atmo.sun.castShadow = this.gfx.shadows;
      this.scene.traverse((o) => { if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => (m.needsUpdate = true)); });
    }
  }

  _spawnPoint() {
    const shop = this.state.lastShop && this.npcs.list.find((n) => n.kind === 'shop' && n.id === this.state.lastShop);
    if (shop) {
      const d = shop.data;
      return { x: shop.x - d.dx * 14, z: shop.z - d.dz * 14, yaw: Math.atan2(d.dx, d.dz) };
    }
    const r0 = this.world.regions[0];
    const p = this.world.layout.roadPoint(r0, 0.0);
    return { x: p.x + p.dx * 4, z: p.z + p.dz * 4, yaw: Math.atan2(p.dx, p.dz) };
  }

  _placeAtSpawn() {
    const sp = this._spawnPoint();
    const T = this.world.terrain;
    const lq = T.liquidAt(sp.x, sp.z);
    const y = Math.max(T.heightAt(sp.x, sp.z), lq ? lq.level : -Infinity) + 1.6;
    this.vehicle.spawnAt(sp.x, y, sp.z, sp.yaw);
    this.cam.snap = true;
    this.currentRegion = this.world.regionAt(sp.x, sp.z);
    this.atmo.setRegion(this.currentRegion, true);
  }

  _syncWorldToState() {
    for (const n of this.nests.list) { n.alive = !this.state.nestsDestroyed[n.id]; n.mesh.visible = n.alive; n.hp = n.maxHp; }
    this._updateBarriers();
  }

  _updateBarriers() {
    for (const b of this.world.walls.barriers) if (!b.open && this.progress.isUnlocked(b.passage.to)) this.world.walls.setOpen(b);
  }

  startGame(isNew) {
    initAudio();
    if (IS_TOUCH) goFullscreen();
    if (isNew) { deleteSave(); this.state = newGameState(); }
    else this.state = loadGame() || newGameState();
    this.progress.state = this.state;
    this.demons.clear();
    this.weapons.clear();
    this.scrap.clearAll();
    this.bosses.despawn();
    this._syncWorldToState();
    this.vehicle.setBlueprint(new Blueprint(this.state.blueprint));
    this._placeAtSpawn();
    this.menus.close();
    this.hud.show(true);
    this.mode = 'play';
    this.cam.mode = 'chase';
    this.cam.snap = true;
    this.save();
    if (isNew) {
      this.state.regionsSeen.push(this.currentRegion.id);
      this.hud.banner('HELLDRIVE', 'You drove into Hell. You can never get out of the car.', IS_TOUCH
        ? 'Drive with the <b>left thumb</b> · hold <b>FIRE</b> to auto-aim and shoot (or hold a finger on a demon)<br>Run demons over for <b>souls</b>. Press <b>HONK</b> at the shop up the road.'
        : 'Drive with <kbd>W A S D</kbd> · aim with the mouse · hold <kbd>click</kbd> to shoot<br>Run demons over for <b>souls</b>. Honk <kbd>H</kbd> at the shop up the road.', 8);
      setTimeout(() => this.mode === 'play' && this.currentRegion.idx === 0 && this.hud.subtitle('Gorvak (up the road)', 'HEY! Over here! Drive up and HONK! I sell stuff!'), 9000);
    } else this.hud.toast(`Welcome back. You are still in the car.`, 'gold');
    this.enteredRegion(this.currentRegion, true);
  }

  quitToTitle() {
    this.save();
    this.menus.title(true);
    this.hud.show(false);
    this.mode = 'title';
    this.cam.mode = 'title';
    this._setMirror(false);
  }

  deleteSaveAndRestart() {
    deleteSave();
    this.state = newGameState();
    this.progress.state = this.state;
    this.vehicle.setBlueprint(new Blueprint(this.state.blueprint));
    this._syncWorldToState();
    location.reload();
  }

  save() {
    this.state.blueprint = this.vehicle.bp.toJSON();
    saveGame(this.state);
  }

  // ------------------------------------------------------------ main loop
  start() {
    this.last = performance.now();
    const loop = (t) => {
      const dt = Math.min(0.05, (t - this.last) / 1000);
      this.last = t;
      try { this.frame(dt); } catch (e) { console.error(e); }
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  frame(dt) {
    this.dt = dt;
    this.time += dt;
    const I = this.input;
    I.beginFrame();

    if (I.hit('Escape', 'KeyP') && !this.dialogue.open) {
      if (this.mode === 'play') this.pause();
      else if (this.mode === 'pause' && this.menus.current === 'pause') this.resume();
      else if (this.mode === 'map') this.closeMap();
      else if (this.mode === 'shop') this.closeShop();
    }
    if (I.hit('KeyM')) {
      if (this.mode === 'play') this.openMap();
      else if (this.mode === 'map') this.closeMap();
    }
    if (this.mode === 'wrecked' && I.hit('Enter', 'Space')) this.towAfterWreck();

    // hit-stop / slow motion: the world runs slower, the camera and UI don't
    const ts = this.juice.scale(dt);
    const sdt = this.mode === 'play' ? dt * ts : dt;
    if (this.mode === 'play') this.simulate(sdt);
    else if (this.mode === 'build') this.builder.update(dt);
    else if (this.mode === 'dialogue') {
      if (I.hit('KeyH', 'MouseMiddle')) { play('honk'); this.dialogue.honk(); }
      this.dialogue.update(dt, I);
      if (!this.dialogue.open && this.mode === 'dialogue') this.mode = 'play';
    }

    if (this.mode !== 'play') setEngine(0, 0, this.mode === 'build' || this.mode === 'shop' || this.mode === 'dialogue');
    if (this.mode === 'title' || this.mode === 'build' || this.mode === 'shop') this.vehicle.updateVisual(dt, 1, this.world.terrain, this.time);
    this.cam.update(dt, this.vehicle, this.world.terrain, this.time);
    this.atmo.update(dt, this.vehicle.root.position, this.time);
    this.world.terrain.animate(this.time);
    this.world.walls.animate(this.time);
    this.npcs.update(dt, this.time, (id) => this.progress.questStatus(id));
    this.fx.update(this.mode === 'play' ? sdt : this.mode === 'title' ? dt : 0);
    this.demons.render(this.time);
    this.weapons.render();
    if (this.mode === 'play' || this.mode === 'dialogue') this.hud.update(dt, this);
    if (this.touch) this.touch.update(this);
    if (this.mode === 'play' && Math.floor(this.time * 20) % 2 === 0) this.hud.drawMinimap(this);
    this.renderer.render(this.scene, this.camera);
    I.endFrame();
  }

  simulate(dt) {
    const I = this.input, v = this.vehicle, T = this.world.terrain;
    this.state.stats.playTime += dt;
    const region = this.world.regionAt(v.pos.x, v.pos.z);
    if (region !== this.currentRegion) this.enteredRegion(region);
    const rules = region.def.rules || {};

    // ---- controls
    let c = {
      throttle: (I.down('KeyW', 'ArrowUp') ? 1 : 0) - (I.down('KeyS', 'ArrowDown') ? 1 : 0),
      steer: (I.down('KeyD', 'ArrowRight') ? 1 : 0) - (I.down('KeyA', 'ArrowLeft') ? 1 : 0),
      handbrake: I.down('Space'), boost: I.down('ShiftLeft', 'ShiftRight'), jump: I.hit('KeyE'),
    };
    if (I.axis.active) {
      // on-screen joystick: analog, with a gentle curve so small nudges steer gently
      if (I.axis.y) c.throttle = clamp(I.axis.y * 1.25, -1, 1);
      if (I.axis.x) c.steer = Math.sign(I.axis.x) * Math.min(1, Math.abs(I.axis.x) * 1.15) ** 1.4;
    }
    if (this.repairing) {
      if (c.throttle !== 0 || c.boost || c.jump) { this.repairing = false; this.hud.toast('Repair cancelled.'); }
      else c = { throttle: 0, steer: 0, handbrake: true, boost: false, jump: false };
    }
    if (v.wrecked) c = { throttle: 0, steer: 0, handbrake: true, boost: false, jump: false };
    if (c.boost && v.stats.boost > 0 && !this._boostSound && v.boostTank > 0.05) { play('boost'); this._boostSound = true; }
    if (!c.boost) this._boostSound = false;

    // ---- physics (fixed steps)
    this.acc += dt;
    const env = { terrain: T, gravityScale: rules.gravity || 1, extraDrag: (this.demons.leechCount || 0) * 0.1 };
    let steps = 0;
    while (this.acc >= STEP && steps < 4) {
      v.physicsStep(STEP, c, env);
      this.physics.step();
      this.acc -= STEP;
      c.jump = false;
      steps++;
    }
    if (steps === 4) this.acc = 0;
    v.updateBurns(dt);
    v.updateVisual(dt, this.acc / STEP, T, this.time);
    setEngine(clamp(v.speed / 30, 0, 1.5), c.throttle || (c.boost ? 1 : 0), true, v.mass / 1500);

    // effects from the vehicle
    if (v.boosting) {
      for (const rt of v.partRt) if (rt && rt.def.stats && rt.def.stats.boost) {
        const p = rt.group.localToWorld(new THREE.Vector3(0, 0, -0.5));
        this.fx.burst(p.x, p.y, p.z, { count: 2, color: '#ffb040', color2: '#ff4010', speed: 6, size: 0.3, life: 0.25, gravity: 0, dir: new THREE.Vector3(-Math.sin(v.yaw), 0, -Math.cos(v.yaw)) });
      }
    }
    if (v.inLiquid && (v.inLiquid.type === 'lava' || v.inLiquid.type === 'slag') && Math.random() < dt * 20) {
      this.fx.fire(v.pos.x + (Math.random() - 0.5) * 2, v.pos.y, v.pos.z + (Math.random() - 0.5) * 2, 2);
      play('sizzle');
    }
    if (v.inLiquid && v.inLiquid.type !== 'lava' && v.speed > 5 && Math.random() < dt * 15) {
      this.fx.burst(v.pos.x, v.inLiquid.level + 0.1, v.pos.z, { count: 3, color: v.inLiquid.type === 'blood' ? '#8a0a14' : '#a0d0e0', speed: 4, size: 0.2, life: 0.5 });
    }
    if (v.grounded && v.speed > 12 && Math.abs(v.yawRate) > 1.2 && Math.random() < dt * 30) {
      const back = new THREE.Vector3(v.pos.x - Math.sin(v.yaw) * 1.5, v.pos.y - 0.6, v.pos.z - Math.cos(v.yaw) * 1.5);
      this.fx.smoke(back.x, back.y, back.z, 1, region.def.palette.ground2);
    }
    if (v.bp.chassisHp < v.bp.chassis.hp * 0.3 && Math.random() < dt * 8) this.fx.smoke(v.pos.x, v.pos.y + 0.8, v.pos.z, 1, '#2a2a2a');

    // ---- mirror wastes: reality flips
    if (rules.mirrorFlip && !(v.stats.clarity > 0)) {
      this.mirrorT += dt;
      const cyc = rules.mirrorFlip.every + rules.mirrorFlip.duration;
      const should = this.mirrorT % cyc > rules.mirrorFlip.every;
      if (should !== this.mirrored) {
        this._setMirror(should);
        if (should) { this.hud.toast('🪞 MIRROR FLIP! 🪞 (a Gyro of Clarity would stop this)', 'bad', 2.5); play('tesla'); }
      }
    } else if (this.mirrored) this._setMirror(false);

    // ---- safe zones near shops
    const safeZones = this.npcs.list.filter((n) => n.kind === 'shop');
    this.playerSafe = safeZones.some((s) => Math.hypot(s.x - v.pos.x, s.z - v.pos.z) < DEMON_AI.shopSafeRadius * 0.7);

    // ---- targets & aiming
    this.bigTargets = this.nests.targets(v);
    const bt = this.bosses.bigTarget();
    if (bt) this.bigTargets.push(bt);
    const touchFire = I.down('TouchFire');
    if (touchFire && !I.aimTouch) this._autoAim(dt);
    this._updateAim();
    this.weapons.updateGuns(dt, v, this.aim, { firing: (I.mouse.down || touchFire) && !this.repairing && !v.wrecked, terrain: T, bigTargets: this.bigTargets });

    // ---- the world reacts
    const ctx = { vehicle: v, terrain: T, safeZones, time: this.time, playerSafe: this.playerSafe, shake: this._hornShake, playerHidden: v.wrecked };
    this._hornShake = false;
    this.demons.update(dt, ctx);
    this.combat.bigContacts();
    this.weapons.update(dt, { terrain: T, bigTargets: this.bigTargets, vehicle: v });
    this.nests.update(dt, { vehicle: v, demons: this.demons, terrain: T, time: this.time, playerSafe: this.playerSafe });
    this.bosses.check({ vehicle: v, regions: this.world.regions, state: this.state, isUnlocked: (r) => this.progress.isUnlocked(r), terrain: T, dt });
    this.bosses.update(dt, { vehicle: v, terrain: T });
    this.hud.bossBar(this.bosses.active);
    this._spawner(dt, region);
    this._smashProps();
    const got = this.scrap.update(dt, v, T);
    if (got > 0) {
      this.state.scrap += got;
      this.fx.text(v.pos.x, v.pos.y + 2.5, v.pos.z, `+${got} scrap`, 'scrap');
      this._questEvents(this.progress.event({ type: 'scrap', amount: got }));
      this.retention.event('scrap', got);
    }
    setMusicIntensity(this.bosses.active ? 1 : clamp(this.demons.count / 25, 0.1, 0.8));

    // ---- honk / talk
    const near = this.npcs.nearest(v.pos.x, v.pos.z);
    this.promptHtml = near ? `<kbd>H</kbd> Honk to talk to ${near.kind === 'shop' ? near.name : near.name}` : '';
    if (I.hit('KeyH', 'MouseMiddle')) this.honk(near);

    // ---- repair mode
    if (I.hit('KeyR')) this.toggleRepair();
    if (this.repairing) this._repairTick(dt);
    if (!this.repairing && v.needsRepair() && this.state.scrap > 0 && !near && v.speed < 1 && !this.bosses.active) this.promptHtml = '<kbd>R</kbd> Repair from the driver\'s seat';

    // ---- combo timer
    if (this.comboT > 0) {
      this.comboT -= dt;
      if (this.combo >= 2) { this.hud.comboT = this.comboT; this.hud.comboMax = RAM.splatComboWindow; } // bar follows game time (slow-mo too)
      if (this.comboT <= 0) {
        if (this.combo >= 3) { this.hud.comboEnd(this.combo, this.comboSouls); play('cashout'); }
        this.combo = 0;
        this.comboSouls = 0;
      }
    }

    // stuck detector: offer a free tow back to the road
    if (Math.abs(c.throttle) > 0 && v.speed < 0.8 && !this.repairing) this.stuckT = (this.stuckT || 0) + dt;
    else if (v.speed > 2) this.stuckT = 0;
    if (this.stuckT > 3) {
      this.promptHtml = 'Stuck? <kbd>T</kbd> Free tow back to the road';
      if (I.hit('KeyT')) this.unstick();
    }

    // fell into the abyss (canyon)
    if (v.pos.y < -25 && !v.wrecked) this._fellInPit();

    this.saveT += dt;
    if (this.saveT > 20) { this.saveT = 0; this.save(); }
    this.retentionT = (this.retentionT || 0) + dt;
    if (this.retentionT > 3) { this.retentionT = 0; this.retention.tick(); }
  }

  _setMirror(on) {
    this.mirrored = on;
    this.canvas.style.transform = on ? 'scaleX(-1)' : '';
    this.input.setMirror(on);
    this.fx.mirror = on;
  }

  _updateAim() {
    const I = this.input, v = this.vehicle;
    this.raycaster.setFromCamera({ x: I.mouse.nx, y: I.mouse.ny }, this.camera);
    const r = this.raycaster.ray;
    const dist = rayWorld(this.physics, r.origin.x, r.origin.y, r.origin.z, r.direction.x, r.direction.y, r.direction.z, 260);
    const maxT = dist ?? 160;
    let target = null, bestT = maxT;
    const tmp = new THREE.Vector3();
    const test = (x, y, z, rad, obj) => {
      tmp.set(x - r.origin.x, y - r.origin.y, z - r.origin.z);
      const t = tmp.dot(r.direction);
      if (t < 0 || t > bestT + rad) return;
      const d2 = tmp.lengthSq() - t * t;
      if (d2 < (rad * 1.3 + 0.6) ** 2) { bestT = t; target = obj; }
    };
    this.demons.query(v.pos.x, v.pos.z, 140, (d) => { if (!d.leech) test(d.x, d.y + d.def.radius * 0.9, d.z, d.def.radius, d); });
    for (const t of this.bigTargets) test(t.x, t.y, t.z, t.radius, t);
    this.aim.target = target;
    if (target) this.aim.point.set(target.x, target.def ? target.y + target.def.radius * 0.9 : target.y, target.z);
    else this.aim.point.copy(r.origin).addScaledVector(r.direction, maxT);
  }

  // Touch FIRE button: swing the crosshair onto the closest demon in view
  _autoAim(dt) {
    const v = this.vehicle, I = this.input;
    const p = this._aimTmp || (this._aimTmp = new THREE.Vector3());
    let best = null, bestScore = Infinity;
    const consider = (x, y, z) => {
      p.set(x, y, z).project(this.camera);
      if (p.z > 1 || Math.abs(p.x) > 0.92 || Math.abs(p.y) > 0.9) return;
      const score = Math.hypot(x - v.pos.x, z - v.pos.z) + Math.hypot(p.x, p.y + 0.1) * 40;
      if (score < bestScore) { bestScore = score; best = [p.x, p.y]; }
    };
    this.demons.query(v.pos.x, v.pos.z, 90, (d) => { if (!d.leech) consider(d.x, d.y + d.def.radius * 0.9, d.z); });
    for (const t of this.bigTargets) consider(t.x, t.y, t.z);
    let tx = innerWidth / 2, ty = innerHeight * 0.42;
    if (best) {
      const nx = this.mirrored ? -best[0] : best[0];
      tx = ((nx + 1) / 2) * innerWidth;
      ty = ((1 - best[1]) / 2) * innerHeight;
    }
    const k = Math.min(1, dt * 14);
    I.setAim(I.mouse.x + (tx - I.mouse.x) * k, I.mouse.y + (ty - I.mouse.y) * k);
  }

  _spawner(dt, region) {
    this.spawnT -= dt;
    if (this.spawnT > 0) return;
    this.spawnT = 0.4;
    if (this.playerSafe || !this.progress.isUnlocked(region)) return;
    const v = this.vehicle;
    const cleared = this.nests.aliveIn(region.id) === 0;
    const target = Math.round((cleared ? PERFORMANCE.ambientCleared : PERFORMANCE.ambientDemons) * (region.def.density || 1));
    const ambient = this.demons.list.filter((d) => !d.nest && !d.fromBoss).length;
    if (ambient >= target) return;
    const T = this.world.terrain;
    for (let tries = 0; tries < 6; tries++) {
      const type = weightedPick(region.def.demons, Math.random()).type;
      const def = this.demons.types[type].def;
      const a = Math.random() * Math.PI * 2;
      const dist = PERFORMANCE.spawnMin + Math.random() * (PERFORMANCE.spawnMax - PERFORMANCE.spawnMin);
      let x = v.pos.x + Math.cos(a) * dist, z = v.pos.z + Math.sin(a) * dist;
      if (def.behavior === 'turret') {
        if (!region.def.turretsNearRoad) continue;
        const near = {};
        const p = this.world.layout.distToRoad(region, x, z);
        if (p < 8 || p > 30) continue;
        void near;
      }
      if (this.world.regionAt(x, z) !== region) continue;
      if (x < 5 || z < 5 || x > this.world.layout.width - 5 || z > this.world.layout.depth - 5) continue;
      if (this.npcs.list.some((n) => n.kind === 'shop' && Math.hypot(n.x - x, n.z - z) < DEMON_AI.shopSafeRadius)) continue;
      const lq = T.liquidAt(x, z);
      const wet = lq && T.heightAt(x, z) < lq.level - 0.5;
      if (def.swim && !wet) continue;
      if (!def.swim && !def.flying && wet && lq.type !== 'water' && lq.type !== 'blood' && !def.fireImmune) continue;
      if (T.heightAt(x, z) < -20) continue;
      const pack = def.mass < 200 ? 1 + Math.floor(Math.random() * 3) : 1;
      for (let k = 0; k < pack; k++) {
        const elite = def.behavior !== 'leech' && def.behavior !== 'turret' && Math.random() < ELITE.chance;
        const d = this.demons.spawn(type, x + (Math.random() - 0.5) * 5, z + (Math.random() - 0.5) * 5, T, elite ? { elite: true, hpMul: ELITE.hpMul } : {});
        if (d && elite && Math.hypot(x - v.pos.x, z - v.pos.z) < 90) this.hud.toast(`★ An elite ${niceName(type)} is nearby (gold dot on the minimap)`, 'gold', 3);
      }
      return;
    }
  }

  _smashProps() {
    const v = this.vehicle;
    if (v.speed < 4) return;
    this.world.props.near(v.pos.x, v.pos.z, v.hull.radius + 2, (it) => {
      if (Math.hypot(it.x - v.pos.x, it.z - v.pos.z) < it.r + v.hull.radius * 0.8) {
        this.world.props.smash(it);
        this.fx.burst(it.x, it.y + 1, it.z, { count: 10, color: it.color, speed: 6 + v.speed * 0.2, size: 0.25, life: 0.8, vel: { x: v.vel.x * 0.4, y: 0, z: v.vel.z * 0.4 } });
        play('smash');
      }
    });
  }

  // ------------------------------------------------------------ events
  onDemonKilled(d, cause) {
    const s = this.state, v = this.vehicle;
    s.stats.kills++;
    let souls = d.def.souls * (1 + (v.stats.soulBonus || 0));
    if (cause === 'ram') {
      s.stats.splats++;
      this.combo++;
      this.comboT = RAM.splatComboWindow;
      if (this.combo > s.stats.bestCombo) s.stats.bestCombo = this.combo;
      souls *= 1 + (this.combo - 1) * ECONOMY.splatComboBonus;
      const words = ['SPLAT!', 'SQUISH!', 'CRUNCH!', 'SPLORT!', 'ROADKILL!', 'SMOOSH!', 'GLORP!'];
      const big = d.def.mass > 500;
      this.fx.text(d.x, d.y + 2.5, d.z, big ? 'CRUNCH!' : words[Math.floor(Math.random() * words.length)], 'splat', { scale: Math.min(1.8, (big ? 1.3 : 1) + this.combo * 0.04) });
      if (this.combo >= 2) {
        this.hud.combo(this.combo, 'SPLAT', RAM.splatComboWindow, Math.round((this.combo - 1) * ECONOMY.splatComboBonus * 100));
        play('comboTick', { pitch: Math.pow(2, Math.min(this.combo - 2, 24) / 12) });
      }
      this._splatJuice(d, big);
      this._questEvents(this.progress.event({ type: 'splat' }));
      this.retention.event('splat');
      this.retention.event('combo', this.combo);
    } else {
      this.retention.event('shotKill');
      this.hud.hitmarker(true);
      play('killConfirm');
      this.cam.addShake(d.def.mass > 200 ? 0.15 : 0.05);
      if (d.def.mass > 200) { this.juice.hitStop(JUICE.shotKillHitStop); this.cam.punch(2); }
      this.fx.flash(d.x, d.y + d.def.radius, d.z, d.def.radius * 1.6, '#ffffff');
    }
    if (d.fromBoss) souls *= 0.3;
    if (d.elite) souls *= ELITE.soulMul;
    souls = Math.max(1, Math.round(souls));
    s.souls += souls;
    if (cause === 'ram' && this.combo >= 1) this.comboSouls += souls;
    this.fx.text(d.x + 0.5, d.y + 1.5, d.z, `+${souls}`, 'souls', { scale: Math.min(1.6, 0.9 + souls / 60) });
    this.fx.soulOrbs(d.x, d.y, d.z, Math.max(1, Math.min(JUICE.soulOrbs, Math.round(Math.sqrt(souls)))));
    play('coin');
    this._questEvents(this.progress.event({ type: 'kill', demon: d.type }));
    const drop = d.def.scrapDrop || (Math.random() < ECONOMY.scrapFromDemonChance ? 1 : 0);
    if (drop) this.scrap.addPile(d.x, d.y + 0.5, d.z, drop);
    if (d.elite) this._eliteBounty(d);
  }

  // Elite demon down: a bounty roll, a scrap chest and a big moment
  _eliteBounty(d) {
    const order = this.currentRegion ? this.currentRegion.def.order : 1;
    const roll = weightedPick(ELITE.bounty.map((b) => ({ ...b, weight: b.w })), Math.random());
    const souls = roll.souls * order;
    this.state.souls += souls;
    this.scrap.addPile(d.x + 1, d.y + 0.5, d.z, ELITE.scrap);
    this.hud.bountyRoll(souls, roll.jackpot);
    this.juice.slowMo(roll.jackpot ? 1.4 : 0.8, 0.3);
    this.juice.flash('#ffd040', roll.jackpot ? 0.5 : 0.3);
    this.cam.punch(10);
    play('milestone');
    setTimeout(() => play(roll.jackpot ? 'victory' : 'cashout'), 900);
    this.fx.ring(d.x, d.y, d.z, 8, '#ffd040', 0.6);
    this.fx.soulOrbs(d.x, d.y, d.z, roll.jackpot ? 30 : 14);
    this.retention.event('elite');
  }

  // An enemy shot just missed you while you were moving: small reward
  onCloseCall(shot) {
    const v = this.vehicle;
    if (v.speed < CLOSE_CALL.minSpeed || v.wrecked) return;
    const now = this.time;
    if (now - (this.lastCloseCall || -9) < CLOSE_CALL.cooldown) return;
    this.lastCloseCall = now;
    const order = this.currentRegion ? this.currentRegion.def.order : 1;
    const souls = CLOSE_CALL.souls * order;
    this.state.souls += souls;
    this.fx.text(shot.pos.x, shot.pos.y + 1, shot.pos.z, `CLOSE CALL! +${souls}`, 'close');
    play('bigAir', { pitch: 1.3 });
    this.juice.hitStop(0.03);
    this.retention.event('closeCall');
  }

  // Every splat: freeze-frame, camera jolt in the direction you hit it, a flash, and combo milestones
  _splatJuice(d, big) {
    const v = this.vehicle;
    const sp = Math.max(1, v.speed);
    const dx = v.vel.x / sp, dz = v.vel.z / sp;
    this.juice.hitStop((big ? JUICE.bigSplatHitStop : JUICE.splatHitStop) + Math.min(this.combo, 15) * JUICE.comboHitStopBonus);
    this.cam.kick(dx, 0.15, dz, JUICE.cameraKick * (big ? 1.6 : 1));
    this.cam.punch(big ? JUICE.fovPunchBig : JUICE.fovPunchSplat);
    this.cam.addShake(big ? 0.35 : 0.12);
    this.fx.flash(d.x, d.y + d.def.radius, d.z, d.def.radius * (big ? 3 : 2), '#ffe0d0');
    this.fx.ring(d.x, d.y, d.z, 2 + d.def.radius * 2.5, '#a00808', 0.35);
    // spray blood forward along your path
    this.fx.burst(d.x, d.y + 0.5, d.z, { count: big ? 26 : 12, color: '#b00c0c', color2: '#ff3a2a', speed: 9 + sp * 0.3, dir: { x: dx, y: 0.5, z: dz }, size: 0.18, life: 0.7 });
    if (big) this.juice.flash('#ff3010', 0.12);
    const m = JUICE.milestones.find((x) => x.at === this.combo);
    if (m) {
      const order = this.currentRegion ? this.currentRegion.def.order : 1;
      const bonus = m.bonus * order;
      this.state.souls += bonus;
      this.comboSouls += bonus;
      this.hud.milestone(m.word, `+${bonus} souls`);
      this.juice.slowMo(0.9, 0.3);
      this.juice.flash('#ffd040', 0.25);
      this.cam.punch(10);
      play('milestone');
      this.fx.soulOrbs(d.x, d.y, d.z, JUICE.soulOrbs * 2);
    }
  }

  // Any damage to a demon from a gun: crosshair tick (the kill gets its own feedback)
  onDemonHit(d, amount, opts, dead) {
    if (dead || opts.cause === 'ram') return;
    this.hud.hitmarker(false);
    play('hitmarker');
  }

  onNestDestroyed(n) {
    const s = this.state;
    this.retention.event('nest');
    s.nestsDestroyed[n.id] = true;
    s.souls += ECONOMY.nestReward * n.region.def.order;
    this.fx.text(n.x, n.y + 4, n.z, `NEST DESTROYED +${ECONOMY.nestReward * n.region.def.order}`, 'big', { life: 2 });
    this.cam.addShake(0.6);
    this.juice.hitStop(0.12);
    this.juice.slowMo(0.8, 0.35);
    this.juice.flash('#ff9030', 0.35);
    this.cam.punch(8);
    play('slowmo');
    this.fx.soulOrbs(n.x, n.y + 2, n.z, 16);
    for (const d of this.demons.list) if (d.nest === n.id) d.nest = null;
    this.scrap.addPile(n.x + 2, n.y, n.z, 4);
    if (this.nests.aliveIn(n.region.id) === 0) {
      const bonus = ECONOMY.regionClearBonus * n.region.def.order;
      s.souls += bonus;
      this.hud.banner('REGION CLEARED', `${n.region.def.name} is (mostly) demon-free. +${bonus} souls`, '', 4);
      play('victory');
    } else this.hud.toast(`Nest destroyed! ${this.nests.aliveIn(n.region.id)} left in ${n.region.def.name}.`, 'gold');
    const done = [];
    for (const q of this.progress.allQuests()) if (this.progress.checkQuest(q)) done.push(q);
    this._questEvents(done);
    this.save();
  }

  _questEvents(done) {
    for (const q of done) {
      this.hud.toast(`✔ Quest done! Go back to ${q.giver.name} and honk for your reward.`, 'gold', 5);
      play('victory');
    }
  }

  onBossStart(b) {
    this.hud.subtitle(b.def.name, b.def.taunt, 6);
    this.hud.toast('BOSS FIGHT!', 'bad', 2);
    this.repairing = false;
  }

  onBossDefeated(b) {
    const s = this.state, r = b.region;
    if (!s.bossesBeaten.includes(r.id)) s.bossesBeaten.push(r.id);
    this.retention.event('boss');
    s.souls += b.def.reward.souls;
    this.hud.subtitle(b.def.name, b.def.defeat, 5);
    const token = 'boss:' + r.id;
    const parts = Object.values(PARTS).filter((p) => p.unlock === token).map((p) => p.name);
    const chassis = Object.values(CHASSIS).filter((c) => c.unlock === token).map((c) => c.name + ' chassis');
    const unl = [...chassis, ...parts];
    this.hud.banner('BOSS DEFEATED!', `+${b.def.reward.souls} souls`, unl.length ? `<b>Now in shops:</b> ${unl.join(', ')}` : '', 7);
    play('victory');
    play('slowmo');
    this.cam.addShake(1);
    this.juice.slowMo(2.2, 0.15);
    this.juice.flash('#ffffff', 0.7);
    this.cam.punch(14);
    this.fx.soulOrbs(b.x, b.y + 2, b.z, 40);
    this._updateBarriers();
    const next = this.world.regions[r.idx + 1];
    if (next && this.progress.isUnlocked(next)) setTimeout(() => this.hud.toast(`The gate to ${next.def.name} is open!`, 'gold', 5), 3000);
    for (let i = 0; i < 8; i++) this.scrap.addPile(b.x + (Math.random() - 0.5) * 8, b.y + 1, b.z + (Math.random() - 0.5) * 8, 3);
    this.save();
    if (r.idx === this.world.regions.length - 1 && !s.won) {
      s.won = true;
      this.save();
      setTimeout(() => { this.mode = 'pause'; this.hud.show(false); this.menus.victory(s.stats); }, 4500);
    }
  }

  onWrecked() {
    const v = this.vehicle;
    this.repairing = false;
    this.state.stats.wrecks++;
    this.retention.event('wreck');
    this.fx.explosion(v.pos.x, v.pos.y + 1, v.pos.z, 8);
    play('bigExplosion');
    this.cam.addShake(1);
    this.juice.slowMo(1.4, 0.2);
    this.juice.flash('#ff0000', 0.45);
    // everything falls off
    for (let i = 0; i < v.bp.parts.length; i++) if (!v.bp.parts[i].missing) { v.invuln = 0; v.breakPart(i); }
    setTimeout(() => {
      this.mode = 'wrecked';
      this.hud.show(false);
      const shop = this.npcs.list.find((n) => n.id === this.state.lastShop);
      this.wreckFee = Math.floor(this.state.souls * ECONOMY.wreckSoulPenalty);
      this.menus.wrecked({ shopName: shop ? shop.name : 'the start of Hell', fee: this.wreckFee });
    }, 1600);
  }

  towAfterWreck() {
    if (this.mode !== 'wrecked') return;
    this.state.souls -= this.wreckFee || 0;
    this.vehicle.fullRepair();
    this.demons.clear();
    this.weapons.clear();
    this.bosses.despawn();
    this._placeAtSpawn();
    this.menus.close();
    this.hud.show(true);
    this.mode = 'play';
    this.save();
    this.hud.toast('Towed and glued back together. Try not to do that again.', 'gold');
  }

  unstick() {
    const v = this.vehicle, r = this.currentRegion, road = r.road;
    const info = {};
    distToPolyline(v.pos.x, v.pos.z, road.pts, road.cum, info);
    const p = pointAlong(road.pts, road.cum, Math.max(0, info.t - 0.01));
    const T = this.world.terrain, lq = T.liquidAt(p.x, p.z);
    v.spawnAt(p.x, Math.max(T.heightAt(p.x, p.z), lq ? lq.level : -Infinity) + 1.6, p.z, Math.atan2(p.dx, p.dz));
    v.invuln = 1;
    this.stuckT = 0;
    this.cam.snap = true;
    this.hud.toast('A demon tow truck yanks you back onto the road. No charge. It felt sorry for you.');
  }

  _fellInPit() {
    const v = this.vehicle;
    // put the car back on the road before the drop, and take some parts as a penalty
    const r = this.currentRegion;
    const ch = r.chasms.length ? r.chasms.reduce((a, c) => (Math.hypot(c.x - v.pos.x, c.z - v.pos.z) < Math.hypot(a.x - v.pos.x, a.z - v.pos.z) ? c : a)) : null;
    let x = v.pos.x, z = v.pos.z, yaw = v.yaw;
    if (ch) { x = ch.x - ch.tx * (ch.width / 2 + ch.ramp + 8); z = ch.z - ch.tz * (ch.width / 2 + ch.ramp + 8); yaw = Math.atan2(ch.tx, ch.tz); }
    else { const sp = this._spawnPoint(); x = sp.x; z = sp.z; }
    v.spawnAt(x, this.world.heightAt(x, z) + 2, z, yaw);
    v.invuln = 0;
    v.damageChassis(v.bp.chassis.hp * 0.15);
    const present = v.bp.parts.map((p, i) => (p.missing ? -1 : i)).filter((i) => i >= 0);
    for (let k = 0; k < 2 && present.length; k++) v.breakPart(present.splice(Math.floor(Math.random() * present.length), 1)[0]);
    v.invuln = 1.5;
    this.cam.snap = true;
    this.hud.toast('You fell into the abyss! A passing demon threw you back up. Hit the ramp faster or get Jump Jets.', 'bad', 5);
  }

  enteredRegion(r, quiet = false) {
    const prev = this.currentRegion;
    this.currentRegion = r;
    this.atmo.setRegion(r);
    const first = !this.state.regionsSeen.includes(r.id);
    if (first) this.state.regionsSeen.push(r.id);
    if (quiet && !first) return;
    if (prev === r && !first) return;
    const st = this.vehicle.stats;
    const needs = (r.def.gate.needs || []).map((n) => {
      const ok = (st[n.stat] || 0) >= n.min;
      return `<div class="need ${ok ? 'ok' : 'no'}">${ok ? '✔' : '✘'} ${n.label}</div>`;
    }).join('');
    this.hud.banner(r.def.name, r.def.tagline, `${r.def.gate.hint}${needs ? '<br>' + needs : ''}`, first ? 7 : 4);
  }

  nextGateRegion() {
    const cur = this.currentRegion || this.world.regions[0];
    const next = this.world.regions[cur.idx + 1];
    if (cur && !this.state.bossesBeaten.includes(cur.id)) return cur;
    return next || cur;
  }

  // ------------------------------------------------------------ honking & talking
  honk(npc) {
    const v = this.vehicle;
    this.state.stats.honks++;
    this.retention.event('honk');
    if (v.stats.hornBlast > 0) {
      play('bigHonk');
      this.fx.ring(v.pos.x, v.pos.y - 0.5, v.pos.z, 16, '#ffd040', 0.5);
      this._hornShake = true;
      this.demons.query(v.pos.x, v.pos.z, 16, (d) => {
        if (Math.hypot(d.x - v.pos.x, d.z - v.pos.z) > 16) return;
        d.stun = 2;
        if (!d.leech && d.def.mass < 1000) { d.airborne = true; const l = Math.max(1, Math.hypot(d.x - v.pos.x, d.z - v.pos.z)); d.vx = (d.x - v.pos.x) / l * 12; d.vz = (d.z - v.pos.z) / l * 12; d.vy = 7; }
        this.demons.damage(d, 25 * v.stats.hornBlast, { cause: 'shot' });
      });
    } else play('honk');
    const p = v.pos;
    this.fx.text(p.x, p.y + 3, p.z, v.stats.hornBlast ? 'HOOOONK!' : 'HONK!', '');
    if (!npc) {
      // Scare nearby small demons a little
      this.demons.query(p.x, p.z, 10, (d) => { if (d.def.mass < 100 && !d.leech) d.stun = 0.4; });
      return;
    }
    this.npcs.react(npc);
    this.talk(npc);
  }

  talk(npc) {
    const s = this.state;
    if (npc.kind === 'shop') {
      if (!s.visitedShops.includes(npc.id)) s.visitedShops.push(npc.id);
      s.lastShop = npc.id;
      this.openShop(npc);
      return;
    }
    if (npc.kind === 'guard') {
      const to = npc.barrier.passage.to;
      const reason = this.progress.lockReason(to);
      this.showDialogue(npc.name, `*taps clipboard* ${reason} Also, word of advice for ${to.def.name}: ${to.def.gate.hint}`, [{ label: 'Understood', action: null }]);
      return;
    }
    if (npc.kind === 'quest') {
      const q = npc.quest;
      const st = this.progress.questStatus(q.id);
      if (st === 'new') {
        this.showDialogue(q.giver.name, q.intro, [
          { label: 'Accept', action: () => { this.progress.accept(q); this.hud.toast(`New quest: ${this.progress.objectiveText({ ...q, regionId: npc.region.id })}`, 'gold', 5); play('buy'); this.save(); } },
          { label: 'No thanks', action: () => this.hud.subtitle(q.giver.name, 'Fine. I\'ll just sit here. In the road.', 3) },
        ]);
      } else if (st === 'active') {
        this.showDialogue(q.giver.name, `${q.progressLine} (${this.progress.objectiveText({ ...q, regionId: npc.region.id })})`, [{ label: 'On it', action: null }]);
      } else if (st === 'complete') {
        this.showDialogue(q.giver.name, q.done, [{ label: 'Take reward', action: () => {
          const r = this.progress.claim(q);
          const bits = [];
          if (r.souls) bits.push(`+${r.souls} souls`);
          for (const [id, n] of Object.entries(r.parts || {})) bits.push(`${n}× ${PARTS[id].name}`);
          for (const u of r.unlock || []) if (PARTS[u]) bits.push(`${PARTS[u].name} now sold in shops`);
          this.hud.banner('QUEST COMPLETE', bits.join(' · '), '', 5);
          play('victory');
          this.save();
        } }]);
      } else {
        this.showDialogue(q.giver.name, 'Thanks again, car person! I\'ll be here. In the road. Forever.', [{ label: 'Bye', action: null }]);
      }
    }
  }

  showDialogue(who, text, options) {
    this.mode = 'dialogue';
    this.dialogue.show(who, text, options);
  }

  // ------------------------------------------------------------ repair
  toggleRepair() {
    const v = this.vehicle;
    if (this.repairing) { this.repairing = false; return; }
    if (!v.needsRepair()) { this.hud.toast('Nothing to repair. Your car is in mint condition (for Hell).'); return; }
    if (v.speed > REPAIR.maxSpeedToRepair) { this.hud.toast('Stop the car first to repair!', 'bad'); play('error'); return; }
    if (this.state.scrap < 1) { this.hud.toast('No scrap! Drive over scrap piles, or buy some at a shop.', 'bad'); play('error'); return; }
    this.repairing = true;
    this.repairT = 0;
  }

  _repairTick(dt) {
    this.repairT -= dt;
    if (this.repairT > 0) return;
    this.repairT = REPAIR.tickSeconds;
    const v = this.vehicle;
    const res = v.repairStep(this.state);
    if (!res) { this.repairing = false; this.hud.toast('🔧 Fully repaired!', 'gold'); play('buy'); return; }
    if (res.noScrap) {
      this.repairing = false;
      this.hud.toast(res.part ? `Need ${res.need} scrap to rebuild the ${PARTS[res.part].name}.` : 'Out of scrap!', 'bad');
      play('error');
      return;
    }
    play('wrench');
    const p = res.index != null ? v.partWorldPos(res.index) : v.pos;
    this.fx.sparks(p.x + (Math.random() - 0.5), p.y + 0.5, p.z + (Math.random() - 0.5), '#ffe080', 5);
    if (res.what === 'rebuild') this.fx.text(p.x, p.y + 1.5, p.z, `${PARTS[res.part].name} reattached!`, 'small');
  }

  // ------------------------------------------------------------ menus
  pause() { this.mode = 'pause'; this.menus.pause(); this.hud.show(false); this._setMirror(false); }
  resume() { this.menus.close(); this.hud.show(true); this.mode = 'play'; }
  openMap() { this.mode = 'map'; this.map.show(); }
  closeMap() { this.map.hide(); this.mode = 'play'; }
  openShop(npc) {
    this.mode = 'shop';
    this.repairing = false;
    this.vehicle.vel.set(0, 0, 0);
    this.shop.show(npc);
    this.hud.show(false);
    this.fx.clearText();
    this.save();
  }
  closeShop() { this.shop.hide(); this.hud.show(true); this.mode = 'play'; this.save(); }
  openBuilder() {
    this.shop.hide();
    this.mode = 'build';
    this.vehicle.invuln = 0;
    this.vehicle.root.visible = true;
    this.builder.enter();
  }
  closeBuilder() {
    this.builder.exit();
    this.mode = 'shop';
    this.shop.tab = 'buy';
    this.shop.show(this.shop.npc);
    this.save();
  }
  towTo(shopId) {
    this.state.lastShop = shopId;
    this.shop.hide();
    this.demons.clear();
    this.weapons.clear();
    this.bosses.despawn();
    this._placeAtSpawn();
    this.hud.show(true);
    this.mode = 'play';
    const shop = this.npcs.list.find((n) => n.id === shopId);
    this.hud.toast(`A demon tow truck drags you to ${shop.name}. You stayed in the car the whole time.`, 'gold', 5);
    this.save();
  }

  // ------------------------------------------------------------ HUD helpers
  statusList() {
    const v = this.vehicle, st = v.stats, out = [];
    if (v.inLiquid) {
      const t = v.inLiquid.type;
      if (t === 'lava' || t === 'slag') out.push({ cls: 'bad', text: st.heatResist ? 'MELTING (slowly)' : 'MELTING! Get Heat Shields' });
      else if (t === 'water') out.push(v.floating ? { cls: 'good', text: 'FLOATING' } : { cls: 'bad', text: 'SINKING! Get Pontoons' });
      else if (t === 'blood') out.push(st.swampReady ? { cls: 'good', text: 'WADING' } : { cls: 'bad', text: 'STUCK! Too heavy for the swamp' });
    }
    if (st.hovering) out.push({ cls: 'good', text: 'HOVERING' });
    if (v.ground && v.ground.surface === 'ice' && !st.hovering) out.push(st.iceGripFactor >= 0.5 ? { cls: 'good', text: 'ICE GRIP' } : { cls: 'bad', text: 'SLIDING ON ICE' });
    if (this.demons.leechCount) out.push({ cls: 'bad', text: `${this.demons.leechCount} LEECH${this.demons.leechCount > 1 ? 'ES' : ''}! Drift to shake off` });
    if (v.partRt.some((r) => r && r.burn > 0)) out.push({ cls: 'bad', text: 'ON FIRE' });
    if (this.mirrored) out.push({ cls: 'bad', text: 'MIRRORED' });
    if (this.playerSafe) out.push({ cls: 'good', text: 'SAFE ZONE' });
    if (v.bp.chassisHp < v.bp.chassis.hp * 0.25) out.push({ cls: 'bad', text: 'CHASSIS CRITICAL - press R' });
    return out;
  }

  objectiveHtml() {
    const s = this.state;
    const lines = [];
    const next = this.world.regions.find((r) => !s.bossesBeaten.includes(r.id));
    if (next) {
      const b = BOSSES[next.def.boss];
      lines.push(`<b>GOAL</b> Defeat ${b.name} in ${next.def.name} (red dot on the map)`);
    } else lines.push('<b>GOAL</b> You conquered Hell! Keep splatting.');
    for (const q of this.progress.allQuests()) {
      const st = s.quests[q.id];
      if (st && st.state === 'active') lines.push(`<b>QUEST</b> ${this.progress.objectiveText(q)}`);
      if (st && st.state === 'complete') lines.push(`<b>QUEST</b> Return to ${q.giver.name} ✔`);
    }
    lines.push(...this.retention.hudLines());
    return lines.join('<br>');
  }
}

// Phones: go full screen and sideways when the game starts (silently skipped where not allowed, e.g. iPhone Safari)
function goFullscreen() {
  const d = document.documentElement;
  try {
    if (!document.fullscreenElement && d.requestFullscreen) {
      d.requestFullscreen({ navigationUI: 'hide' }).then(() => screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape').catch(() => {})).catch(() => {});
    }
  } catch { /* ignore */ }
}

function loadGfx() {
  const d = { shadows: PERFORMANCE.shadows, res: 1, shake: 1, hitstop: true };
  try { return { ...d, ...(JSON.parse(localStorage.getItem('helldrive-gfx') || 'null') || {}) }; } catch { return d; }
}

function niceName(id) { return id.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase(); }
