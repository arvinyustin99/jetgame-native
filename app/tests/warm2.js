// FLZ-GNS, Cloudy, ATR 72: graphics time at moments of the flight, whole and with parts changed (same picture each time)
const W = 1512, H = 860; N.size(W, H, 2); __resize(W, H, 2);
g.last = tv; await __app.fly({ route: 'FLZ-GNS', weather: 'cloudy', slot: 'morning', aircraft: 'at76', auto: true }); g.boarding.finish();
const c = g.world.cloudy, F = c.fields, M = c.march, m = g.mission, z = () => {};
const R0 = g.render, H0 = g.hud.draw, M0 = g.minimap.draw, skip = (on) => { g.render = on ? z : R0; g.hud.draw = on ? z : H0; g.minimap.draw = on ? z : M0; };
const low = (a) => pct(a, 0.3); let size = 1; const setScale = (s) => { if (s === size) return; size = s; N.size(W, H, 2 * s); __resize(W, H, 2 * s); };
const S = { fields: F.any }, march = F.pass.material, ray = march.fragmentShader;
const sun = g.playerAircraft.sun, sr = sun && sun.render; const rep = (f, t) => (s) => { if (!s.includes(f)) throw new Error('not found ' + f); return s.replace(f, t); };
const shaders = { near: rep('FAR = 170000.0', 'FAR = 90000.0')(ray), sun3: rep('i < 5; i++) { // toward', 'i < 3; i++) { // toward')(ray), steps: rep('t += d > 9000.0 ? max(400.0, t * 0.015) : max(d * 0.75, max(35.0, t * mix(0.028, 0.06,', 't += d > 9000.0 ? max(800.0, t * 0.03) : max(d * 0.9, max(60.0, t * mix(0.045, 0.08,')(ray) };
// [lines, clouds, picture size, change]
const V = { 'as now 540': [540, 1, 1], '360': [360, 1, 1], '270': [270, 1, 1], 'no clouds': [540, 0, 1], 'fields only': [540, 1, 1, 'nohats'], 'hats only': [540, 1, 1, 'nofields'], 'no aircraft shadow': [540, 1, 1, 'nosun'], 'view 90 km': [540, 1, 1, 'near'], '3 sun steps': [540, 1, 1, 'sun3'], 'longer steps': [540, 1, 1, 'steps'], 'saver 540': [540, 1, 0.65], 'saver 360': [360, 1, 0.65], 'saver 270': [270, 1, 0.65] };
const shot = async (name) => { skip(false); g.timeScale = 1; const T = {}, step = g.simStep, any = F.any, hats = F.hats; g.simStep = z;
  for (let i = 0; i < 12; i++) { frame(1); N.wait(); await sleep(1); }
  const L = Object.entries(V);
  for (let k = 0; k < 4; k++) for (const [v, [lines, on, sc, ch]] of k % 2 ? L.slice().reverse() : L) {
    setScale(sc); F.show = !!on; M.on.march = !!on; F.any = ch === 'nofields' ? false : any; F.hats = ch === 'nohats' ? false : hats; if (sun) sun.render = ch === 'nosun' ? z : sr;
    const want = shaders[ch] || ray; if (march.fragmentShader !== want) { march.fragmentShader = want; march.needsUpdate = true; }
    for (let i = 0; i < 9; i++) { N.cloudLines = lines; frame(1); N.wait(); if (i > 2) (T[v] ||= []).push(st().gpu); } await sleep(0); }
  setScale(1); F.show = true; M.on.march = true; F.any = any; F.hats = hats; if (sun) sun.render = sr; march.fragmentShader = ray; march.needsUpdate = true;
  log('SHOT', name, 'alt ft', Math.round(g.ac.y / 0.3048), 'fields', any, 'hats', hats, 'towers', M.nView, '| gpu ms:', Object.entries(T).map(([k, v]) => `${k} ${med(v).toFixed(1)} (${pct(v, 0.2).toFixed(1)})`).join('; '));
  g.simStep = step; skip(true); };
const done = new Set(), alt = () => g.ac.y / 0.3048, once = async (k, cond) => { if (!done.has(k) && cond) { done.add(k); await shot(k); } };
skip(true); let n = 0, enr = 0, hi = 0, tot = 0, last = m.t; const t0 = N.now();
while (g.state === 'playing' && !m.failed && n < 200000 && N.now() - t0 < 60000 && !done.has('7-approach')) {
  for (let i = 0; i < 40 && g.state === 'playing'; i++) { tv += 34; g.timeScale = g.canAccelerate() ? 8 : 1; g.nextFrameT = undefined; __timers(); g.frame(tv); n++; __app.tick(); }
  const dt = m.t - last; last = m.t; tot += dt; if (m.phase === 'ENROUTE') { enr += dt; if (g.ac.agl >= 1524) hi += dt; }
  await once('2-climb-1000', m.phase === 'ENROUTE' && alt() > 1000); 
  await once('4-cruise', hi > 240); await once('7-approach', m.phase === 'APPROACH' && alt() < 1000); await sleep(0);
}
log('END', g.state, 'phase', m.phase, 'flight min', (tot / 60).toFixed(1), 'enroute', (enr / 60).toFixed(1), 'above 5000 ft agl', (hi / 60).toFixed(1), 'cruise', m.stage && m.stage.pilot.route.cruise, 'real s', Math.round((N.now() - t0) / 1000), 'errors', globalThis.__errors || 0);
N.exit(0);
