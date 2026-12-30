N.size(900, 512, 1); __resize(900, 512, 1);
await __app.fly({ route: 'UPG-DPS', auto: true, weather: 'fair', slot: 'morning', aircraft: 'b788' }); g.boarding.finish(); g.last = tv; g.simStep = () => {};
const c = g.camera, V = c.position.constructor; g.updateCamera = () => { const m = g.model.body.matrixWorld; c.up.set(0, 1, 0); c.position.copy(new V(20, 25, 45).applyMatrix4(m)); c.lookAt(new V(0, 0, -5).applyMatrix4(m)); };
const go = async (n) => { for (let i = 0; i < 12; i++) { frame(1); await sleep(2); } N.wait(); N.shot(n); };
const look = (t) => { const seen = new Set(); g.model.root.traverse((o) => { if (o.isMesh) for (const m of [].concat(o.material)) { const i = m.map && m.map.image; if (!i || seen.has(m) || !i.getContext) continue; seen.add(m); const x = i.getContext('2d'), a = []; for (const [u, v] of [[.2, .2], [.5, .5], [.8, .3], [.3, .8]]) a.push([...x.getImageData(i.width * u | 0, i.height * v | 0, 1, 1).data].join('/')); log(t, i.width + 'x' + i.height, a.join('  ')); } }); };
look('first'); await sleep(500); g.playerAircraft.setLivery(g.livery); look('again'); await go('1-again');
for (const a of ['b38m', 'a359', 'b738']) { g.playerAircraft.setAircraft(a); look(a); await go(a); }
log('errors', globalThis.__errors || 0);
