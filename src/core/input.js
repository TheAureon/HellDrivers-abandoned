// Keyboard, mouse and touch state.
// On touch screens a finger on the 3D view acts like the mouse: hold to aim and fire,
// tap to click, long-press to right-click, drag to spin (garage) and pinch to zoom.
// The on-screen buttons in ui/touch.js press "virtual keys" with the same key codes.
import { IS_TOUCH } from './device.js';

const LONG_PRESS = 0.5; // seconds
const TAP_MOVE = 12;    // pixels a finger may move and still count as a tap

export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.pressed = new Set();    // keys pressed this frame
    this.mouse = { x: 0, y: 0, nx: 0, ny: 0, down: false, rightDown: false, clicked: false, rightClicked: false, wheel: 0, dragX: 0, dragY: 0 };
    this.mirrorX = false;
    this.canvas = canvas;
    this._rightMoved = 0;
    this.axis = { x: 0, y: 0, active: false }; // on-screen joystick
    this.aimTouch = false;                      // a finger is aiming on the 3D view
    this._touch = null;
    this._pinch = null;
    if (IS_TOUCH) { this.mouse.x = innerWidth / 2; this.mouse.y = innerHeight * 0.45; this._updateNdc(); }
    this._initTouch(canvas);

    window.addEventListener('keydown', (e) => {
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
      const k = e.code;
      if (!this.keys.has(k)) this.pressed.add(k);
      this.keys.add(k);
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(k)) e.preventDefault();
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => { this.keys.clear(); this.mouse.down = false; this.mouse.rightDown = false; this.axis.x = this.axis.y = 0; this.axis.active = false; });

    window.addEventListener('mousemove', (e) => {
      this.mouse.x = e.clientX;
      this.mouse.y = e.clientY;
      if (this.mouse.rightDown) {
        this.mouse.dragX += e.movementX;
        this.mouse.dragY += e.movementY;
        this._rightMoved += Math.abs(e.movementX) + Math.abs(e.movementY);
      }
      this._updateNdc();
    });
    canvas.addEventListener('mousedown', (e) => {
      if (e.button === 0) { this.mouse.down = true; this.mouse.clicked = true; }
      if (e.button === 2) { this.mouse.rightDown = true; this._rightMoved = 0; }
      if (e.button === 1) { this.pressed.add('MouseMiddle'); e.preventDefault(); }
    });
    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) this.mouse.down = false;
      if (e.button === 2) {
        if (this.mouse.rightDown && this._rightMoved < 6) this.mouse.rightClicked = true;
        this.mouse.rightDown = false;
      }
    });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    canvas.addEventListener('wheel', (e) => { this.mouse.wheel += Math.sign(e.deltaY); e.preventDefault(); }, { passive: false });
  }

  _initTouch(canvas) {
    const opts = { passive: false };
    const pinchDist = (t) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
    canvas.addEventListener('touchstart', (e) => {
      e.preventDefault();
      const tt = e.targetTouches;
      if (tt.length >= 2) {
        // second finger: pinch zoom, and stop treating the first one as aim/tap
        this._pinch = pinchDist(tt);
        if (this._touch) this._touch.moved = 99;
        this.mouse.down = false;
        this.aimTouch = false;
        return;
      }
      const t = e.changedTouches[0];
      this._touch = { id: t.identifier, x: t.clientX, y: t.clientY, moved: 0, start: performance.now(), long: false };
      this.mouse.x = t.clientX;
      this.mouse.y = t.clientY;
      this._updateNdc();
      this.mouse.down = true;
      this.aimTouch = true;
    }, opts);
    canvas.addEventListener('touchmove', (e) => {
      e.preventDefault();
      const tt = e.targetTouches;
      if (tt.length >= 2 && this._pinch) {
        const d = pinchDist(tt);
        this.mouse.wheel += (this._pinch - d) / 30;
        this._pinch = d;
        return;
      }
      if (!this._touch) return;
      for (const t of e.changedTouches) {
        if (t.identifier !== this._touch.id) continue;
        const dx = t.clientX - this._touch.x, dy = t.clientY - this._touch.y;
        this._touch.x = t.clientX;
        this._touch.y = t.clientY;
        this._touch.moved += Math.abs(dx) + Math.abs(dy);
        this.mouse.x = t.clientX;
        this.mouse.y = t.clientY;
        this.mouse.dragX += dx;
        this.mouse.dragY += dy;
        this._updateNdc();
      }
    }, opts);
    const end = (e) => {
      e.preventDefault();
      if (e.targetTouches.length < 2) this._pinch = null;
      if (!this._touch) return;
      for (const t of e.changedTouches) {
        if (t.identifier !== this._touch.id) continue;
        const quick = performance.now() - this._touch.start < LONG_PRESS * 1000;
        if (this._touch.moved < TAP_MOVE && quick && e.type === 'touchend') this.mouse.clicked = true;
        this._touch = null;
        this.mouse.down = false;
        this.aimTouch = false;
      }
    };
    canvas.addEventListener('touchend', end, opts);
    canvas.addEventListener('touchcancel', end, opts);
  }

  // call at the start of each frame: a finger held still turns into a right-click
  beginFrame() {
    const t = this._touch;
    if (t && !t.long && t.moved < TAP_MOVE && performance.now() - t.start > LONG_PRESS * 1000) {
      t.long = true;
      t.moved = 99; // so letting go isn't also a tap
      this.mouse.rightClicked = true;
    }
  }

  // on-screen buttons
  press(code) { if (!this.keys.has(code)) this.pressed.add(code); this.keys.add(code); }
  release(code) { this.keys.delete(code); }
  tap(code) { this.pressed.add(code); }

  setAim(x, y) { this.mouse.x = x; this.mouse.y = y; this._updateNdc(); }

  _updateNdc() {
    const r = this.canvas.getBoundingClientRect();
    let nx = ((this.mouse.x - r.left) / r.width) * 2 - 1;
    if (this.mirrorX) nx = -nx;
    this.mouse.nx = nx;
    this.mouse.ny = -((this.mouse.y - r.top) / r.height) * 2 + 1;
  }

  setMirror(m) { this.mirrorX = m; this._updateNdc(); }

  down(...codes) { return codes.some((c) => this.keys.has(c)); }
  hit(...codes) { return codes.some((c) => this.pressed.has(c)); }

  endFrame() {
    this.pressed.clear();
    this.mouse.clicked = false;
    this.mouse.rightClicked = false;
    this.mouse.wheel = 0;
    this.mouse.dragX = 0;
    this.mouse.dragY = 0;
  }
}
