// Conversations. You answer by honking: once for the first option, twice for the second.
// (You can also click the options or press 1 / 2.)
import { play } from '../core/audio.js';

export class Dialogue {
  constructor(root) {
    this.el = document.createElement('div');
    this.el.className = 'panel dialogue hidden';
    root.appendChild(this.el);
    this.open = false;
    this.honks = 0;
    this.honkTimer = 0;
  }

  // options: [{label, action}] (max 2 via honks)
  show(who, text, options = [{ label: 'OK', action: null }]) {
    this.open = true;
    this.options = options;
    this.honks = 0;
    this.honkTimer = 0;
    this.full = text;
    this.shown = 0;
    const honkLabel = (i) => (i === 0 ? 'Honk once' : 'Honk twice');
    this.el.innerHTML = `<div class="honkmeter"></div><div class="who">${who}</div><div class="what"></div>
      <div class="opts">${options.map((o, i) => `<button data-i="${i}">${i < 2 ? `<kbd>${honkLabel(i)}</kbd> ` : ''}${o.label}</button>`).join('')}</div>`;
    this.el.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => this.choose(parseInt(b.dataset.i, 10))));
    this.what = this.el.querySelector('.what');
    this.meter = this.el.querySelector('.honkmeter');
    this.el.classList.remove('hidden');
  }

  close() {
    this.open = false;
    this.el.classList.add('hidden');
  }

  honk() {
    this.shown = this.full.length;
    this.honks++;
    this.honkTimer = 0.75;
    this.meter.textContent = 'HONK! '.repeat(this.honks);
  }

  choose(i) {
    const o = this.options[i];
    if (!o) return;
    play('click');
    this.close();
    o.action && o.action();
  }

  update(dt, input) {
    if (!this.open) return;
    if (this.shown < this.full.length) {
      this.shown = Math.min(this.full.length, this.shown + dt * 70);
      this.what.textContent = this.full.slice(0, Math.floor(this.shown));
    } else this.what.textContent = this.full;
    if (this.honkTimer > 0) {
      this.honkTimer -= dt;
      if (this.honkTimer <= 0) {
        const n = Math.min(this.honks, this.options.length);
        this.honks = 0;
        this.meter.textContent = '';
        if (n > 0) this.choose(n - 1);
      }
    }
    if (input.hit('Digit1', 'Numpad1', 'Enter')) this.choose(0);
    if (input.hit('Digit2', 'Numpad2')) this.choose(1);
    if (input.hit('Escape')) this.choose(this.options.length - 1);
  }
}
