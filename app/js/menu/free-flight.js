// Free Flight: any route with any aircraft. The flight log grows, the career stays as it is.
import { Store } from '../../../web/src/store.js';
import { AIRCRAFT, PROPS_ONLY, aircraftAllowed } from '../../../web/src/config.js';

const $ = (selector) => document.querySelector(selector);
const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
const escape = (text) => String(text).replace(/[&<>"]/g, (c) => ESCAPES[c]);
const MODE = 'free';

$('.modes').insertAdjacentHTML(
  'afterbegin',
  '<button class="mode" id="tab-free">Free Flight<small>Any route · any aircraft</small></button>'
);
const pane = document.createElement('div');
pane.id = 'pane-free';
pane.className = 'hidden';
pane.innerHTML = `<h3>Flight</h3><div class="cs-grid">
<label>From<select id="fr-from"></select></label><label>To<select id="fr-to"></select></label>
<label>Procedure<select id="fr-var"></select></label>
<label>&nbsp;<button class="btn" id="fr-back">⇄ Return flight</button></label></div>
<div id="fr-sum" style="margin-top:8px;font-size:12px;opacity:.8"></div>
<h3>Time of day</h3><div id="fr-tods"></div>
<h3>Weather</h3><div id="fr-wx" class="wxs"></div>
<div class="row-btns"><button class="btn primary" id="fr-fly">FLY ▸</button><button class="btn" id="fr-help">Controls &amp; scoring</button></div>`;
$('#pane-scn').parentNode.insertBefore(pane, $('#pane-scn'));

const option = (value, text, selected) =>
  `<option value="${escape(value)}"${selected ? ' selected' : ''}>${text}</option>`;

// the game's own buttons for the time of day and the weather, copied
const chipsOf = (id, selected, extraClass) =>
  $(id).children.map((button) => {
    const { id: name } = button.dataset, look = `--a:${button.style['--a']};--b:${button.style['--b']}`;
    const classes = `tod ${extraClass}${name === selected ? 'sel' : ''}`;
    return `<button class="${classes}" data-id="${name}" style="${look}">${escape(button.textContent)}</button>`;
  }).join('');

function fillSelect(id, options, value) {
  $(id).innerHTML = options;
  $(id).value = String(value);
}

export class FreeFlight {
  constructor(game, app) {
    this.game = game;
    this.app = app;
    this.choice = app.free = { route: 'KUL-KNO', v: 0, slot: 'morning', ...Store.get('macFree', {}) };
    if (!this.route) this.choice.route = game.routes[0].id;
    app.drawFree = () => this.draw();
    app.startFree = () => this.start();
    app.freeCards = () => this.adjustEndCards();
    this.connectControls();
    this.addMenuMode();
    this.keepCareer();
  }

  get route() {
    return this.game.routes.find((r) => r.id === this.choice.route);
  }

  get procedures() {
    return this.route.variants || [this.route];
  }

  get procedure() {
    return this.procedures[this.choice.v] || this.procedures[0];
  }

  // the type picked at the right, unless the airports do not take it
  get aircraft() {
    const { from, to } = this.route, picked = AIRCRAFT[this.game.scenarioAircraft] || AIRCRAFT.b738;
    if ((PROPS_ONLY.has(from) || PROPS_ONLY.has(to)) && !picked.prop) return AIRCRAFT.at76;
    return aircraftAllowed(picked, from, to) ? picked : AIRCRAFT.b738;
  }

  entry() {
    return {
      route: this.procedure,
      slot: this.choice.slot,
      flightNo: 'JL 990',
      aircraft: this.aircraft.id,
      dep: this.app.DEP[this.choice.slot],
      open: true,
      free: true
    };
  }

  start() {
    return this.game.startStage({ ...this.game.pilotStage(this.entry()), free: true });
  }

  pickRoute(from, to) {
    const { routes } = this.game;
    const route = routes.find((r) => r.from === from && r.to === to) || routes.find((r) => r.from === from);
    if (!route) return;
    Object.assign(this.choice, { route: route.id, v: 0 });
    this.draw();
  }

  draw(withPreview = true) {
    const { game, choice } = this;
    if (choice.v >= this.procedures.length) choice.v = 0;
    this.drawRoute();
    this.drawSummary();
    $('#fr-tods').innerHTML = chipsOf('#tods', choice.slot, '');
    $('#fr-wx').innerHTML = chipsOf('#wxs', game.weather, 'wx ');
    Store.set('macFree', { route: choice.route, v: choice.v, slot: choice.slot });
    if (withPreview && game.menuMode === MODE) game.preview.show(this.procedure, this.entry());
  }

  drawRoute() {
    const { from, to } = this.route, { routes } = this.game;
    const airports = (ids, selected) =>
      ids.sort().map((id) => option(id, `${id} · ${escape(this.game.airport(id).name)}`, id === selected)).join('');
    fillSelect('#fr-from', airports([...new Set(routes.map((r) => r.from))], from), from);
    fillSelect('#fr-to', airports(routes.filter((r) => r.from === from).map((r) => r.to), to), to);
    const procedures = this.procedures.map((p, i) =>
      option(i, escape(p.variantLabel || 'Direct'), i === this.choice.v)).join('');
    fillSelect('#fr-var', procedures, this.choice.v);
    $('#fr-back').disabled = !routes.some((r) => r.from === to && r.to === from);
  }

  drawSummary() {
    const { depRwy, arrRwy, distNm, cruise } = this.procedure, { aircraft } = this;
    const replaced = aircraft.id !== (this.game.scenarioAircraft || 'b738');
    $('#fr-sum').innerHTML = `RWY ${depRwy} → ${arrRwy} · ${distNm} NM · FL${Math.round(cruise / 100)}`
      + ` · <b>${escape(aircraft.maker)} ${escape(aircraft.name)}</b>`
      + `${replaced ? ' (the picked type cannot use these airports)' : ''}<br>Your career does not change.`;
  }

  connectControls() {
    const { choice, game } = this;
    $('#fr-from').addEventListener('change', (e) => this.pickRoute(e.target.value, this.route.to));
    $('#fr-to').addEventListener('change', (e) => this.pickRoute(this.route.from, e.target.value));
    $('#fr-back').addEventListener('click', () => this.pickRoute(this.route.to, this.route.from));
    $('#fr-var').addEventListener('change', (e) => {
      choice.v = +e.target.value;
      this.draw();
    });
    $('#fr-tods').addEventListener('click', (e) => {
      const chip = e.target.closest('.tod');
      if (!chip) return;
      choice.slot = chip.dataset.id;
      this.draw();
    });
    $('#fr-wx').addEventListener('click', (e) => {
      const chip = e.target.closest('.tod');
      if (!chip) return;
      $(`#wxs [data-id="${chip.dataset.id}"]`).click();
      this.draw(false);
    });
    $('#fr-help').addEventListener('click', () => $('#help').classList.toggle('hidden'));
    $('#fr-fly').addEventListener('click', () => this.app.startFree());
    $('#aircraft').addEventListener('click', () => {
      if (game.menuMode === MODE) this.draw();
    });
  }

  // three modes instead of two
  addMenuMode() {
    const { game } = this;
    const setGameMode = game.setMenuMode.bind(game), toMenu = game.toMenu.bind(game);
    game.setMenuMode = (mode) => {
      const free = mode === MODE;
      $('#tab-free').classList.toggle('sel', free);
      pane.classList.toggle('hidden', !free);
      Store.set('macMode', mode);
      if (!free) {
        setGameMode(mode);
        return;
      }
      game.menuMode = mode;
      for (const id of ['#tab-scn', '#tab-pil']) $(id).classList.remove('sel');
      for (const id of ['#pane-scn', '#pane-pil']) $(id).classList.add('hidden');
      this.draw();
    };
    game.toMenu = () => {
      toMenu();
      if (game.menuMode === MODE) this.draw();
    };
    $('#tab-free').addEventListener('click', () => game.setMenuMode(MODE));
  }

  openLastMode() {
    this.game.setMenuMode(Store.get('macMode', MODE));
  }

  keepCareer() {
    const { records } = this.game, completeFlight = records.completeFlight.bind(records);
    records.completeFlight = (entry, result, crashed) => {
      if (!entry.free) return completeFlight(entry, result, crashed);
      const blockMin = Math.round(result.time / 60);
      return { miles: 0, mult: 0, weekend: false, blockMin, arrival: entry.dep + blockMin };
    };
  }

  adjustEndCards() {
    const { game } = this;
    if (!game.stage?.pilot?.free) return;
    if (game.state === 'results') {
      $('#res-miles').classList.add('hidden');
      $('#btn-res-retry').classList.remove('hidden');
      $('#btn-res-menu').textContent = 'Main menu';
    } else if (game.state === 'crashed') {
      $('#btn-retry').classList.remove('hidden');
      const score = $('#crash-score'), [withoutMiles] = score.textContent.split(' · ');
      if (score.textContent !== withoutMiles) score.textContent = withoutMiles;
    }
  }
}
