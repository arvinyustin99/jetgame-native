log('menu', st().memMB); g.last = tv; await __app.fly({ route: 'KUL-KNO', weather: 'cloudy', slot: 'morning', aircraft: 'b738' }); g.boarding.finish(); log('cruise alt', g.mission.stage.pilot.route.cruise, 'boxes', g.mission.boxes.map((b) => Math.round(b.altFt || 0)).join(' '), 'stage', st().memMB);
g.last = tv; for (let k = 0; k < 4; k++) { const js = [], hud = []; for (let i = 0; i < 100; i++) { frame(0); N.wait(); js.push(__t.js); hud.push(__t.hud); if (i % 20 === 0) await sleep(1); } log('js', med(js).toFixed(1), 'p95', pct(js, 0.95).toFixed(1), 'hud', med(hud).toFixed(1), st().memMB); }
log('PROFILE NOW'); const e = N.now() + 7000; while (N.now() < e) { frame(0); N.wait(); }
log(st());
