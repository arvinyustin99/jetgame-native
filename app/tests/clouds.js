// camera shake in thick cloud: the strength at places in and outside towers and fields, against what the nose camera sees there
let bad = 0; const ok = (name, v) => { if (!v) bad++; log(v ? 'ok  ' : 'FAIL', name); };
await __app.fly({ route: 'KUL-KNO', auto: true, weather: 'cloudy', slot: 'morning', aircraft: 'b738' }); g.boarding.finish(); g.last = tv;
const c = g.world.cloudy, F = c.fields; g.camMode = 'nose'; g.simStep = () => {};
const draw = g.render, go = async (x, y, z) => { Object.assign(g.ac, { x, y, z, onGround: false, agl: 3000, V: 150 }); g.render = () => {}; for (let i = 0; i < 240; i++) frame(1); g.render = draw; for (let i = 0; i < 3; i++) { frame(1); await sleep(2); } return g.cloudShake.strength; };
for (let i = 0; i < 6; i++) { frame(1); await sleep(4); }
// the towers stand only in the regions of massive cloud (40 % of the journey): go to the first place on the route with one in reach
{ const T = c.path; search: for (let i = 1; i < T.length; i++) for (let k = 0; k < 10; k++) { const x = T[i - 1].x + (T[i].x - T[i - 1].x) * k / 10, z = T[i - 1].z + (T[i].z - T[i - 1].z) * k / 10;
  if (c.regions.at(x, z) < 0.9) continue; c.placeCells({ x, y: 3000, z }); if (c.cells.length) { Object.assign(g.ac, { x, y: 3000, z, onGround: false, agl: 3000, V: 150 }); break search; } } }
// how far the camera is moved from its place, in m
const reach = () => { const P = []; for (let i = 0; i < 60; i++) { frame(1); P.push(g.camera.position.y); } return (Math.max(...P) - Math.min(...P)) / 2; };
ok('towers in reach', c.cells.length > 0); const q = c.cells.slice().sort((a, b) => Math.hypot(a.x - g.ac.x, a.z - g.ac.z) - Math.hypot(b.x - g.ac.x, b.z - g.ac.z))[0];
const mid = (q.base + q.top) / 2, h = 0.5, lean = q.lean * h * h, tx = q.x + q.wx * lean, tz = q.z + q.wz * lean;
let k = await go(tx, mid, tz); log('in a tower', k.toFixed(2), 'camera moves', reach().toFixed(3), 'm'); ok('shakes in a tower', k > 0.9); N.shot('1-tower');
g.paused = true; const y0 = g.camera.position.y; for (let i = 0; i < 20; i++) frame(1); ok('still in a pause', Math.abs(g.camera.position.y - y0) < 1e-9); g.paused = false;
k = await go(tx, q.top + 2500, tz); log('above it', k.toFixed(3)); ok('calm above it', k < 0.02); N.shot('2-above');
k = await go(q.x - q.wx * (q.rb + 12000), mid, q.z - q.wz * (q.rb + 12000)); log('beside it', k.toFixed(3)); ok('calm beside it', k < 0.02);
// a field: look for one round the route
const find = (rad) => { for (let r = 0; r < 60; r++) for (let a = 0; a < 24; a++) { const x = g.ac.x + r * 15000 * Math.cos(a / 24 * 6.283), z = g.ac.z + r * 15000 * Math.sin(a / 24 * 6.283), s = F.sample(x, z); if (s.w > 0.85 && (rad ? s.rad > 0.95 : s.rad < 0.05)) return [x, z]; } return null; };
for (const rad of [false, true]) {
  const name = rad ? 'radiatus' : 'congestus', p = find(rad); if (!p) { log(name, 'not found'); continue; }
  const S = []; for (let i = 0; i < 20; i++) { const v = await go(p[0] + (i % 5) * 1000, 1450, p[1] + Math.floor(i / 5) * 1100); N.shot(`3-${name}-${i}`); S.push(+v.toFixed(2)); }
  log(name, 'strength at 20 places', JSON.stringify(S)); ok(name + ': shakes in some places, never more than in a tower', S.some((v) => v > 0.3) && S.every((v) => v <= 0.56));
}
log('KEY fails', bad, 'errors', globalThis.__errors || 0);
