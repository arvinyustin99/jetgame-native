import { Camera } from 'three'; import { Autopilot } from '../../web/src/autopilot.js'; Camera.prototype.updateProjectionMatrix ||= function () {}; // full-screen passes use a bare Camera
import './dom.js'; const G0 = globalThis; import { flush as soundFlush } from './audio.js';
import { web, sync } from './web.js'; import { init as freeInit } from './free.js';
G0.__noCareer = { minutes: 0, day: 1, miles: 0 }; G0.__macMusic = { files: {}, status: {}, current: null, play() {}, stop() {}, pause() {}, dispose() {}, setEnabled(v) { if (G0.__app) G0.__app.music = v; }, setVolume(v) { G0.__native.musicVol(v / 0.35); } };
import '../../web/src/main.js';
import { UI } from './ui.js';
const G = globalThis, N = G.__native, g = G.__jl.game, gl = G.__gl;
const ui = (G.__ui = new UI(g)); const M = (G.__app = { route: 'KUL-KNO', weather: 'cloudy', slot: 'morning', aircraft: 'b738', auto: false, ready: false });
const DEP = { dawn: 310, sunrise: 345, morning: 540, noon: 720, afternoon: 930, sunset: 1090, night: 1230 };
const sleep = (ms) => new Promise((r) => G.setTimeout(r, ms));
const size = () => { ui.resize(N.w, N.h, Math.min(2, N.scale)); ui.layout(); };
size(); G.addEventListener('resize', size);
// Saver: chosen by hand, or switched on by itself while the Mac is hot, on battery or in low power mode (Sources/main.swift looks every 5 s)
const opt = (k, d) => (localStorage.getItem(k) ?? d) === '1'; M.saverPick = !!localStorage.getItem('native-saver'); M.autoSaver = opt('native-auto-saver', '1'); M.pauseAway = opt('native-pause-away', '1'); M.why = '';
const power = () => { const was = M.saver; M.saver = M.saverPick || (M.autoSaver && !!M.why); if (M.saver !== was) N.power(M.saver ? 30 : 60, M.saver ? 0.65 : 1); }; M.saver = false; G.setTimeout(power, 0);
G.__power = (why) => { if (why === M.why) return; const was = M.saver; M.why = why; power(); if (M.saver !== was && g.state === 'playing') g.toast(M.saver ? `Saver on: ${why}` : `Saver off`); };
// the window lost the keyboard (another window or app is in front)
G.__leave = () => { if (M.pauseAway && g.state === 'playing' && !g.paused) { g.togglePause(); touched = true; } };
// How often the picture is drawn. Paused: twice a second. Steady climb, cruise and descent and the pages after a flight: 30 times a second.
// Everything else 60, and any key, button or stick brings the 60 back at once, so the thrust panel follows without delay.
let touched = false, act = -1e9, turn = -1e9, thr = 0;
const gap = (t) => {
  const s = g.state, i = g.input; if (touched || i.keys.size) { touched = false; act = t; } if (s === 'results' || s === 'crashed') return 28; if (s !== 'playing') return 0;
  if (!g.autopilot && !g.paused && (Math.abs(i.pitch) + Math.abs(i.roll) + Math.abs(i.yaw) > 0.03 || i.throttle !== thr)) { thr = i.throttle; act = t; }
  if (t - act < 300) return 0; if (g.paused) return 480; const m = g.mission, a = g.ac;
  if (t - act < 1500 || g.boardingActive || !m || m.phase !== 'ENROUTE' || a.onGround || a.agl < 1524) return 0; if (Math.abs(a.phi) > 0.12) turn = t; return t - turn < 1000 ? 0 : 28;
};
// in the air the airports are half as bright (taxiway lights a quarter), with a change of 2.5 s after lift-off and touch-down
G.__air = 0; let airT = 0, airDone = -1, airTpl = null; const PM = [];
const air = (t) => { if (!g.model || !g.ac) return; const dt = Math.min(100, t - airT); airT = t; if (g.state === 'playing' && !g.paused) G.__air = Math.max(0, Math.min(1, G.__air + (g.ac.onGround ? -dt : dt) / 2500));
  const k = Math.round(G.__air * 25) / 25; if (k === airDone && airTpl === g.parkedTpl) return; airDone = k;
  if (airTpl !== g.parkedTpl) { airTpl = g.parkedTpl; PM.length = 0; const own = new Set(), seen = new Set(), each = (r, f) => r.traverse((o) => { if (o.material) for (const q of [].concat(o.material)) f(q); }); each(g.model.root, (q) => own.add(q)); for (const p of airTpl || []) each(p.root, (q) => { if (!own.has(q) && !seen.has(q) && q.color) { seen.add(q); const u = q.userData; u.jl ||= [q.color.clone(), q.emissive && q.emissive.clone()]; PM.push([q, ...u.jl]); } }); }
  for (const [q, c, e] of PM) { q.color.copy(c).multiplyScalar(1 - 0.5 * k); if (e) q.emissive.copy(e).multiplyScalar(1 - 0.5 * k); } };
const ready = () => { if (!M.ready) { M.ready = true; freeInit(g, M, power); } };
export async function fly(o = {}) {
  ready();
  g.input.stick = null; // an autopilot flight leaves its stick held, and the keys would do nothing
  if (N.audio) g.initAudio(); Object.assign(M, o); g.weather = M.weather; const r = g.routes.find((q) => q.id === M.route); G.__jlAutopilot = M.auto;
  const st = { ...g.pilotStage({ route: (r.variants || [r])[o.variant || 0], slot: M.slot, flightNo: 'JL 990', aircraft: M.aircraft, dep: DEP[M.slot], open: true, free: true }), free: true }; await g.startStage(st);
}
M.DEP = DEP;
// the landing replay's video (web/src/video-file.js): the picture as drawn, up to 1920 wide, written by Sources/Video.swift; one picture a screen refresh
G.__videoFile = async (canvas, w, h, fps, name) => {
  const k = Math.min(1, 1920 / N.w / N.scale), W = 2 * Math.round(N.w * N.scale * k / 2), H = 2 * Math.round(N.h * N.scale * k / 2); if (!N.vidStart(W, H, fps, name)) throw new Error('the video could not be started');
  const check = () => { if (N.vidState() === 2) throw new Error('the Mac could not write the video'); };
  return { oneAFrame: true, full: () => { check(); return N.vidFull(); }, add: (i) => N.vidGrab(i), abort: () => N.vidEnd(0),
    finish: async () => { await sleep(60); N.vidEnd(1); while (N.vidState() === 0) await sleep(30); check(); N.vidEnd(0); return 'Movies/JETLINE'; } };
};
// every start, from whichever page: clean-up first, the autopilot as chosen
{ const s0 = g.startStage.bind(g); g.startStage = async (st) => { g.input.stick = null; G.__jlAutopilot = M.auto; N.gc(); await s0(st); N.gc(); }; }
M.fly = fly;
G.__busy = () => !M.ready || !document.querySelector('#loading').classList.contains('hidden');
G.__key = (type, code, shift) => { touched = true; if (type === 'keydown' && code === 'Enter' && document.querySelector('#boarding').classList.contains('hidden') === false) { document.querySelector('[data-skip]').click(); return; } G.dispatchEvent(new Event(type, { code, key: code, shiftKey: shift, target: document.body })); };
G.__mouse = (t, x, y) => { touched = true; if (t === 'pointerdown') { if (!ui.down(x, y)) G.dispatchEvent(new Event(t, { clientX: x, clientY: y, target: document.body })); } else ui.ptr(t, x, y); };
G.__resize = (w, h, s) => { G.innerWidth = w; G.innerHeight = h; G.devicePixelRatio = s; G.dispatchEvent(new Event('resize')); };
// original music (app/music/compose.mjs), one piece per phase; the take-off roll stays quiet, as in the web version
const PH = { INIT: 'taxi_out', TAXI_OUT: 'taxi_out', LINEUP: 'taxi_out', TAKEOFF: '', APPROACH: 'landing', LANDING: 'landing', TAXI_IN: 'taxi_in', PARKING: 'taxi_in' };
// climb, cruise (from 1,500 ft below the highest point planned, or level for 40 s) and descent
const enroute = (m) => { const e = m.jl || (m.jl = { k: 'climb', t: m.t }), ft = g.ac.y / 0.3048, vs = g.ac.vs / 0.00508, top = Math.max(...m.boxes.map((b) => b.altFt || 0)); if (Math.abs(vs) > 300) e.t = m.t;
  if (e.k === 'climb' && (ft > top - 1500 || (ft > 5000 && m.t - e.t > 40))) { e.k = 'cruise'; e.a = ft; } if (e.k === 'cruise') { e.a = Math.max(e.a, ft); if (vs < -300 && ft < e.a - 700) e.k = 'descent'; } return e.k; };
M.music = true; let track = ''; G.addEventListener('keydown', (e) => { if (e.code !== 'KeyN') return; const k = M.music ? 1 : g.audio.muted ? 0 : 2; M.music = k === 0; g.audio.setMuted(k === 2); if (g.soundOpts) { g.soundOpts.music = M.music ? 'on' : 'off'; document.querySelector('#opt-music').value = g.soundOpts.music; } document.querySelector('#opt-sound').checked = k !== 2; if (g.state === 'playing') g.toast(['Sound and music on', 'Music off', 'Sound off'][k]); });
const music = M.tick = () => { let t = ''; const m = g.mission; if (M.music && g.state === 'playing' && !g.paused && m) t = m.phase in PH ? PH[m.phase] : m.phase === 'ENROUTE' ? enroute(m) : ''; if (t !== track) { track = M.track = t; N.music(t); } };
// flying yourself: O hands over to the autopilot between the last SID point and the first STAR point (without a STAR: the
// first point of the approach); there it hands back
const enrouteLeg = (m) => { if (m.jlLeg) return m.jlLeg; let a = -1, z = m.boxes.findIndex((b) => b.role === 'star'); m.boxes.forEach((b, i) => { if (b.role === 'dep' && (z < 0 || i < z)) a = i; }); if (z < 0) z = m.boxes.findIndex((b) => b.role === 'iaf' || b.kind === 'approach'); return (m.jlLeg = { a, z, star: z >= 0 && m.boxes[z].role === 'star' }); };
const apAllowed = () => { const m = g.mission; if (M.auto || g.state !== 'playing' || !m || m.phase !== 'ENROUTE' || g.ac.onGround || g.ac.agl < 2000 * 0.3048) return false; const L = enrouteLeg(m); return m.boxIdx > L.a && m.boxIdx <= L.z; };
const apOff = () => { g.autopilot = null; M.ap = false; const q = g.input; q.stick = null; q.pitch = q.roll = q.yaw = q.airbrake = q.brake = 0; if (g.timeScale > 1) g.timeScale = 1; };
let apMission = null;
const pilot = M.pilotTick = () => { const m = g.mission; if (m !== apMission) { apMission = m; M.ap = M.apReady = false; } if (M.auto || !m) { M.apReady = false; return; }
  const ok = apAllowed(); if (M.ap && !ok && g.state === 'playing') { apOff(); g.toast(enrouteLeg(m).star ? 'STAR reached: you have control' : 'Approach reached: you have control', 'warn'); }
  if (ok && !M.apReady && !m.jlTold) { m.jlTold = true; g.toast('Autopilot ready: press O', 'good'); } M.apReady = ok; M.apLeft = ok ? (() => { const L = enrouteLeg(m), B = m.boxes; let d = Math.hypot(B[m.boxIdx].x - g.ac.x, B[m.boxIdx].z - g.ac.z); for (let i = m.boxIdx; i < L.z; i++) d += Math.hypot(B[i + 1].x - B[i].x, B[i + 1].z - B[i].z); return d / Math.max(60, g.ac.V); })() : 0; };
G.addEventListener('keydown', (e) => { if (e.code !== 'KeyO' || g.state !== 'playing' || g.paused || g.boardingActive || M.auto) return;
  if (M.ap) { apOff(); g.toast('Autopilot off: you have control', 'warn'); } else if (apAllowed()) { g.autopilot = new Autopilot(g); M.ap = true; g.toast('Autopilot on', 'good'); } else g.toast('Autopilot: only after the SID and before the STAR', 'warn'); });
// cloud detail follows the load of the graphics chip: four steps, checked every half second. The lowest is what the web version draws at most
const STEP = [540, 450, 400, 360], load = []; let step = 0, wait = 0, calm = 0;
const cloudDetail = (t) => { load.push(N.gpuMs()); if (t < wait || load.length < 12) return; wait = t + 500; load.sort((a, b) => a - b); const m = load[load.length >> 1]; load.length = 0; calm = m < 9 ? calm + 1 : 0;
  if (m > 13 && step < 3) step++; else if (calm > 5 && step > 0) { step--; calm = 0; } N.cloudLines = Math.min(N.cloudMax, STEP[step]); };
// one screen refresh. Layers, back to front: 3D view, horizon line, HUD, map, boarding picture, cards.
const hud = document.querySelector('#hud'), hz = document.querySelector('#hz'), map = document.querySelector('#map'); let k = 0;
const T = (G.__t = { js: 0, hud: 0 });
gl.nf = [1, 40000];
const rmap = document.querySelector('#routemap'); let sy = 0, lastT = -1, cardT = -1e9, tab = false, vsWas = false; /* the map stays one picture longer under the calculator, whose card arrives one later */ const none = () => {}; // two frames at one instant would divide by zero in the flight model
// flags: 1 = draw everything now, 2 = the window cannot be seen: fly on, draw nothing
G.__frame = (t, flags = 0) => {
  if (t === lastT) return false;
  // the start screen only moves its little route preview: 10 times a second is enough (the route map keeps the full rate; clicks are handled at once)
  if (g.state === 'menu' && M.ready && !(flags & 1) && t > lastT && t - lastT < (flags & 2 ? 480 : 95) && rmap.classList.contains('hidden')) return false;
  if (!(flags & 1) && t > lastT && t - lastT < gap(t)) return false;
  lastT = t; air(t);
  const a = N.now(); gl.nf[0] = g.camera.near; gl.nf[1] = g.camera.far;
  music(); pilot(); const blind = flags & 2 && g.state === 'playing'; if (blind) g.render = g.hud.draw = g.minimap.draw = none; else if (g.state === 'playing') cloudDetail(t); G.__timers(); const before = g.framesDrawn; try { G.__raf(t); } finally { if (blind) { delete g.render; delete g.hud.draw; delete g.minimap.draw; } } if (blind) { soundFlush(); if (g.state === 'playing') return false; } if (g.state === 'menu') ready(); if (M.freeCards) M.freeCards();
  const playing = document.body.classList.contains('playing') && g.state !== 'menu'; const b = N.now();
  const W = N.w, H = N.h, L = [];
  if (playing) { hz.C.flush(true); hud.C.flush(true); map.C.flush(true); L.push(hz.__cid, 0, 0, W, H, hud.__cid, 0, 0, W, H); const vsOn = g.vsPanel.on; if (g.mapRect && !(vsOn && vsWas)) L.push(map.__cid, g.mapRect.x, g.mapRect.y, g.mapRect.w, g.mapRect.h); vsWas = vsOn; }
  if (t - cardT > 58 || t < cardT || flags & 1 || tab !== g.vsPanel.on) { cardT = t; tab = g.vsPanel.on; ui.brd = null; ui.draw(t); ui.c.C.flush(true); }
  L.push(ui.c.__cid, 0, 0, W, H); if (ui.panel) { ui.drawPanel(); ui.p.C.flush(2); L.push(ui.p.__cid, W - 256, H - 190, 244, 178); } if (ui.brd) { const [c, x, y, w, h] = ui.brd; c.C.flush(true); L.push(c.__cid, x, y, w, h); }
  N.layers(new Float64Array(L), playing || g.state === 'results' || g.state === 'replay' || g.state === 'crashed' || (g.state === 'menu' && document.querySelector('#menu').classList.contains('editing')) ? 1 : 0);
  if (sy++ % (N.fps < 45 || M.saver || g.state === 'menu' ? 1 : 2) === 0) sync(); soundFlush(); gl.flushFrame(); T.js = b - a; T.hud = N.now() - b; return g.framesDrawn !== before;
};
