// On-screen controls for phones and tablets.
// Left thumb: a joystick that appears wherever you put it (up = gas, down = brake/reverse).
// Right thumb: FIRE (auto-aims at the nearest demon), handbrake, boost, jump, honk.
// You can also put a finger on the 3D view to aim by hand; holding it there fires.
// Each button presses the same key code as the keyboard, so the game code doesn't care.

const DEADZONE = 0.12;
const STICK_RADIUS = 56; // px the knob can travel

export class TouchControls {
  constructor(root, game) {
    this.game = game;
    this.input = game.input;
    this.el = document.createElement('div');
    this.el.className = 'touch-controls hidden';
    this.el.innerHTML = `
      <div class="tc-stick-zone"><div class="tc-stick hidden"><div class="tc-knob"></div></div><div class="tc-stick-hint">DRIVE</div></div>
      <div class="tc-actions">
        <button class="tc-btn tc-fire" data-key="TouchFire">FIRE</button>
        <button class="tc-btn tc-brake" data-key="Space">DRIFT</button>
        <button class="tc-btn tc-honk" data-tap="KeyH">HONK</button>
        <button class="tc-btn tc-boost hidden" data-key="ShiftLeft">BOOST</button>
        <button class="tc-btn tc-jump hidden" data-tap="KeyE">JUMP</button>
      </div>
      <div class="tc-top">
        <button class="tc-small" data-tap="KeyR">🔧</button>
        <button class="tc-small" data-tap="KeyM">🗺️</button>
        <button class="tc-small" data-tap="Escape">⏸</button>
      </div>`;
    root.appendChild(this.el);
    this.stick = this.el.querySelector('.tc-stick');
    this.knob = this.el.querySelector('.tc-knob');
    this.boostBtn = this.el.querySelector('.tc-boost');
    this.jumpBtn = this.el.querySelector('.tc-jump');
    this._stickId = null;
    this._bindStick(this.el.querySelector('.tc-stick-zone'));
    this._bindButtons();
    this._bindPrompt(root);
  }

  _bindStick(zone) {
    const I = this.input;
    const opts = { passive: false };
    let ox = 0, oy = 0;
    zone.addEventListener('touchstart', (e) => {
      e.preventDefault();
      if (this._stickId !== null) return;
      const t = e.changedTouches[0];
      this._stickId = t.identifier;
      ox = t.clientX; oy = t.clientY;
      this.stick.style.left = ox + 'px';
      this.stick.style.top = oy + 'px';
      this.stick.classList.remove('hidden');
      this.knob.style.transform = 'translate(-50%, -50%)';
      I.axis.active = true;
      I.axis.x = I.axis.y = 0;
    }, opts);
    zone.addEventListener('touchmove', (e) => {
      e.preventDefault();
      for (const t of e.changedTouches) {
        if (t.identifier !== this._stickId) continue;
        let dx = t.clientX - ox, dy = t.clientY - oy;
        const d = Math.hypot(dx, dy);
        if (d > STICK_RADIUS) { dx *= STICK_RADIUS / d; dy *= STICK_RADIUS / d; }
        this.knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
        const ax = dx / STICK_RADIUS, ay = -dy / STICK_RADIUS;
        I.axis.x = Math.abs(ax) < DEADZONE ? 0 : ax;
        I.axis.y = Math.abs(ay) < DEADZONE ? 0 : ay;
      }
    }, opts);
    const end = (e) => {
      e.preventDefault();
      for (const t of e.changedTouches) {
        if (t.identifier !== this._stickId) continue;
        this._stickId = null;
        this.stick.classList.add('hidden');
        I.axis.active = false;
        I.axis.x = I.axis.y = 0;
      }
    };
    zone.addEventListener('touchend', end, opts);
    zone.addEventListener('touchcancel', end, opts);
  }

  _bindButtons() {
    const I = this.input;
    const opts = { passive: false };
    this.el.querySelectorAll('[data-key]').forEach((b) => {
      const k = b.dataset.key;
      const down = (e) => { e.preventDefault(); I.press(k); b.classList.add('on'); };
      const up = (e) => { e.preventDefault(); I.release(k); b.classList.remove('on'); };
      b.addEventListener('touchstart', down, opts);
      b.addEventListener('touchend', up, opts);
      b.addEventListener('touchcancel', up, opts);
    });
    this.el.querySelectorAll('[data-tap]').forEach((b) => {
      b.addEventListener('touchstart', (e) => { e.preventDefault(); I.tap(b.dataset.tap); b.classList.add('on'); }, opts);
      const up = (e) => { e.preventDefault(); b.classList.remove('on'); };
      b.addEventListener('touchend', up, opts);
      b.addEventListener('touchcancel', up, opts);
    });
  }

  // Prompts like "[H] Honk to talk" or "Press [T] for a free tow" can be tapped.
  _bindPrompt(root) {
    root.addEventListener('click', (e) => {
      const p = e.target.closest && e.target.closest('.prompt');
      if (!p) return;
      const k = p.querySelector('kbd');
      if (k && /^[A-Z]$/.test(k.textContent.trim())) this.input.tap('Key' + k.textContent.trim());
    });
  }

  // Release everything (e.g. when a menu opens mid-drive)
  reset() {
    const I = this.input;
    for (const k of ['TouchFire', 'Space', 'ShiftLeft']) I.release(k);
    this.el.querySelectorAll('.on').forEach((b) => b.classList.remove('on'));
    this._stickId = null;
    this.stick.classList.add('hidden');
    I.axis.active = false;
    I.axis.x = I.axis.y = 0;
  }

  update(g) {
    const show = g.mode === 'play';
    if (show !== this._shown) {
      this._shown = show;
      this.el.classList.toggle('hidden', !show);
      if (!show) this.reset();
    }
    if (!show) return;
    const st = g.vehicle.stats;
    this.boostBtn.classList.toggle('hidden', !(st.boost > 0));
    this.jumpBtn.classList.toggle('hidden', !(st.jump > 0));
  }
}
