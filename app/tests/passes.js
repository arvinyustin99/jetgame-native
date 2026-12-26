g.last = tv; await __app.fly({ route: 'KUL-KNO', weather: 'cloudy', slot: 'morning', aircraft: 'b738' }); g.last = tv; g.boarding.finish(); for (let i = 0; i < 60; i++) { frame(1); await sleep(5); }
N.profile(1); for (let i = 0; i < 10; i++) frame(1); log('10 frames, ms per pass:', N.profile(0)); for (let i = 0; i < 10; i++) frame(1); N.wait(); log(st());
const cp = g.camera.position; log('cam', cp.x, cp.y, cp.z, g.camera.fov);
