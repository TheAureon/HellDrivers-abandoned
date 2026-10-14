// Shops: buy & sell parts, buy chassis (car -> tank), repairs, towing, and the Garage.
import { PARTS, CHASSIS, PART_CATEGORIES } from '../data/parts.js';
import { ECONOMY } from '../settings/economy.js';
import { formatNumber } from '../core/util.js';
import { play } from '../core/audio.js';

export function partStatLine(d) {
  const bits = [`${d.mass} kg`, `${d.hp} HP`];
  if (d.weapon) {
    const w = d.weapon;
    bits.push(`${w.damage}${w.pellets ? '×' + w.pellets : ''} dmg`, `${w.rate}/s`);
    if (w.splash) bits.push('splash');
    if (w.chains) bits.push(`chains ${w.chains}`);
  }
  if (d.melee) bits.push(`ram ×${d.melee}`);
  if (d.sawDps) bits.push(`grinds ${d.sawDps}/s`);
  if (d.stats) {
    const s = d.stats;
    if (s.power) bits.push(`+${s.power} hp engine`);
    if (s.heatResist) bits.push('heat resist');
    if (s.buoyancy) bits.push(`floats ${s.buoyancy} kg`);
    if (s.hover) bits.push(`lifts ${s.hover} kg`);
    if (s.boost) bits.push('boost');
    if (s.jump) bits.push('jump');
    if (s.iceGrip) bits.push('ice grip');
    if (s.clarity) bits.push('no mirror flips');
    if (s.magnet) bits.push('scrap magnet');
    if (s.soulBonus) bits.push(`+${s.soulBonus * 100}% souls`);
  }
  return bits.join(' · ');
}

export class Shop {
  constructor(root, game) {
    this.game = game;
    this.el = document.createElement('div');
    this.el.className = 'screen dim hidden';
    root.appendChild(this.el);
    this.open = false;
    this.tab = 'buy';
  }

  show(npc) {
    this.npc = npc;
    this.open = true;
    this.line = npc.lines[Math.floor(Math.random() * npc.lines.length)];
    this.el.classList.remove('hidden');
    this.render();
  }

  hide() { this.open = false; this.el.classList.add('hidden'); }

  render() {
    const g = this.game, s = g.state, n = this.npc;
    const tabs = [['buy', 'Buy Parts'], ['chassis', 'Chassis'], ['sell', 'Sell'], ['garage', '🔧 Garage'], ['repair', 'Repair'], ['tow', 'Tow Truck']];
    this.el.innerHTML = `<div class="panel shop">
      <div class="shop-head"><div class="keeper" style="background:${n.keeper.color}"></div>
        <div><h2>${n.name}</h2><div class="line">${n.keeper.name}: "${this.line}"</div></div>
        <div class="wallet">💀 ${formatNumber(s.souls)}<br>⚙️ ${formatNumber(s.scrap)}</div></div>
      <div class="tabs">${tabs.map(([id, label]) => `<button class="${this.tab === id ? 'active' : ''}" data-tab="${id}">${label}</button>`).join('')}
        <button data-a="leave" style="margin-left:auto">Drive Away (Esc)</button></div>
      <div class="shop-body">${this['_' + this.tab]()}</div></div>`;
    this.el.querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', () => {
      play('click');
      if (b.dataset.tab === 'garage') { g.openBuilder(); return; }
      this.tab = b.dataset.tab; this.render();
    }));
    this.el.querySelector('[data-a=leave]').onclick = () => g.closeShop();
    this.el.querySelectorAll('[data-buy]').forEach((b) => b.addEventListener('click', () => this.buy(b.dataset.buy)));
    this.el.querySelectorAll('[data-sell]').forEach((b) => b.addEventListener('click', () => this.sell(b.dataset.sell)));
    this.el.querySelectorAll('[data-chassis]').forEach((b) => b.addEventListener('click', () => this.buyChassis(b.dataset.chassis)));
    this.el.querySelectorAll('[data-service]').forEach((b) => b.addEventListener('click', () => this.service(b.dataset.service, b.dataset.arg)));
  }

  _buy() {
    const g = this.game, s = g.state;
    return PART_CATEGORIES.map((cat) => {
      const items = Object.values(PARTS).filter((p) => p.category === cat.id);
      return `<div class="cat-title">${cat.name}</div><div class="cards">${items.map((p) => {
        const unlocked = g.progress.partUnlocked(p.id);
        const owned = s.inventory[p.id] || 0;
        const onCar = g.vehicle.bp.parts.filter((x) => x.id === p.id).length;
        return `<div class="card ${unlocked ? '' : 'locked'}"><div class="cname">${unlocked ? p.name : '??? ' + p.name}</div>
          <div class="cdesc">${unlocked ? p.desc : '🔒 ' + g.progress.unlockSource(p.unlock)}</div>
          <div class="cstats">${partStatLine(p)}</div>
          <div class="crow"><span class="price">💀 ${formatNumber(p.price)}</span><span class="owned">${owned} spare · ${onCar} on car</span>
          <button class="small" data-buy="${p.id}" ${unlocked && s.souls >= p.price ? '' : 'disabled'}>Buy</button></div></div>`;
      }).join('')}</div>`;
    }).join('') + '<p style="opacity:.7;font-size:13px">Bought parts go in your trunk. Bolt them on in the 🔧 Garage tab.</p>';
  }

  _chassis() {
    const g = this.game, s = g.state;
    const list = Object.values(CHASSIS);
    return `<p>Your vehicle's base. This is the <b>car-to-tank</b> upgrade path. Bigger chassis = more HP and more room for parts, but heavier. Switch chassis in the Garage.</p>
      <div class="chassis-path">${list.map((c, i) => {
        const unlocked = g.progress.chassisUnlocked(c.id);
        const owned = c.id === 'rustbucket' || (s.inventory['chassis:' + c.id] || 0) > 0;
        return `${i ? '<div class="arrow">➜</div>' : ''}<div class="card ${unlocked ? '' : 'locked'}">
          <div class="cname">${c.name}</div><div class="cdesc">${unlocked ? c.desc : '🔒 ' + g.progress.unlockSource(c.unlock)}</div>
          <div class="cstats">${c.kind.toUpperCase()} · ${c.hp} HP · ${c.mass} kg · ${c.power} hp · ${c.maxParts} parts${c.tracks ? ' · TRACKS' : ''}</div>
          <div class="crow"><span class="price">${owned ? 'OWNED' : '💀 ' + formatNumber(c.price)}</span>
          ${owned ? '' : `<button class="small" data-chassis="${c.id}" ${unlocked && s.souls >= c.price ? '' : 'disabled'}>Buy</button>`}</div></div>`;
      }).join('')}</div>`;
  }

  _sell() {
    const s = this.game.state;
    const rows = Object.entries(s.inventory).filter(([id, n]) => n > 0 && PARTS[id]);
    if (!rows.length) return '<p>Your trunk is empty. (Parts bolted to your car must be removed in the Garage before selling.)</p>';
    return rows.map(([id, n]) => {
      const p = PARTS[id];
      const val = Math.floor(p.price * ECONOMY.sellBackRatio);
      return `<div class="list-row"><span><b>${p.name}</b> ×${n}</span><span>💀 ${formatNumber(val)} each <button class="small" data-sell="${id}">Sell one</button></span></div>`;
    }).join('');
  }

  repairQuote() {
    const v = this.game.vehicle, bp = v.bp;
    let cost = (bp.chassis.hp - bp.chassisHp) * ECONOMY.shopRepairCostPerHp;
    for (const p of bp.parts) {
      const d = PARTS[p.id];
      if (p.missing) cost += d.price * ECONOMY.shopRebuildCostRatio;
      else cost += (d.hp - p.hp) * ECONOMY.shopRepairCostPerHp;
    }
    return Math.ceil(cost);
  }

  _repair() {
    const s = this.game.state;
    const cost = this.repairQuote();
    return `<div class="service"><div><b>Full repair</b><div class="sdesc">Fixes the chassis and rebuilds every missing part. Instantly. Through the window.</div></div>
        <button data-service="repair" ${cost > 0 && s.souls >= cost ? '' : 'disabled'}>${cost > 0 ? '💀 ' + formatNumber(cost) : 'Nothing to fix'}</button></div>
      <div class="service"><div><b>Buy 10 scrap</b><div class="sdesc">For repairing on the road (press R). Scrap also drops from broken parts and big demons.</div></div>
        <button data-service="scrap" ${s.souls >= 30 ? '' : 'disabled'}>💀 30</button></div>`;
  }

  _tow() {
    const g = this.game, s = g.state;
    const others = g.npcs.list.filter((n) => n.kind === 'shop' && n.id !== this.npc.id && s.visitedShops.includes(n.id));
    if (!others.length) return '<p>The tow truck can take you to any shop you have visited before. Visit more shops first!</p>';
    return `<p>Get towed to another shop you've visited. You stay in the car, obviously.</p>` + others.map((n) => `<div class="service"><div><b>${n.name}</b><div class="sdesc">${n.region.def.name}</div></div>
      <button data-service="tow" data-arg="${n.id}" ${s.souls >= ECONOMY.towCost ? '' : 'disabled'}>💀 ${ECONOMY.towCost}</button></div>`).join('');
  }

  _garage() { return ''; }

  buy(id) {
    const s = this.game.state, p = PARTS[id];
    if (s.souls < p.price) { play('error'); return; }
    s.souls -= p.price;
    s.inventory[id] = (s.inventory[id] || 0) + 1;
    play('buy');
    this.render();
  }

  sell(id) {
    const s = this.game.state, p = PARTS[id];
    if (!(s.inventory[id] > 0)) return;
    s.inventory[id]--;
    s.souls += Math.floor(p.price * ECONOMY.sellBackRatio);
    play('coin');
    this.render();
  }

  buyChassis(id) {
    const s = this.game.state, c = CHASSIS[id];
    if (s.souls < c.price) { play('error'); return; }
    s.souls -= c.price;
    s.inventory['chassis:' + id] = 1;
    play('buy');
    this.game.hud.toast(`You bought the ${c.name}! Switch to it in the 🔧 Garage.`, 'gold');
    this.render();
  }

  service(kind, arg) {
    const g = this.game, s = g.state;
    if (kind === 'repair') {
      const cost = this.repairQuote();
      if (s.souls < cost) { play('error'); return; }
      s.souls -= cost;
      g.vehicle.fullRepair();
      play('wrench');
      g.hud.toast('Good as new. Well. Good as before.', 'gold');
    } else if (kind === 'scrap') {
      if (s.souls < 30) return;
      s.souls -= 30; s.scrap += 10; play('coin');
    } else if (kind === 'tow') {
      if (s.souls < ECONOMY.towCost) return;
      s.souls -= ECONOMY.towCost;
      g.towTo(arg);
      return;
    }
    this.render();
  }
}
