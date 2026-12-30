// gate to gate on autopilot, 8x where the game allows it, without drawing; pictures and timings at chosen moments
N.music = ((f) => (n) => { log('music', n || 'quiet', 'phase', g.mission ? g.mission.phase : 'none', 'alt', Math.round(g.ac.y / 0.3048)); })(N.music);
g.last = tv; await __app.fly({ route: 'KUL-KNO', weather: 'cloudy', slot: 'morning', aircraft: 'b738', auto: true }); g.boarding.finish();
const R0 = g.render, H0 = g.hud.draw, M0 = g.minimap.draw, z = () => {}; const skip = (on) => { g.render = on ? z : R0; g.hud.draw = on ? z : H0; g.minimap.draw = on ? z : M0; };
const shot = async (name) => { skip(false); g.timeScale = 1; const js = [], gpu = [], enc = [], hud = []; for (let i = 0; i < 14; i++) { frame(1); await sleep(2); N.wait(); if (i > 3) { js.push(__t.js); hud.push(__t.hud); gpu.push(st().gpu); enc.push(st().enc); } } N.shot(name); log('SHOT', name, 'phase', g.mission.phase, 'alt', Math.round(g.ac.y / 0.3048), 'ms: js', med(js).toFixed(1), 'hud', med(hud).toFixed(1), 'encode', med(enc).toFixed(2), 'gpu', med(gpu).toFixed(1), 'gpu max', Math.max(...gpu).toFixed(1), 'mem', st().memMB); skip(true); };
const m = g.mission, done = new Set(), once = async (k, c) => { if (!done.has(k) && c) { done.add(k); await shot(k); } }; skip(true); let n = 0; const t0 = N.now(); let tt = tv; const alt = () => g.ac.y / 0.3048;
while (g.state === 'playing' && !m.failed && n < 200000) {
  for (let i = 0; i < 40 && g.state === 'playing'; i++) { tt = (tv += 34); if (g.canAccelerate()) g.timeScale = 8; else g.timeScale = 1; g.nextFrameT = undefined; __timers(); g.frame(tt); n++; __app.tick(); }
  await once('1-lineup', m.phase === 'LINEUP' || m.phase === 'TAKEOFF'); await once('2-climb', m.phase === 'ENROUTE' && alt() > 6000); await once('3-cruise', m.phase === 'ENROUTE' && alt() > 22500); await once('4-descent', done.has('3-cruise') && alt() < 9000); await once('5-approach', m.phase === 'APPROACH' && alt() < 1200); await once('6-taxi-in', m.phase === 'TAXI_IN'); await once('7-parking', m.phase === 'PARKING'); await sleep(0);
}
skip(false); g.timeScale = 1; for (let i = 0; i < 40; i++) { frame(1); await sleep(3); } N.shot('8-results');
log('END', g.state, 'failed', m.failed, 'flight time', Math.round(m.t), 'touchdown', JSON.stringify(m.touchdown), 'score', $q('#res-total'), $q('#res-grade'), 'real', Math.round((N.now() - t0) / 1000), 's', 'frames', n, 'errors', globalThis.__errors || 0);
function $q(s) { const e = document.querySelector(s); return e ? e.textContent : ''; }
// then back to the start screen and straight into the return flight
log('mem at the end', st().memMB, 'metal', st().metalMB, 'buf', st().bufMB, 'tex', st().texMB); N.gc(); await sleep(1500); log('after clean-up', st().memMB);
document.querySelector('#btn-res-menu').click(); for (let i = 0; i < 20; i++) { frame(1); await sleep(5); } log('state', g.state); N.shot('9-menu');
await __app.fly({ route: 'KNO-KUL', auto: false, slot: 'night' }); g.boarding.finish(); g.last = tv; for (let i = 0; i < 70; i++) { frame(1); await sleep(4); } N.shot('10-kno-night'); log('second flight', g.stage.name, JSON.stringify(st()), 'errors', globalThis.__errors || 0);
