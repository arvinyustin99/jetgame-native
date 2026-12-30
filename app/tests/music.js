N.music = (n) => log('music', n || 'quiet', 'phase', g.mission && g.mission.phase, 'alt', Math.round(g.ac.y / 0.3048), 'sun', g.gameClock && (g.localClock().sun / 60).toFixed(1));
g.last = tv; await __app.fly({ route: 'KUL-KNO', weather: 'fair', slot: 'morning', aircraft: 'b738', auto: true }); g.boarding.finish(); g.render = g.hud.draw = g.minimap.draw = () => {};
const m = g.mission; let n = 0, last = -999; log('pilot', !!m.stage.pilot, 'cruise', m.stage.pilot && m.stage.pilot.route.cruise, 'boxes', m.boxes.map((b) => Math.round(b.altFt || 0) + b.kind[0]).join(' '));
while (g.state === 'playing' && !m.failed && n < 200000) { for (let i = 0; i < 40 && g.state === 'playing'; i++) { tv += 34; g.timeScale = g.canAccelerate() ? 8 : 1; g.nextFrameT = undefined; __timers(); g.frame(tv); n++; __app.tick(); }
  if (m.phase === 'ENROUTE' && m.t - last > 120) { last = m.t; log('t', Math.round(m.t), 'alt', Math.round(g.ac.y / 0.3048), 'vs', Math.round(g.ac.vs / 0.00508), JSON.stringify(m.music)); } await sleep(0); }
log('END', g.state, 'errors', globalThis.__errors || 0);
