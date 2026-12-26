// the calculator's estimate, opened at moments of steady vertical speed, against the altitude really flown at the waypoint
const T = (id) => document.querySelector(id).textContent, p = g.vsPanel, near = (v) => Math.round(v);
await __app.fly({ route: 'KUL-KNO', auto: true, weather: 'cloudy', slot: 'morning', aircraft: 'b738' }); g.boarding.finish(); g.last = tv; frame(1);
let q = 0, s = null, last = 0, res = []; const t0 = N.now();
while (g.state === 'playing' && N.now() - t0 < 60000) { g.simulate(1); if (++q % 40 === 0) await sleep(1); const M = g.mission, a = g.ac; if (M.phase !== 'ENROUTE' && M.phase !== 'APPROACH') { if (a.onGround && res.length) break; continue; }
  const n = M.nextTarget(a), vs = a.vs / 0.00508; if (s && M.boxIdx !== s.i) { if (s.n > 12) res.push([s.name, s.d.toFixed(1) + ' NM', 'vs ' + near(s.vs), 'from ' + near(s.alt), 'est ' + s.est, 'flown ' + near(last), 'off ' + near(s.est - last), s.note]); s = null; }
  if (n && n.kind === 'box' && (!s || Math.abs(vs - s.vs) > 200)) { p.show(true); s = { i: M.boxIdx, name: n.label, d: n.dist / 1852, vs, alt: a.y / 0.3048, est: +T('#vc-est').replace(/[^\d.-]/g, ''), note: T('#vc-note'), n: 0 }; } if (s) s.n++; last = a.y / 0.3048; }
for (const r of res) log(r.join('  ')); log('state', g.state, g.mission.phase, 'errors', globalThis.__errors || 0);
