// the sun on the aircraft, its own shadow, the ground shadow, the row of lights: pictures at the gate by day and night, and the cost
N.size(1512, 860, 2); __resize(1512, 860, 2);
for (const slot of ['morning', 'night']) {
  await __app.fly({ route: 'UPG-DPS', auto: true, weather: 'fair', slot, aircraft: 'b788' }); g.boarding.finish(); g.last = tv; g.simStep = () => {};
  const c = g.camera, V = c.position.constructor; let at = null;
  g.updateCamera = () => { if (!at) return; const m = g.model.body.matrixWorld; c.fov = 50; c.up.set(0, 1, 0); c.position.copy(new V(...at[0]).applyMatrix4(m)); c.lookAt(new V(...at[1]).applyMatrix4(m)); c.updateProjectionMatrix(); };
  log(slot, 'clock', g.world.skyClock, 'sun', g.world.sunElev.toFixed(1), 'lamps', [...document.querySelector('#lamps').children].map((l) => l.textContent + (l.classList.contains('on') ? '*' : '')).join(' '));
  for (const [name, ...v] of [['left', [-45, 6, -20], [0, 0, 0]], ['right', [45, 6, -20], [0, 0, 0]], ['top', [20, 25, 45], [0, 0, -5]], ['nose', [-9, 3, -34], [0, 0.5, -20]]]) {
    at = v; for (let i = 0; i < 30; i++) { frame(0); if (i % 5 === 0) await sleep(1); }
    const T = {}; for (const on of [1, 0, 1, 0]) { const s = g.playerAircraft.sun; if (!on) s.render = () => {}; for (let i = 0; i < 14; i++) { frame(1); N.wait(); (T[on] ||= []).push(st().gpu); await sleep(1); } delete s.render; }
    frame(1); N.wait(); N.shot(slot + '-' + name); log(slot, name, 'gpu ms with', med(T[1]).toFixed(2), 'without the map', med(T[0]).toFixed(2));
  }
  delete g.updateCamera; delete g.simStep; g.toMenu(); frame(1);
}
log('errors', globalThis.__errors || 0);
