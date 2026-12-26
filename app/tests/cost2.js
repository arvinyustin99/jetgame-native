g.last = tv; await __app.fly({ route: 'KUL-KNO', weather: 'cloudy', slot: 'morning', aircraft: 'b738' }); g.last = tv; g.boarding.finish(); for (let i = 0; i < 60; i++) { frame(1); await sleep(5); }
const T = (n = 12) => { const a = []; for (let i = 0; i < n + 2; i++) { frame(1); N.wait(); if (i > 1) a.push(st().gpu); } return med(a).toFixed(1); };
log('clouds', N.cloudLines, 'gpu', T()); N.shot('c' + N.cloudLines); g.world.cloudy.group.visible = false; const f = g.world.cloudy.fields.render; g.world.cloudy.fields.render = () => {}; log('no clouds', T());
