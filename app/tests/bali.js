// Bali: pictures from places round the island (day, or --slot in SLOT), the ground under the lakes and roads, the cost of a picture
let bad = 0; const ok = (name, v) => { if (!v) bad++; log(v ? 'ok  ' : 'FAIL', name); };
N.size(1512, 860, 2); __resize(1512, 860, 2); const SLOT = globalThis.SLOT || 'morning';
await __app.fly({ route: 'SUB-DPS', auto: true, weather: 'fair', slot: SLOT, aircraft: 'b738' }); g.boarding.finish(); g.last = tv; g.simStep = () => {};
const LAT0 = -0.3, LON0 = 101, KX = 111320 * Math.cos(LAT0 * Math.PI / 180), KZ = 110574, xz = (la, lo) => [(lo - LON0) * KX, -(la - LAT0) * KZ], F = g.world.field || g.field, c = g.camera;
let aim = null; g.updateCamera = () => { if (!aim) return; const p = aim; c.fov = 55; c.position.set(p.x, p.y, p.z); c.up.set(0, 1, 0); c.lookAt(p.x + p.look[0] * 1000, p.y + p.look[1] * 1000, p.z + p.look[2] * 1000); c.updateProjectionMatrix(); c.updateMatrixWorld(); };
// the camera at la, lo, h m above the sea, looking to bearing b and down by d degrees
const place = (la, lo, h, b, d) => { const [x, z] = xz(la, lo), r = Math.PI / 180, gy = Math.max(0, F.height(x, z)); return { x, z, y: Math.max(h, gy + 60), agl: Math.max(60, h - gy), look: [Math.sin(b * r) * Math.cos(d * r), -Math.sin(d * r), -Math.cos(b * r) * Math.cos(d * r)] }; };
const VIEWS = [
  ['1-bay', -8.80, 115.10, 900, 60, 8], ['2-toll', -8.755, 115.185, 250, 100, 10], ['3-kuta', -8.76, 115.10, 700, 50, 10], ['4-denpasar', -8.70, 115.20, 600, 0, 14],
  ['5-ubud', -8.56, 115.24, 900, 20, 12], ['6-batur', -8.34, 115.36, 2300, 10, 12], ['7-agung', -8.45, 115.42, 2600, 40, 4], ['8-bratan', -8.33, 115.18, 1900, 340, 10],
  ['9-tabanan', -8.62, 115.03, 800, 20, 9], ['10-penida', -8.62, 115.45, 1500, 150, 12], ['11-negara', -8.40, 114.60, 1200, 20, 10], ['12-high', -8.95, 115.15, 10500, 15, 14], ['13-nusadua', -8.83, 115.26, 500, 300, 10], ['14-singaraja', -8.05, 115.08, 800, 170, 8],
  ['15-dps', -8.785, 115.145, 700, 25, 14], ['16-deck', -8.768, 115.197, 45, 350, 4], ['17-bypass', -8.706, 115.236, 160, 20, 14], ['18-final', -8.747, 115.09, 260, 88, 3], ['19-beach', -8.735, 115.150, 250, 20, 10]];
const pick = globalThis.PICK ? VIEWS.filter((v) => globalThis.PICK.includes(v[0])) : VIEWS;
for (const [name, ...v] of pick) {
  const p = place(...v); Object.assign(g.ac, { x: p.x - p.look[0] * 1500, y: p.y + 200, z: p.z - p.look[2] * 1500, onGround: false, agl: p.agl, V: 120 });
  aim = p;
  for (let i = 0; i < 40; i++) { frame(0); if (i % 5 === 0) await sleep(1); }
  const a = []; for (let i = 0; i < 12; i++) { frame(1); N.wait(); a.push(st().gpu); await sleep(1); } N.shot(name); log(name, 'height', Math.round(p.y), 'm, gpu', med(a).toFixed(1), 'ms');
}
log('KEY fails', bad, 'errors', globalThis.__errors || 0);
