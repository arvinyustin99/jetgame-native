// thrust panel: drawn every frame in Saver and in Full, levers still take the mouse; N: all, no music, silent; the real sound output, turned down to nothing
await __app.fly({ route: 'KUL-KNO', auto: false, weather: 'cloudy', slot: 'morning', aircraft: 'b738' }); g.boarding.finish(); g.last = tv;
let P = 0, C = 0; const c0 = __ui.controls.bind(__ui), d0 = __ui.draw.bind(__ui); __ui.controls = () => { P++; return c0(); }; __ui.draw = (t) => { C++; return d0(t); };
for (const s of [false, true]) { __app.saver = s; P = C = 0; for (let i = 0; i < 60; i++) { g.input.throttle = Math.min(1, i / 60); frame(0); await sleep(3); } log('KEY', s ? 'Saver' : 'Full', '60 frames: panel', P, 'cards', C); if (s) N.shot('panel'); }
const h = __ui.panelHits.filter((q) => q[5] === 'lever'); log('KEY levers', h.length, JSON.stringify(h.map((q) => q.slice(0, 4).map(Math.round))));
const t0 = g.input.throttle; __mouse('pointerdown', h[0][0] + h[0][2] / 2, h[0][1] + h[0][3] * 0.8); __mouse('pointerup', h[0][0] + 5, h[0][1] + h[0][3] * 0.8); frame(0); log('KEY lever by mouse: throttle', t0.toFixed(2), '->', g.input.throttle.toFixed(2));
for (let i = 0; i < 4; i++) { log('KEY sound', 'music', __app.music, 'effects', !g.audio.muted); __key('keydown', 'KeyN'); __key('keyup', 'KeyN'); frame(0); }
const a = N.audTime(), r = N.now(); await sleep(1500); log('KEY sound output runs: seconds mixed', (N.audTime() - a).toFixed(2), 'in', ((N.now() - r) / 1000).toFixed(2), 'parts', N.audNodes(), 'errors', globalThis.__errors || 0);
{ const a = N.audTime(); await sleep(2500); log('KEY still counting without frames', (N.audTime() - a).toFixed(1)); }
