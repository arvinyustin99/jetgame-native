window.__jlAutopilot = true;
const r = g.routes.find((q) => q.id === 'KUL-KNO');
await g.startStage(g.pilotStage({ route: (r.variants || [r])[0], slot: 'morning', flightNo: 'JL 990', aircraft: 'b738', dep: 540, open: true }));
g.boarding.finish();
// 30 frames a second, as the web version runs
const pace = (sec) => new Promise((res) => { let n = 0; const t0 = performance.now(); const id = setInterval(() => { T += 1000 / 30; g.nextFrameT = undefined; g.frame(T); n++; if (performance.now() - t0 > sec * 1000) { clearInterval(id); res((n / (performance.now() - t0) * 1000).toFixed(1)); } }, 1000 / 30); });
const f = await pace(28);
return JSON.stringify({ fps: f, phase: g.mission.phase, size: g.renderer.domElement.width + 'x' + g.renderer.domElement.height, weather: g.weather });
