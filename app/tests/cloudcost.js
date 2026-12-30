// graphics time of the clouds, same clouds each time: the parts one by one against a simpler version
N.size(1512, 860, 2); __resize(1512, 860, 2);
await __app.fly({ route: 'KUL-KNO', auto: true, weather: 'cloudy', slot: 'morning', aircraft: 'b738' }); g.boarding.finish(); g.last = tv; g.simStep = () => {};
const c = g.world.cloudy, F = c.fields, M = c.march; c.setAnchors(c._ap, 4242); __native.cloudLines = 540;
const comp = [M.quad, M.low, M.solid, F.quad, F.solid].map((m) => m.material), full = comp.map((m) => m.fragmentShader), march = F.pass.material, ray = march.fragmentShader;
// a plain one-sample blend and the coarser search for the surface that were used before
const four = (s) => s.replace(/bool cp\(vec2 v\)\{[\s\S]*?return true; \}/, 'bool cp(vec2 v){ vec4 q = textureLod(tCol, v, 0.0); if (q.a < 0.03) return false; cpCol = vec4(q.rgb / q.a, q.a); cpDepth(v); return true; }');
const set = (blend, search) => { comp.forEach((m, i) => { m.fragmentShader = blend ? full[i] : four(full[i]); m.needsUpdate = true; }); march.fragmentShader = search ? ray : ray.replace('r < 8', 'r < 5').replace('if (!back && dp > 0.0)', 'if (!back && dp > 0.0 && t - tp > 1.5 * max(20.0, px))'); march.needsUpdate = true; };
log('found', four(full[0]) !== full[0], ray.includes('r < 8'), ray.includes('if (!back && dp > 0.0)'));
for (const [name, y] of [['low', 300], ['between', 3000], ['high', 7000]]) {
  Object.assign(g.ac, { y, onGround: false, agl: y, V: 150 }); for (let i = 0; i < 30; i++) { frame(1); if (i % 5 === 0) await sleep(1); }
  const T = {};
  const V = [['plain', 0, 0], ['blend', 1, 0], ['both', 1, 1], ['plain again', 0, 0], ['both again', 1, 1]];
  for (let i = 0; i < 40; i++) { frame(1); N.wait(); await sleep(1); } // what is still being built round the new place
  for (let k = 0; k < 4; k++) for (const [v, a, b] of k % 2 ? V.slice().reverse() : V) { set(a, b); for (let i = 0; i < 11; i++) { __native.cloudLines = 540; frame(1); N.wait(); if (i > 3) (T[v] ||= []).push(st().gpu); await sleep(1); } if (!k) N.shot(name + '-' + v); }
  log(name, 'gpu ms', Object.entries(T).map(([k, v]) => k + ' ' + med(v).toFixed(1)).join(', '), 'lines', F.rt && F.rt.height);
}
log('errors', globalThis.__errors || 0);
