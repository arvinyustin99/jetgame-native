// map panel tabs and the vertical speed calculator: clicks, the M key, and when it calculates (on opening, then every 2 seconds of game time at x1, 4 at x2, 8 at x4, never behind the map)
const T = (id) => document.querySelector(id).textContent, press = (id) => { const h = __ui.hits.find((q) => q[4] === document.querySelector(id)); __mouse('pointerdown', h[0] + h[2] / 2, h[1] + h[3] / 2); __mouse('pointerup', h[0] + 5, h[1] + 5); frame(1); };
const all = () => ['time', 'ias', 'wpt', 'dist', 'alt', 'tgt', 'need', 'vs', 'at', 'est', 'note'].map((k) => T('#vc-' + k)).join(' | ');
let bad = 0; const ok = (n, v) => { if (!v) bad++; log(v ? 'ok  ' : 'FAIL', n); };
await __app.fly({ route: 'KUL-KNO', auto: true, weather: 'cloudy', slot: 'morning', aircraft: 'b738' }); g.boarding.finish(); g.last = tv; for (let i = 0; i < 6; i++) { frame(1); await sleep(4); }
let n = 0; const loc = g.localClock.bind(g); const p0 = g.vsPanel; const cnt = () => p0.t + '/' + !!p0.m;
N.shot('1-map'); press('#mt-vs'); ok('opens by click', p0.on); log('ground:', all()); ok('no estimate on the ground', T('#vc-est') === '–'); N.shot('2-ground');
const z = g.minimap.zoom, m = () => { __key('keydown', 'KeyM'); __key('keyup', 'KeyM'); frame(1); }; m(); ok('M goes back to the map, zoom kept', !p0.on && g.minimap.zoom === z); m(); ok('M zooms on the map', g.minimap.zoom !== z);
const go = async (s) => { for (let i = 0; i < s; i += 5) { g.simulate(5); if (i % 40 === 0) await sleep(1); } frame(1); };
while (g.mission.phase !== 'ENROUTE' || g.ac.agl < 1500) await go(20);
const old = all(); await go(40); ok('nothing calculated behind the map', all() === old);
press('#mt-vs'); const a = all(); log('air:', a); ok('calculated on opening', a !== old && T('#vc-est') !== '–'); N.shot('3-air'); frame(1);
const t0 = g.mission.t; for (const k of [1, 2, 4]) { const T0 = g.mission.t, ts = g.timeScale, at = []; g.timeScale = k; p0.show(true); let was = p0.t; for (let i = 0; i < 400; i++) { g.mission.t += 0.1; p0.update(); if (p0.t !== was) { at.push(p0.t - was); was = p0.t; } } g.mission.t = T0; g.timeScale = ts; ok('every ' + 2 * k + ' s at x' + k, at.length >= 40 / (2 * k) - 1 && at.every((d) => Math.abs(d - 2 * k) < 0.11)); }
p0.show(true); await go(35); const b = all(); ok('new later', b !== a); log('later:', b, 'after s', Math.round(g.mission.t - t0)); N.shot('4-later'); frame(1);
await go(30); press('#mt-vs'); ok('clicked again: new', all() !== b); press('#mt-map'); ok('MAP tab by click', !p0.on); const c = all(); await go(60); ok('behind the map: still the old figures', all() === c); N.shot('5-map');
const zoom2 = g.minimap.zoom, tab = () => { __key('keydown', 'KeyI'); __key('keyup', 'KeyI'); frame(1); }; tab(); ok('I opens the calculator', p0.on && all() !== c); tab(); ok('I goes back to the map, zoom kept', !p0.on && g.minimap.zoom === zoom2);
log('KEY fails', bad, 'errors', globalThis.__errors || 0);
