// What the Mac version adds to the game's menu: Free Flight (any route, any aircraft, nothing changes in the career), the autopilot and Saver
// choices, saves as real files, and its own wording where the web page speaks of a browser.
import { Store } from '../../web/src/store.js'; import { AIRCRAFT, PROPS_ONLY, aircraftAllowed } from '../../web/src/config.js';
const N = globalThis.__native, $ = (s) => document.querySelector(s), esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
// ------------------------------------------------------------------ files in Library/Application Support/JetlineNative
const file = (path, name) => ({ kind: 'file', name, getFile: async () => { const i = JSON.parse(N.fsList(path)).find((q) => q.name === name); if (!i) throw new Error('no such file'); return { name, size: i.size, lastModified: i.time, text: async () => N.utf8(N.fsRead(path + '/' + name)) }; }, createWritable: async () => { let t = ''; return { write: async (s) => { t += s; }, close: async () => { if (!N.fsWrite(path + '/' + name, t)) throw new Error('could not write'); } }; } });
const dir = (path) => ({ kind: 'directory', getDirectoryHandle: async (n) => dir(path ? path + '/' + n : n), getFileHandle: async (n) => file(path, n), entries: async function* () { for (const i of JSON.parse(N.fsList(path))) yield [i.name, file(path, i.name)]; } });
navigator.storage = { getDirectory: async () => dir('') }; globalThis.FileSystemFileHandle = class { createWritable() {} };
// the one recording a player may choose (engine sound)
Store.putFile = async (k, f) => N.fsWrite('files/' + k + '.name', f.name) && N.fsWrite('files/' + k + '.bin', f.u8()); Store.delFile = async (k) => { N.fsDel('files/' + k + '.name'); N.fsDel('files/' + k + '.bin'); };
Store.getFile = async (k) => { const n = N.fsRead('files/' + k + '.name'), b = n && N.fsRead('files/' + k + '.bin'); return b ? { name: N.utf8(n), blob: new Blob([b]) } : null; };
// ------------------------------------------------------------------ the pages
$('.modes').insertAdjacentHTML('afterbegin', '<button class="mode" id="tab-free">Free Flight<small>Any route · any aircraft</small></button>');
const pane = document.createElement('div'); pane.id = 'pane-free'; pane.className = 'hidden'; $('#pane-scn').parentNode.insertBefore(pane, $('#pane-scn'));
pane.innerHTML = '<h3>Flight</h3><div class="cs-grid"><label>From<select id="fr-from"></select></label><label>To<select id="fr-to"></select></label><label>Procedure<select id="fr-var"></select></label><label>&nbsp;<button class="btn" id="fr-back">⇄ Return flight</button></label></div><div id="fr-sum" style="margin-top:8px;font-size:12px;opacity:.8"></div><h3>Time of day</h3><div id="fr-tods"></div><h3>Weather</h3><div id="fr-wx" class="wxs"></div><div class="row-btns"><button class="btn primary" id="fr-fly">FLY ▸</button><button class="btn" id="fr-help">Controls &amp; scoring</button></div>';
$('.opts').insertAdjacentHTML('beforeend', '<label><input type="checkbox" id="opt-auto"> Autopilot flies the whole flight</label><label><input type="checkbox" id="opt-saver"> Saver graphics (30 pictures a second)</label><label><input type="checkbox" id="opt-asaver"> Saver by itself when hot or on battery</label><label><input type="checkbox" id="opt-away"> Pause when switch to other window</label>');
$('#opt-quality').parentNode.style.display = 'none'; // the Mac version always draws at full quality; Saver is its lighter setting
for (const e of document.querySelectorAll('#menu .note')) if (/Music files load/.test(e.textContent)) e.innerHTML = 'The Mac version has its own music, one piece for each part of the flight.<span id="music-status" style="display:none"></span>';
{ const e = $('.acnote'); if (e) e.textContent = 'Free Flight and Scenario Mode fly the type picked here. Pilot Mode flies the type shown on the departure board.'; const n = $('#liv-editor .note'); if (n) n.textContent = 'Saved on this Mac only. The 3D aircraft updates as you edit.'; }
for (const e of document.querySelectorAll('.sv-h')) e.textContent = 'Saves';
for (const [id, t] of [['#exit', 'Save your career, flight log and liveries first? A new save goes into the saves folder of the Mac app. The next time you start, the game loads it again.'], ['#records', 'Saves are JSON files named saves_YYYYMMDD_HHMMSS_mmm.json in Library/Application Support/JetlineNative/saves. "Save & exit" and "Save now" write one. When the game starts it loads the newest one.']]) { const e = id === '#exit' ? $('#exit p') : $('#records .foot'); if (e) e.textContent = t; }

export function init(g, M, power) {
  const TOD = () => $('#tods').children.map((b) => ({ id: b.dataset.id, a: b.style['--a'], b: b.style['--b'], n: b.textContent })), WX = () => $('#wxs').children.map((b) => ({ id: b.dataset.id, a: b.style['--a'], b: b.style['--b'], n: b.textContent }));
  const F = (M.free = { route: 'KUL-KNO', v: 0, slot: 'morning', ...Store.get('macFree', {}) }); if (!g.routes.some((r) => r.id === F.route)) F.route = g.routes[0].id;
  const R = () => g.routes.find((r) => r.id === F.route), V = () => { const r = R(), v = r.variants || [r]; return v[F.v] || v[0]; };
  // the type picked at the right, unless the airports do not take it
  const type = () => { const r = R(), a = AIRCRAFT[g.scenarioAircraft] || AIRCRAFT.b738; if ((PROPS_ONLY.has(r.from) || PROPS_ONLY.has(r.to)) && !a.prop) return 'at76'; return aircraftAllowed(a, r.from, r.to) ? a.id : 'b738'; };
  const name = (id) => `${id} · ${esc(g.airport(id).name)}`, opt = (v, t, s) => `<option value="${esc(v)}"${s ? ' selected' : ''}>${t}</option>`;
  const chips = (id, L, cur) => { $(id).innerHTML = L.map((t) => `<button class="tod ${id === '#fr-wx' ? 'wx ' : ''}${t.id === cur ? 'sel' : ''}" data-id="${t.id}" style="--a:${t.a};--b:${t.b}">${esc(t.n)}</button>`).join(''); };
  const entry = () => { const v = V(); return { route: v, slot: F.slot, flightNo: 'JL 990', aircraft: type(), dep: M.DEP[F.slot], open: true, free: true }; };
  const draw = (pre = true) => {
    const r = R(), fr = [...new Set(g.routes.map((q) => q.from))].sort(), to = g.routes.filter((q) => q.from === r.from).map((q) => q.to).sort(), vs = r.variants || [r]; if (F.v >= vs.length) F.v = 0;
    for (const [id, L, c] of [['#fr-from', fr, r.from], ['#fr-to', to, r.to]]) { $(id).innerHTML = L.map((a) => opt(a, name(a), a === c)).join(''); $(id).value = c; } $('#fr-var').innerHTML = vs.map((q, i) => opt(i, esc(q.variantLabel || 'Direct'), i === F.v)).join(''); $('#fr-var').value = String(F.v);
    $('#fr-back').disabled = !g.routes.some((q) => q.from === r.to && q.to === r.from); const v = V(), t = AIRCRAFT[type()], other = t.id !== (g.scenarioAircraft || 'b738');
    $('#fr-sum').innerHTML = `RWY ${v.depRwy} → ${v.arrRwy} · ${v.distNm} NM · FL${Math.round(v.cruise / 100)} · <b>${esc(t.maker)} ${esc(t.name)}</b>${other ? ' (the picked type cannot use these airports)' : ''}<br>Your career does not change.`;
    chips('#fr-tods', TOD(), F.slot); chips('#fr-wx', WX(), g.weather); Store.set('macFree', { route: F.route, v: F.v, slot: F.slot }); if (pre && g.menuMode === 'free') g.preview.show(v, entry());
  };
  M.drawFree = draw; const go = (from, to) => { const r = g.routes.find((q) => q.from === from && q.to === to) || g.routes.find((q) => q.from === from); if (r) { F.route = r.id; F.v = 0; draw(); } };
  $('#fr-from').addEventListener('change', (e) => go(e.target.value, R().to)); $('#fr-to').addEventListener('change', (e) => go(R().from, e.target.value)); $('#fr-var').addEventListener('change', (e) => { F.v = +e.target.value; draw(); }); $('#fr-back').addEventListener('click', () => go(R().to, R().from));
  $('#fr-tods').addEventListener('click', (e) => { const b = e.target.closest('.tod'); if (b) { F.slot = b.dataset.id; draw(); } }); $('#fr-wx').addEventListener('click', (e) => { const b = e.target.closest('.tod'); if (b) { $(`#wxs [data-id="${b.dataset.id}"]`).click(); draw(false); } });
  $('#fr-help').addEventListener('click', () => $('#help').classList.toggle('hidden')); $('#aircraft').addEventListener('click', () => { if (g.menuMode === 'free') draw(); });
  $('#fr-fly').addEventListener('click', () => M.startFree()); M.startFree = () => g.startStage({ ...g.pilotStage(entry()), free: true });
  // three modes instead of two; the last one used opens first
  const set = g.setMenuMode.bind(g); g.setMenuMode = (m) => { const f = m === 'free'; $('#tab-free').classList.toggle('sel', f); pane.classList.toggle('hidden', !f); Store.set('macMode', m); if (!f) { set(m); return; } g.menuMode = m; for (const q of ['#tab-scn', '#tab-pil']) $(q).classList.remove('sel'); for (const q of ['#pane-scn', '#pane-pil']) $(q).classList.add('hidden'); draw(); };
  $('#tab-free').addEventListener('click', () => g.setMenuMode('free'));
  const back = g.toMenu.bind(g); g.toMenu = () => { back(); if (g.menuMode === 'free') draw(); };
  // free flights: the results go into the flight log, the career stays as it is
  const done = g.records.completeFlight.bind(g.records); g.records.completeFlight = (e, r, crashed) => { if (!e.free) return done(e, r, crashed); return { miles: 0, mult: 0, weekend: false, blockMin: Math.round(r.time / 60), arrival: e.dep + Math.round(r.time / 60) }; };
  M.freeCards = () => { const p = g.stage && g.stage.pilot; if (!p || !p.free) return; if (g.state === 'results') { $('#res-miles').classList.add('hidden'); $('#btn-res-retry').classList.remove('hidden'); $('#btn-res-menu').textContent = 'Main menu'; } else if (g.state === 'crashed') { $('#btn-retry').classList.remove('hidden'); const s = $('#crash-score'), t = s.textContent.split(' · ')[0]; if (s.textContent !== t) s.textContent = t; } };
  // options
  const sv = $('#opt-saver'), au = $('#opt-auto'); sv.checked = M.saverPick; au.checked = M.auto = !!Store.get('macAuto', false);
  sv.addEventListener('change', () => { M.saverPick = sv.checked; localStorage.setItem('native-saver', M.saverPick ? '1' : ''); power(); }); for (const [id, k, n] of [['#opt-asaver', 'autoSaver', 'native-auto-saver'], ['#opt-away', 'pauseAway', 'native-pause-away']]) { const q = $(id); q.checked = M[k]; q.addEventListener('change', () => { M[k] = q.checked; localStorage.setItem(n, q.checked ? '1' : '0'); power(); }); } au.addEventListener('change', () => { M.auto = au.checked; Store.set('macAuto', M.auto); });
  g.finishExit = () => { N.quit(); }; // Exit game closes the app
  g.setMenuMode(Store.get('macMode', 'free'));
}
