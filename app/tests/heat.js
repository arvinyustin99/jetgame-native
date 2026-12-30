// what keeps the Mac cool: 30 pictures a second with the autopilot below 5,000 ft too, coarser clouds in Saver, cloud detail that gives way early
const ck = (n, ok, v = '') => log(ok ? 'PASS' : 'FAIL', n, v), A = __app; A.autoSaver = true;
N.size(1512, 860, 2); __resize(1512, 860, 2); g.last = tv; await A.fly({ route: 'FLZ-GNS', weather: 'cloudy', slot: 'morning', aircraft: 'at76', auto: true }); g.boarding.finish();
const real = N.gpuMs; let fake = null; N.gpuMs = () => fake ?? real();
const rate = async (sec) => { let n = 0; for (let i = 0; i < sec * 60; i++) { tv += 1000 / 60; if (__frame(tv, 0)) n++; if (i % 6 === 0) { N.wait(); await sleep(0); } } return n / sec; };
const fly = async (stop) => { const z = () => {}; let n = 0; g.render = g.hud.draw = g.minimap.draw = z; while (!stop() && n++ < 60000 && g.state === 'playing') { tv += 34; g.timeScale = g.canAccelerate() ? 8 : 1; g.nextFrameT = undefined; __frame(tv, 0); if (n % 40 === 0) await sleep(0); } delete g.render; delete g.hud.draw; delete g.minimap.draw; g.timeScale = 1; };
const m = g.mission, ft = () => Math.round(g.ac.agl / 0.3048), look = async (name) => { const T = []; for (let i = 0; i < 30; i++) { frame(1); N.wait(); if (i > 9) T.push(real()); await sleep(0); } N.shot(name); return `${med(T).toFixed(1)} ms at ${N.cloudLines} lines, cloud picture ${g.world.cloudy.fields.rt.height} high`; };
let r = await rate(2); ck('ground 60', r > 55, r);
await fly(() => m.phase === 'ENROUTE' && ft() > 400); r = await rate(1); ck('below 1,000 ft: 60', ft() < 1000 && r > 55, `${r} at ${ft()} ft`);
await fly(() => ft() > 2000); await rate(4); r = await rate(3); const bank = Math.abs(g.ac.phi); ck('autopilot at 2,000 ft: 30', bank > 0.12 || (r > 27 && r < 33), `${r} at ${ft()} ft, bank ${(bank * 57.3).toFixed(1)}`);
const ap = g.autopilot; g.autopilot = null; await rate(2); r = await rate(1); ck('by hand at 2,000 ft: 60', r > 55, `${r} at ${ft()} ft`); g.autopilot = ap;
await fly(() => ft() > 7000); fake = 3; await rate(16); ck('calm chip: full clouds', N.cloudLines === 540, N.cloudLines); g.paused = true; const now = await look('1-full'); g.paused = false;
fake = 10; await rate(5); ck('10 ms: clouds give way', N.cloudLines === 360, N.cloudLines); g.paused = true; const low = await look('2-less'); g.paused = false;
fake = 7.5; await rate(6); ck('7.5 ms: stays, no hunting', N.cloudLines === 360, N.cloudLines); fake = 3; await rate(20); ck('calm again: back to full', N.cloudLines === 540, N.cloudLines);
__power('on battery'); await rate(1); ck('Saver: 270 lines at once', A.saver && N.cloudLines === 270, N.cloudLines); N.size(1512, 860, 1.3); __resize(1512, 860, 1.3); g.paused = true; const sv = await look('3-saver'); g.paused = false; __power(''); N.size(1512, 860, 2); __resize(1512, 860, 2); await rate(1); ck('Saver off: full again', N.cloudLines === 540, N.cloudLines);
log('full', now, '| less', low, '| saver', sv);
log('END', m.phase, 'errors', globalThis.__errors || 0); N.exit(0);
