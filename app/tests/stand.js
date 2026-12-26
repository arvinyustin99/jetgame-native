log('menu ready', st());
g.last = tv; const t0 = N.now(); await __app.fly({ route: 'KUL-KNO', weather: 'cloudy', slot: 'morning', aircraft: 'b738' }); log('stage', Math.round(N.now() - t0), 'ms', g.stage.name, g.stage.subtitle);
g.last = tv; for (let i = 0; i < 20; i++) { frame(1); await sleep(5); } N.shot('board');
g.boarding.finish(); for (let i = 0; i < 60; i++) { frame(1); await sleep(5); }
for (let i = 0; i < 3; i++) frame(1); N.shot('stand'); log(JSON.stringify(gl.stats), st(), JSON.stringify(__t), 'errors', globalThis.__errors || 0);
