const HALF = 1;
// starts one flight and draws it: errors, triangles, picture
const tryOne = async (name, o) => { const e0 = globalThis.__errors || 0, t0 = N.now(); let err = ''; try { await __app.fly({ auto: true, weather: 'fair', slot: 'morning', ...o }); g.boarding.finish(); g.last = tv; for (let i = 0; i < 12; i++) { frame(1); await sleep(1); } } catch (e) { err = String(e && e.message || e); } const s = st(); const bad = err || (globalThis.__errors || 0) > e0 || g.state !== 'playing' || !Number.isFinite(g.ac.x) || !(g.mission.boxes.length > 1) || g.spec.id !== o.aircraft;
  log(bad ? 'BAD' : 'ok', name, 'type', g.spec.id, 'stage', g.stage.from + '-' + g.stage.to, 'boxes', g.mission.boxes.length, 'gpu', s.gpu, 'mem', s.memMB, 'load', ((N.now() - t0) / 1000).toFixed(1) + 's', err); return !bad; };
const back = async () => { document.querySelector('#btn-exit') && 0; g.state = 'results'; };
const all = g.routes.map((r) => r.id), ids = [...new Set(g.routes.map((r) => r.from))].sort(); log('routes', all.length, 'airports with departures', ids.length); let ok = 0, n = 0;
for (const a of ids.filter((q, i) => i % 2 === HALF)) { const r = g.routes.find((q) => q.from === a); n++; if (await tryOne(r.id, { route: r.id, aircraft: /DTB|FLZ|GNS|IAX|BRG/.test(r.id) ? 'at76' : 'b738' })) ok++; N.shot(a); await back(); } log('SUM', ok, 'of', n);
