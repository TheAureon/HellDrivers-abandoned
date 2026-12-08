// Reasons to come back: daily challenges with a streak bonus, and badges.
// Kept in its own save slot ("meta") so it survives "Delete Save" and new games.
import { DAILY, BADGES } from '../settings/retention.js';
import { play } from '../core/audio.js';
import { formatNumber } from '../core/util.js';

const KEY = 'helldrive-meta-v1';

function dayString(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
function yesterday() { const d = new Date(); d.setDate(d.getDate() - 1); return dayString(d); }

// Small seeded random so everyone gets the same challenges on the same day
function seeded(str) {
  let h = 1779033703 ^ str.length;
  for (let i = 0; i < str.length; i++) { h = Math.imul(h ^ str.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
  return () => {
    h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

export function newMeta() {
  return {
    daily: null,                // { date, list: [{ id, target, reward, progress, done }], allDone }
    streak: 0, bestStreak: 0, lastAllDone: null,
    badges: {},                 // id -> date earned
    life: { splats: 0, shotKills: 0, bestCombo: 0, bestAir: 0, elites: 0, closeCalls: 0, nests: 0, bosses: 0, wrecks: 0, honks: 0, bestStreak: 0 },
  };
}

export class Retention {
  constructor(game) {
    this.g = game;
    this.meta = newMeta();
    try {
      const d = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (d) this.meta = { ...newMeta(), ...d, life: { ...newMeta().life, ...(d.life || {}) } };
      else this.fresh = true;
    } catch { /* ignore */ }
    this.ensureDaily();
  }

  // First run with this feature: count what the current save already did, so
  // veterans get their badges (paid out on the next thing they do).
  seedFrom(state) {
    if (!this.fresh) return;
    this.fresh = false;
    const L = this.meta.life, st = state.stats;
    L.splats = st.splats || 0; L.bestCombo = st.bestCombo || 0; L.bestAir = st.bestAir || 0;
    L.wrecks = st.wrecks || 0; L.honks = st.honks || 0; L.shotKills = Math.max(0, (st.kills || 0) - (st.splats || 0));
    L.bosses = state.bossesBeaten.length; L.nests = Object.keys(state.nestsDestroyed).length;
    this.save();
  }

  save() { try { localStorage.setItem(KEY, JSON.stringify(this.meta)); } catch { /* ignore */ } }

  // ------------------------------------------------------------ dailies
  ensureDaily() {
    const today = dayString();
    if (this.meta.daily && this.meta.daily.date === today) return false;
    const rnd = seeded('helldrive:' + today);
    const pool = DAILY.templates.slice();
    const list = [];
    while (list.length < DAILY.perDay && pool.length) {
      const t = pool.splice(Math.floor(rnd() * pool.length), 1)[0];
      const steps = Math.round((t.max - t.min) / t.step);
      const target = +(t.min + t.step * Math.floor(rnd() * (steps + 1))).toFixed(2);
      list.push({ id: t.id, target, reward: Math.max(25, Math.round((target * t.reward) / 5) * 5), progress: 0, done: false });
    }
    this.meta.daily = { date: today, list, allDone: false };
    this.save();
    return true;
  }

  // The streak you'd extend today (0 if you missed a day)
  get liveStreak() {
    const m = this.meta;
    return m.lastAllDone === dayString() || m.lastAllDone === yesterday() ? m.streak : 0;
  }

  dailyText(c) {
    const t = DAILY.templates.find((x) => x.id === c.id);
    return t ? t.text(c.target) : c.id;
  }

  // ------------------------------------------------------------ events
  // type: splat | shotKill | combo(n) | air(seconds) | elite | closeCall | scrap(n) | honk | nest | boss | wreck
  event(type, value = 1) {
    const L = this.meta.life;
    switch (type) {
      case 'splat': L.splats++; break;
      case 'shotKill': L.shotKills++; break;
      case 'combo': L.bestCombo = Math.max(L.bestCombo, value); break;
      case 'air': L.bestAir = Math.max(L.bestAir, value); break;
      case 'elite': L.elites++; break;
      case 'closeCall': L.closeCalls++; break;
      case 'nest': L.nests++; break;
      case 'boss': L.bosses++; break;
      case 'wreck': L.wrecks++; break;
      case 'honk': L.honks++; break;
      default: break;
    }
    if (this.ensureDaily()) this.g.hud.toast('New daily challenges are up! (Pause → Dailies & Badges)', 'gold', 4);
    const d = this.meta.daily;
    for (const c of d.list) {
      if (c.done || c.id !== type) continue;
      const t = DAILY.templates.find((x) => x.id === c.id);
      c.progress = t && t.best ? Math.max(c.progress, value) : c.progress + value;
      if (c.progress >= c.target) { c.done = true; this._dailyDone(c); }
    }
    if (!d.allDone && d.list.every((c) => c.done)) this._allDone();
    this._checkBadges();
    this._dirty = true;
  }

  _dailyDone(c) {
    this.grant(c.reward);
    this.g.hud.toast(`☑ Daily done: ${this.dailyText(c)} +${formatNumber(c.reward)} souls`, 'gold', 4);
    play('cashout');
  }

  _allDone() {
    const m = this.meta, today = dayString();
    m.daily.allDone = true;
    m.streak = m.lastAllDone === yesterday() ? m.streak + 1 : m.lastAllDone === today ? m.streak : 1;
    m.lastAllDone = today;
    m.bestStreak = Math.max(m.bestStreak, m.streak);
    m.life.bestStreak = m.bestStreak;
    const mult = 1 + Math.min(m.streak, DAILY.streakCap) * DAILY.streakStep;
    const bonus = Math.round(DAILY.allDoneBonus * mult);
    this.grant(bonus, 24);
    this.g.hud.milestone('DAILIES DONE!', `🔥 ${m.streak}-day streak · +${formatNumber(bonus)} souls`);
    this.g.juice && this.g.juice.slowMo(0.8, 0.35);
    play('milestone');
    this.save();
  }

  _checkBadges() {
    const L = this.meta.life;
    for (const b of BADGES) {
      if (this.meta.badges[b.id] || (L[b.stat] || 0) < b.at) continue;
      this.meta.badges[b.id] = dayString();
      this.grant(b.reward, 10);
      this.g.hud.badge(b.name, b.desc, b.reward);
      play('victory');
      this.save();
    }
  }

  grant(souls, orbs = 8) {
    const g = this.g, v = g.vehicle;
    g.state.souls += souls;
    if (v) g.fx.soulOrbs(v.pos.x, v.pos.y + 4, v.pos.z, orbs);
  }

  // called every few seconds from the game loop
  tick() { if (this._dirty) { this._dirty = false; this.save(); } }

  // ------------------------------------------------------------ UI
  hudLines() {
    this.ensureDaily();
    return this.meta.daily.list.filter((c) => !c.done).map((c) => {
      const p = Number.isInteger(c.target) ? Math.floor(Math.min(c.progress, c.target)) : Math.min(c.progress, c.target).toFixed(1);
      return `<b class="daily">DAILY</b> ${this.dailyText(c)} (${p}/${c.target})`;
    });
  }

  panelHtml() {
    this.ensureDaily();
    const m = this.meta, L = m.life;
    const daily = m.daily.list.map((c) => {
      const pct = Math.min(1, c.progress / c.target) * 100;
      return `<div class="daily-row ${c.done ? 'done' : ''}"><div>${c.done ? '☑' : '☐'} ${this.dailyText(c)} <span class="rw">+${formatNumber(c.reward)}</span></div><div class="bar"><div class="fill" style="width:${pct}%"></div></div></div>`;
    }).join('');
    const mult = 1 + Math.min(Math.max(1, this.liveStreak + (m.daily.allDone ? 0 : 1)), DAILY.streakCap) * DAILY.streakStep;
    const next = Math.round(DAILY.allDoneBonus * mult);
    const badges = BADGES.map((b) => {
      const got = !!m.badges[b.id];
      const prog = Math.min(L[b.stat] || 0, b.at);
      return `<div class="badge ${got ? 'got' : ''}" title="${b.desc}"><div class="bi">${got ? '🏅' : '🔒'}</div><div class="bn">${b.name}</div><div class="bd">${b.desc}</div>${got ? '' : `<div class="bp">${Number.isInteger(b.at) ? Math.floor(prog) : prog.toFixed(1)}/${b.at}</div>`}</div>`;
    }).join('');
    const earned = Object.keys(m.badges).length;
    return `<h2>Today's challenges</h2>
      <div class="streak">🔥 Streak: <b>${this.liveStreak}</b> day${this.liveStreak === 1 ? '' : 's'} · best ${m.bestStreak}
        ${m.daily.allDone ? '<span class="ok"> · all done today, come back tomorrow!</span>' : ` · finish all 3 for <b>+${formatNumber(next)}</b> souls`}</div>
      ${daily}
      <div class="small-note">New challenges every day at midnight. Miss a day and the streak resets.</div>
      <h2 style="margin-top:18px">Badges <small>${earned}/${BADGES.length}</small></h2>
      <div class="badges">${badges}</div>
      <div class="small-note">Badges and streaks are kept even if you delete your save.</div>`;
  }
}
