// the town from Lantau to Central (HKG) and that of 1998 (LRK): pictures and graphics time
N.size(1280, 720, 2); __resize(1280, 720, 2);
const at = async (ap) => { if (g.state !== 'menu') g.toMenu(); g.customForm = { ap, mode: 'taxi', rw: 'random', proc: 'random', gate: 'random', seed: 7 }; g.weather = 'fair'; g.scenarioTod = 'noon'; const t0 = performance.now(); await g.startStage(g.customStage()); if (g.boardingActive) g.boarding.finish(); g.simStep = () => {}; const c = g.world.city; log(ap, 'loaded in', (performance.now() - t0).toFixed(0), 'ms, old', c.old, 'parts', c.tiles.length); };
const look = async (n, la, lo, y, ta, to, ty) => { const F = g.world.city.F, X = (l) => (l - F.lon) * F.mLon + F.x, Z = (l) => -(l - F.lat) * F.mLat + F.z; Object.assign(g.ac, { x: X(lo), z: Z(la), y, onGround: false }); g.debugCam = { x: X(lo) + 60, y: y + 20, z: Z(la) + 60, tx: X(to), ty, tz: Z(ta) }; const T = []; for (let i = 0; i < 60; i++) { frame(1); N.wait(); if (i > 45) T.push(st().gpu); await sleep(1); } N.shot(n); log(n, 'gpu ms', med(T).toFixed(1)); };
await at('HKG');
await look('tsingma', 22.341, 114.062, 230, 22.351, 114.076, 60); await look('kwai', 22.345, 114.095, 450, 22.33, 114.125, 50); await look('sc', 22.3335, 114.107, 200, 22.327, 114.117, 90); await look('central', 22.296, 114.145, 260, 22.283, 114.162, 120);
await at('LRK'); await look('old', 22.345, 114.105, 400, 22.325, 114.12, 0);
log('errors', globalThis.__errors || 0);
