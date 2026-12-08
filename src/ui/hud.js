// The heads-up display: money, health, speed, minimap, prompts and messages.
import { formatNumber, clamp } from '../core/util.js';

const h = (tag, cls, html = '') => { const e = document.createElement(tag); if (cls) e.className = cls; e.innerHTML = html; return e; };

export class HUD {
  constructor(root) {
    this.root = h('div', 'hud hidden');
    root.appendChild(this.root);
    this.root.innerHTML = `
      <div class="vignette"></div>
      <div class="hud-tl">
        <div class="money"><span class="ico">💀</span><span class="souls">0</span><small>souls</small></div>
        <div class="money"><span class="ico">⚙️</span><span class="scrap">0</span><small>scrap</small></div>
        <div class="region-name"></div>
      </div>
      <div class="objective"></div>
      <div class="boss-bar hidden"><div class="bname"></div><div class="btitle"></div><div class="bar"><div class="fill"></div></div></div>
      <div class="hud-bl">
        <div class="speed"><b>0</b><span>km/h</span></div>
        <div class="bar hp"><label>CHASSIS</label><div class="fill"></div></div>
        <div class="bar partsbar"><label>PARTS</label><div class="fill"></div></div>
        <div class="bar boost hidden"><label>BOOST</label><div class="fill"></div></div>
        <div class="statuses"></div>
      </div>
      <div class="keyhints"><kbd>H</kbd> honk/talk · <kbd>R</kbd> repair · <kbd>M</kbd> map · <kbd>Esc</kbd> pause</div>
      <canvas class="minimap" width="190" height="190"></canvas>
      <div class="crosshair"></div>
      <div class="prompt"></div>
      <div class="combo hidden"><div class="ctext"></div><div class="ctimer"><div></div></div></div>
      <div class="milestone hidden"></div>
      <div class="badge-pop hidden"></div>
      <div class="repairing hidden">🔧 REPAIRING 🔧<small>The driver leans out the window with a wrench. (This does NOT count as getting out.)</small></div>
      <div class="subtitle hidden"></div>
      <div class="banner hidden"></div>
      <div class="toasts"></div>`;
    const q = (s) => this.root.querySelector(s);
    this.el = {
      souls: q('.souls'), scrap: q('.scrap'), region: q('.region-name'), objective: q('.objective'),
      boss: q('.boss-bar'), bname: q('.bname'), btitle: q('.btitle'), bfill: q('.boss-bar .fill'),
      speed: q('.speed b'), hp: q('.hp .fill'), parts: q('.partsbar .fill'), boostBar: q('.boost'), boost: q('.boost .fill'),
      statuses: q('.statuses'), minimap: q('.minimap'), crosshair: q('.crosshair'), prompt: q('.prompt'), combo: q('.combo'),
      repairing: q('.repairing'), subtitle: q('.subtitle'), banner: q('.banner'), toasts: q('.toasts'), vignette: q('.vignette'),
    };
    this.mm = this.el.minimap.getContext('2d');
    this.subT = 0;
    this.bannerT = 0;
    this.comboT = 0;
    this.hurt = 0;
    this._last = {};
    this.shown = { souls: null, scrap: null }; // what the counters show (they count up)
    this.el.ctext = q('.combo .ctext');
    this.el.ctimer = q('.combo .ctimer div');
    this.el.milestone = q('.milestone');
    this.comboMax = 1.6;
    this.milestoneT = 0;
    this.el.badgePop = q('.badge-pop');
    this.badgeQ = [];
    this.badgeT = 0;
  }

  // Achievement-style card that slides in; several queue up one after another
  badge(name, desc, reward) { this.badgeQ.push({ name, desc, reward }); }

  _nextBadge() {
    const b = this.badgeQ.shift();
    const el = this.el.badgePop;
    el.innerHTML = `<div class="bi">🏅</div><div><div class="bl">BADGE UNLOCKED</div><div class="bn">${b.name}</div><div class="bd">${b.desc} · <b>+${formatNumber(b.reward)} souls</b></div></div>`;
    el.classList.remove('hidden');
    this._bump(el, 'show');
    this.badgeT = 3.2;
  }

  // Elite bounty: the number spins like a slot machine, then lands
  bountyRoll(final, jackpot) {
    const m = this.el.milestone;
    m.classList.remove('hidden');
    this._bump(m, 'show');
    this.milestoneT = 2.4;
    if (this.bannerT > 0.5) this.bannerT = 0.5;
    const start = performance.now();
    clearInterval(this._rollI);
    this._rollI = setInterval(() => {
      const t = (performance.now() - start) / 900;
      if (t >= 1) {
        clearInterval(this._rollI);
        m.innerHTML = `${jackpot ? 'JACKPOT!' : 'BOUNTY!'}<small>+${formatNumber(final)} souls</small>`;
        this._bump(m, 'land');
        return;
      }
      m.innerHTML = `BOUNTY…<small>+${formatNumber(Math.round(Math.random() * final * 2 + 10))} souls</small>`;
    }, 60);
  }

  // restart a CSS animation class on an element
  _bump(el, cls) { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); }

  // Crosshair feedback: a tick when you hit, a red X when you kill
  hitmarker(kill = false) {
    const c = this.el.crosshair;
    this._bump(c, kill ? 'kill' : 'hit');
    clearTimeout(this._hmT);
    this._hmT = setTimeout(() => c.classList.remove('hit', 'kill'), kill ? 260 : 110);
  }

  // A big centered word for combo milestones etc.
  milestone(word, sub = '') {
    const m = this.el.milestone;
    m.innerHTML = `${word}${sub ? `<small>${sub}</small>` : ''}`;
    m.classList.remove('hidden');
    this._bump(m, 'show');
    this.milestoneT = 1.8;
    if (this.bannerT > 0.5) this.bannerT = 0.5; // they share the top of the screen
  }

  pulseSouls() { this._bump(this.el.souls.parentElement, 'pop'); }

  show(v) { this.root.classList.toggle('hidden', !v); }

  set(key, val, fn) {
    if (this._last[key] === val) return;
    this._last[key] = val;
    fn(val);
  }

  toast(text, cls = '', time = 3.5) {
    const t = h('div', 'toast ' + cls, text);
    this.el.toasts.appendChild(t);
    while (this.el.toasts.children.length > 5) this.el.toasts.firstChild.remove();
    setTimeout(() => { t.style.transition = 'opacity 0.4s'; t.style.opacity = '0'; setTimeout(() => t.remove(), 400); }, time * 1000);
  }

  subtitle(who, text, time = 5) {
    this.el.subtitle.innerHTML = who ? `<b>${who}:</b> ${text}` : text;
    this.el.subtitle.classList.remove('hidden');
    this.subT = time;
  }

  banner(name, tag, needsHtml = '', time = 5.5) {
    this.el.banner.innerHTML = `<div class="name">${name}</div><div class="tag">${tag}</div>${needsHtml ? `<div class="needs">${needsHtml}</div>` : ''}`;
    this.el.banner.classList.remove('hidden');
    this.el.banner.style.opacity = '1';
    this.bannerT = time;
  }

  // window = seconds until the combo runs out (drawn as a draining bar)
  combo(n, label, window = 1.6, bonusPct = 0) {
    const c = this.el.combo;
    this.el.ctext.innerHTML = `${label} x${n}!<small>${bonusPct > 0 ? `+${bonusPct}% souls` : 'combo bonus'}</small>`;
    c.classList.remove('hidden');
    // hotter colours the longer it goes
    c.dataset.heat = n >= 25 ? '4' : n >= 15 ? '3' : n >= 10 ? '2' : n >= 5 ? '1' : '0';
    c.style.setProperty('--cs', String(1 + Math.min(n, 30) * 0.025));
    this._bump(c, 'pop');
    this.comboT = this.comboMax = window;
  }

  // Combo ended: show what it was worth for a moment
  comboEnd(n, souls) {
    const c = this.el.combo;
    this.el.ctext.innerHTML = `x${n} COMBO<small>+${formatNumber(souls)} souls banked</small>`;
    c.classList.remove('hidden');
    this._bump(c, 'cashout');
    this.comboT = this.comboMax = 1.3;
  }

  bossBar(b) {
    if (!b) { this.el.boss.classList.add('hidden'); return; }
    this.el.boss.classList.remove('hidden');
    this.set('bname', b.def.name, (v) => (this.el.bname.textContent = v));
    this.set('btitle', b.def.title, (v) => (this.el.btitle.textContent = v));
    this.el.bfill.style.width = `${(b.hp / b.maxHp) * 100}%`;
  }

  hurtFlash(amount) { this.hurt = Math.min(1, this.hurt + amount / 40); }

  update(dt, g) {
    const s = g.state, v = g.vehicle;
    // counters roll up to the real value instead of jumping (and jump straight down when spending)
    for (const k of ['souls', 'scrap']) {
      const real = Math.floor(s[k]);
      let shown = this.shown[k];
      if (shown === null || real < shown) shown = real;
      else if (shown < real) {
        shown = Math.min(real, shown + Math.max(1, (real - shown) * Math.min(1, dt * 8)));
        if (Math.floor(shown) === real) this._bump(this.el[k].parentElement, 'pop');
      }
      this.shown[k] = shown;
      this.set(k, Math.floor(shown), (x) => (this.el[k].textContent = formatNumber(x)));
    }
    this.set('region', g.currentRegion ? g.currentRegion.def.name : '', (x) => (this.el.region.textContent = x));
    this.set('speed', Math.round(v.speed * 3.6), (x) => (this.el.speed.textContent = x));
    const ch = v.bp.chassis;
    this.el.hp.style.width = `${clamp(v.bp.chassisHp / ch.hp, 0, 1) * 100}%`;
    const total = v.bp.parts.length || 1;
    const present = v.bp.parts.filter((p) => !p.missing).length;
    this.el.parts.style.width = `${(v.bp.parts.length ? present / total : 1) * 100}%`;
    this.el.boostBar.classList.toggle('hidden', !(v.stats.boost > 0));
    this.el.boost.style.width = `${v.boostTank * 100}%`;
    this.set('statuses', g.statusList().map((x) => `${x.cls}|${x.text}`).join(','), () => {
      this.el.statuses.innerHTML = g.statusList().map((x) => `<span class="status ${x.cls}">${x.text}</span>`).join('');
    });
    this.set('objective', g.objectiveHtml(), (x) => (this.el.objective.innerHTML = x));
    this.set('prompt', g.promptHtml || '', (x) => (this.el.prompt.innerHTML = x));
    this.el.repairing.classList.toggle('hidden', !g.repairing);

    const ms = g.input.mouse;
    this.el.crosshair.style.left = ms.x + 'px';
    this.el.crosshair.style.top = ms.y + 'px';
    this.el.crosshair.classList.toggle('target', !!g.aim.target);

    if (this.subT > 0) { this.subT -= dt; if (this.subT <= 0) this.el.subtitle.classList.add('hidden'); }
    if (this.bannerT > 0) {
      this.bannerT -= dt;
      if (this.bannerT < 0.8) this.el.banner.style.opacity = String(Math.max(0, this.bannerT / 0.8));
      if (this.bannerT <= 0) this.el.banner.classList.add('hidden');
    }
    if (this.comboT > 0) {
      this.comboT -= dt;
      this.el.ctimer.style.transform = `scaleX(${Math.max(0, this.comboT / this.comboMax).toFixed(3)})`;
      if (this.comboT <= 0) this.el.combo.classList.add('hidden');
    }
    if (this.badgeT > 0) { this.badgeT -= dt; if (this.badgeT <= 0) this.el.badgePop.classList.add('hidden'); }
    else if (this.badgeQ.length) this._nextBadge();
    if (this.milestoneT > 0) { this.milestoneT -= dt; if (this.milestoneT <= 0) this.el.milestone.classList.add('hidden'); }
    this.hurt = Math.max(0, this.hurt - dt * 2);
    const low = v.bp.chassisHp / ch.hp < 0.25 ? 0.35 + Math.sin(performance.now() / 150) * 0.15 : 0;
    this.el.vignette.style.boxShadow = `inset 0 0 160px 40px rgba(255, 0, 0, ${Math.max(this.hurt * 0.6, low)})`;
  }

  drawMinimap(g) {
    const ctx = this.mm, W = 190, R = 95;
    const img = g.mapImage;
    const v = g.vehicle;
    const sp = g.world.terrain.sp;
    const zoom = 1.6; // pixels per sample
    ctx.save();
    ctx.clearRect(0, 0, W, W);
    ctx.beginPath(); ctx.arc(R, R, R, 0, Math.PI * 2); ctx.clip();
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, W);
    ctx.translate(R, R);
    ctx.rotate(Math.PI + v.yaw);
    ctx.scale(zoom, zoom);
    ctx.translate(-v.pos.x / sp, -v.pos.z / sp);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(img, 0, 0);
    const dot = (x, z, color, r) => { ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x / sp, z / sp, r, 0, Math.PI * 2); ctx.fill(); };
    for (const d of g.demons.list) dot(d.x, d.z, d.elite ? '#ffd040' : '#ff3030', d.elite ? 2.6 : 1.2);
    for (const p of g.scrap.piles) dot(p.x, p.z, '#ffd040', 1);
    for (const n of g.nests.list) if (n.alive) dot(n.x, n.z, '#ff2a90', 3);
    for (const n of g.npcs.list) {
      if (n.kind === 'shop') dot(n.x, n.z, '#40ff60', 3.2);
      else if (n.kind === 'quest' && g.progress.questStatus(n.id) !== 'claimed') dot(n.x, n.z, '#ffd040', 2.8);
    }
    for (const r of g.world.regions) if (!s(g, r)) dot(r.arena.x, r.arena.z, '#ff0000', 4);
    if (g.bosses.active) dot(g.bosses.active.x, g.bosses.active.z, '#ffffff', 4);
    ctx.restore();
    // player arrow (always pointing up)
    ctx.fillStyle = '#fff';
    ctx.strokeStyle = '#000';
    ctx.beginPath(); ctx.moveTo(R, R - 8); ctx.lineTo(R + 6, R + 6); ctx.lineTo(R, R + 3); ctx.lineTo(R - 6, R + 6); ctx.closePath(); ctx.fill(); ctx.stroke();
  }
}

function s(g, r) { return g.state.bossesBeaten.includes(r.id) || !g.progress.isUnlocked(r); }
