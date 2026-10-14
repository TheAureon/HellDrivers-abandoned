// Keyboard and mouse state.
export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.pressed = new Set();    // keys pressed this frame
    this.mouse = { x: 0, y: 0, nx: 0, ny: 0, down: false, rightDown: false, clicked: false, rightClicked: false, wheel: 0, dragX: 0, dragY: 0 };
    this.mirrorX = false;
    this.canvas = canvas;
    this._rightMoved = 0;

    window.addEventListener('keydown', (e) => {
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
      const k = e.code;
      if (!this.keys.has(k)) this.pressed.add(k);
      this.keys.add(k);
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(k)) e.preventDefault();
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => { this.keys.clear(); this.mouse.down = false; this.mouse.rightDown = false; });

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
