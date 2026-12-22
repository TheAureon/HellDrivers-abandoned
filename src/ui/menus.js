// Title screen, pause menu, how-to-play, settings, wrecked and victory screens.
import { audioSettings, applyVolumes, play } from '../core/audio.js';
import { formatNumber } from '../core/util.js';
import { IS_TOUCH } from '../core/device.js';

const TOUCH_CONTROLS = `
<table class="controls-table">
<tr><td>Left thumb</td><td>Drive: put your thumb down anywhere on the left and push (up = gas, down = reverse)</td></tr>
<tr><td><b>FIRE</b> (hold)</td><td>Shoot. Auto-aims at the closest demon in view</td></tr>
<tr><td>Finger on the screen</td><td>Aim by hand. Holding it there fires too</td></tr>
<tr><td><b>DRIFT</b></td><td>Handbrake / drift (also shakes off leeches)</td></tr>
<tr><td><b>BOOST</b> / <b>JUMP</b></td><td>Show up once you bolt on Rocket Boosters / Jump Jets</td></tr>
<tr><td><b>HONK</b></td><td>HONK. Also how you talk to people</td></tr>
<tr><td>🔧 🗺️ ⏸</td><td>Repair (stop first; uses scrap), map, pause</td></tr>
<tr><td>Yellow prompts</td><td>Tap them (e.g. the free tow when you're stuck)</td></tr>
<tr><td>Garage</td><td>Tap to bolt on · long-press a part to remove it · drag to spin · pinch to zoom</td></tr>
</table>`;

const CONTROLS = `${IS_TOUCH ? TOUCH_CONTROLS : `
<table class="controls-table">
<tr><td><kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd></td><td>Drive (arrow keys work too)</td></tr>
<tr><td>Mouse</td><td>Aim your guns</td></tr>
<tr><td>Left click (hold)</td><td>Fire everything</td></tr>
<tr><td><kbd>Space</kbd></td><td>Handbrake / drift (also shakes off leeches)</td></tr>
<tr><td><kbd>Shift</kbd></td><td>Rocket boost (needs Rocket Booster parts)</td></tr>
<tr><td><kbd>E</kbd></td><td>Jump (needs Jump Jet parts)</td></tr>
<tr><td><kbd>H</kbd> or middle click</td><td>HONK. Also how you talk to people.</td></tr>
<tr><td><kbd>R</kbd></td><td>Repair mode (stop first; uses scrap)</td></tr>
<tr><td><kbd>M</kbd></td><td>Map</td></tr>
<tr><td><kbd>T</kbd></td><td>Free tow back to the road (only when you're stuck)</td></tr>
<tr><td><kbd>Esc</kbd> / <kbd>P</kbd></td><td>Pause</td></tr>
</table>`}
<h3>How Hell works</h3>
<ul style="font-size:14px; line-height:1.5; max-width:560px; padding-left:18px;">
<li>You can <b>never</b> get out of the car. Shops and people sit in the middle of the road; drive up and <b>honk</b>.</li>
<li><b>Run demons over.</b> Faster and heavier = more splat. Big demons bounce you off; spiky ones bite back.</li>
<li>Getting hit knocks <b>parts off</b>. They become <b>scrap</b>: drive over it, then press ${IS_TOUCH ? '🔧' : '<kbd>R</kbd>'} to repair from the driver's seat.</li>
<li>At a shop, open the <b>Garage</b> to bolt parts anywhere: on the car, on other parts, on parts on other parts.</li>
<li><b>Weight matters.</b> Every part slows you down. Engines help. Tanks are clumsy but unstoppable.</li>
<li>Each region needs a different build. Read the gate hints and check the ${IS_TOUCH ? '🗺️' : '<kbd>M</kbd>'} map.</li>
<li>Destroy a region's <b>nests</b> to clear it. Beat its <b>boss</b> to open the next gate.</li>
</ul>`;

export class Menus {
  constructor(root, game) {
    this.game = game;
    this.root = document.createElement('div');
    root.appendChild(this.root);
    this.current = null;
  }

  close() { this.root.innerHTML = ''; this.current = null; }

  _screen(cls, html) {
    this.root.innerHTML = `<div class="screen ${cls}">${html}</div>`;
    const s = this.root.firstChild;
    s.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => play('click')));
    return s;
  }

  title(hasSave) {
    this.current = 'title';
    const s = this._screen('title-screen', `
      <div class="logo">HELLDRIVE</div>
      <div class="tagline">You drove into Hell. The child lock is stuck. You can never get out.</div>
      <div class="menu">
        ${hasSave ? '<button class="primary" data-a="continue">Continue</button>' : ''}
        <button class="${hasSave ? '' : 'primary'}" data-a="new">New Game</button>
        <button data-a="daily">Dailies &amp; Badges</button>
        <button data-a="how">How to Play</button>
        <button data-a="settings">Settings</button>
      </div>
      <div class="footer-note">Progress saves automatically in this browser.</div>`);
    s.querySelector('[data-a=new]').onclick = () => {
      if (hasSave && !confirm('Start a new game? Your current save will be overwritten.')) return;
      this.game.startGame(true);
    };
    if (hasSave) s.querySelector('[data-a=continue]').onclick = () => this.game.startGame(false);
    s.querySelector('[data-a=how]').onclick = () => this.howTo(() => this.title(hasSave));
    s.querySelector('[data-a=daily]').onclick = () => this.dailies(() => this.title(hasSave));
    s.querySelector('[data-a=settings]').onclick = () => this.settings(() => this.title(hasSave));
  }

  howTo(back) {
    this.current = 'how';
    const s = this._screen('dim', `<div class="panel"><h2>How to Play</h2>${CONTROLS}<div style="text-align:right;margin-top:10px"><button data-a="back">Back</button></div></div>`);
    s.querySelector('[data-a=back]').onclick = back;
  }

  dailies(back) {
    this.current = 'dailies';
    const s = this._screen('dim', `<div class="panel dailies-panel">${this.game.retention.panelHtml()}
      <div style="text-align:right;margin-top:14px"><button data-a="back">Back</button></div></div>`);
    s.querySelector('[data-a=back]').onclick = back;
  }

  settings(back) {
    this.current = 'settings';
    const g = this.game;
    const s = this._screen('dim', `<div class="panel settings-panel"><h2>Settings</h2>
      <div class="setting"><label>Master volume</label><input type="range" min="0" max="1" step="0.05" data-k="master" value="${audioSettings.master}"></div>
      <div class="setting"><label>Music</label><input type="range" min="0" max="1" step="0.05" data-k="music" value="${audioSettings.music}"></div>
      <div class="setting"><label>Sound effects</label><input type="range" min="0" max="1" step="0.05" data-k="sfx" value="${audioSettings.sfx}"></div>
      <div class="setting"><label>Shadows</label><input type="checkbox" data-k="shadows" ${g.gfx.shadows ? 'checked' : ''}> <span style="font-size:12px;opacity:.7">turn off if the game is slow</span></div>
      <div class="setting"><label>Resolution</label><select data-k="res" style="width:200px">
        <option value="1" ${g.gfx.res === 1 ? 'selected' : ''}>Sharp</option>
        <option value="0.75" ${g.gfx.res === 0.75 ? 'selected' : ''}>Balanced</option>
        <option value="0.5" ${g.gfx.res === 0.5 ? 'selected' : ''}>Fast (blurry)</option></select></div>
      <div class="setting"><label>Screen shake</label><input type="range" min="0" max="1.5" step="0.1" data-g="shake" value="${g.gfx.shake ?? 1}"></div>
      <div class="setting"><label>Hit-stop &amp; slow-mo</label><input type="checkbox" data-k="hitstop" ${g.gfx.hitstop !== false ? 'checked' : ''}> <span style="font-size:12px;opacity:.7">the split-second freeze on big hits</span></div>
      <div style="text-align:right;margin-top:14px"><button data-a="back">Back</button></div></div>`);
    s.querySelectorAll('input[type=range][data-k]').forEach((i) => i.addEventListener('input', () => { audioSettings[i.dataset.k] = parseFloat(i.value); applyVolumes(); }));
    s.querySelector('[data-g=shake]').addEventListener('input', (e) => g.setGraphics({ shake: parseFloat(e.target.value) }));
    s.querySelector('[data-k=hitstop]').addEventListener('change', (e) => g.setGraphics({ hitstop: e.target.checked }));
    s.querySelector('[data-k=shadows]').addEventListener('change', (e) => g.setGraphics({ shadows: e.target.checked }));
    s.querySelector('[data-k=res]').addEventListener('change', (e) => g.setGraphics({ res: parseFloat(e.target.value) }));
    s.querySelector('[data-a=back]').onclick = back;
  }

  pause() {
    this.current = 'pause';
    const s = this._screen('dim', `<div class="logo" style="font-size:64px">PAUSED</div>
      <div class="tagline" style="margin:8px 0 22px;font-style:italic">You still can't get out of the car.</div>
      <div class="menu">
        <button class="primary" data-a="resume">Resume</button>
        <button data-a="daily">Dailies &amp; Badges${this.game.retention.meta.daily && !this.game.retention.meta.daily.allDone ? ' <span class="dot">●</span>' : ''}</button>
        <button data-a="how">How to Play</button>
        <button data-a="settings">Settings</button>
        <button data-a="quit">Save &amp; Quit to Title</button>
        <button data-a="reset" class="small" style="margin-top:20px">Delete Save</button>
      </div>`);
    s.querySelector('[data-a=resume]').onclick = () => this.game.resume();
    s.querySelector('[data-a=how]').onclick = () => this.howTo(() => this.pause());
    s.querySelector('[data-a=daily]').onclick = () => this.dailies(() => this.pause());
    s.querySelector('[data-a=settings]').onclick = () => this.settings(() => this.pause());
    s.querySelector('[data-a=quit]').onclick = () => this.game.quitToTitle();
    s.querySelector('[data-a=reset]').onclick = () => {
      if (confirm('Really delete your save? This cannot be undone.')) this.game.deleteSaveAndRestart();
    };
  }

  wrecked(info) {
    this.current = 'wrecked';
    const jokes = [
      'Your car exploded. You did not get out. You CANNOT get out.',
      'Total loss. The driver remains seated, buckled, and furious.',
      'Kaboom. The child lock survived, obviously.',
      'The car is in 40 pieces. The driver is in 1 piece, still in the seat.',
    ];
    const s = this._screen('dim', `<div class="big-title">WRECKED</div>
      <div class="tagline" style="margin:10px 0;font-size:20px">${jokes[Math.floor(Math.random() * jokes.length)]}</div>
      <div style="margin-bottom:22px;font-size:16px">A demon tow truck drags what's left of you to <b>${info.shopName}</b> and glues it back together.<br>Towing fee: <b style="color:var(--gold)">${formatNumber(info.fee)} souls</b>.</div>
      <div class="menu"><button class="primary" data-a="tow">Get Towed${IS_TOUCH ? '' : ' (Enter)'}</button></div>`);
    s.querySelector('[data-a=tow]').onclick = () => this.game.towAfterWreck();
  }

  victory(stats) {
    this.current = 'victory';
    const s = this._screen('dim', `<div class="logo">YOU WON HELL</div>
      <div class="tagline" style="margin:12px 0;font-size:20px;max-width:700px;text-align:center">The Parking Enforcer is defeated. Hell is yours. You still can't get out of the car, but honestly? You've made peace with it.</div>
      <div class="panel" style="margin-bottom:20px;font-size:16px;line-height:1.7">
        Demons killed: <b>${formatNumber(stats.kills)}</b><br>Demons run over: <b>${formatNumber(stats.splats)}</b><br>
        Parts lost: <b>${formatNumber(stats.partsLost)}</b><br>Times wrecked: <b>${formatNumber(stats.wrecks)}</b><br>
        Honks: <b>${formatNumber(stats.honks)}</b><br>Best splat combo: <b>${stats.bestCombo}</b></div>
      <div class="menu"><button class="primary" data-a="go">Keep Driving</button></div>`);
    s.querySelector('[data-a=go]').onclick = () => this.game.resume();
  }
}
