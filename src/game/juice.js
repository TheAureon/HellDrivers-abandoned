// Game feel ("juice"): hit-stop, slow motion and full-screen flashes.
// Everything here is cosmetic. The amounts live in src/settings/juice.js and
// players can tone it down under Settings (screen shake, hit-stop).
import { JUICE } from '../settings/juice.js';

export class Juice {
  constructor(uiRoot, gfx) {
    this.gfx = gfx;
    this.freezeT = 0;     // hit-stop: time (real seconds) left frozen
    this.freezeScale = 0;
    this.slowT = 0;       // slow motion: time left, total, strength
    this.slowMax = 0;
    this.slowScale = 1;
    this.cooldown = 0;    // stops machine-gun kills turning into a stutter
    this.overlay = document.createElement('div');
    this.overlay.className = 'screen-flash';
    uiRoot.appendChild(this.overlay);
    this.flashA = 0;
  }

  get enabled() { return this.gfx.hitstop !== false; }

  // Freeze the action for a few frames. Bigger hits win over smaller ones.
  hitStop(dur, scale = JUICE.hitStopScale) {
    if (!this.enabled) return;
    if (this.cooldown > 0 && dur < this.freezeT + 0.04) return;
    this.freezeT = Math.max(this.freezeT, Math.min(dur, JUICE.maxHitStop));
    this.freezeScale = scale;
    this.cooldown = JUICE.hitStopCooldown;
  }

  // Slow motion that eases back to normal speed.
  slowMo(dur, scale = 0.3) {
    if (!this.enabled) return;
    if (this.slowT > 0 && scale > this.slowScale) return;
    this.slowT = this.slowMax = dur;
    this.slowScale = scale;
  }

  flash(color = '#ffffff', alpha = 0.5) {
    this.overlay.style.background = color;
    this.flashA = Math.max(this.flashA, alpha);
  }

  // Returns how fast game time should run this frame (1 = normal).
  scale(dt) {
    this.cooldown = Math.max(0, this.cooldown - dt);
    let s = 1;
    if (this.freezeT > 0) { this.freezeT -= dt; s = this.freezeScale; }
    if (this.slowT > 0) {
      this.slowT -= dt;
      const t = Math.max(0, this.slowT / this.slowMax); // 1 -> 0
      // hold the slow-down, then ease out over the last 40%
      const k = t > 0.4 ? 1 : t / 0.4;
      s = Math.min(s, 1 - (1 - this.slowScale) * k * k);
    }
    this.flashA = Math.max(0, this.flashA - dt * 3.5);
    this.overlay.style.opacity = this.flashA.toFixed(3);
    return s;
  }

  reset() { this.freezeT = 0; this.slowT = 0; this.flashA = 0; this.overlay.style.opacity = '0'; }
}
