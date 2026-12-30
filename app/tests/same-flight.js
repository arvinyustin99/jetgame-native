// the same flight with the same luck: positions, texts and pictures, to compare two versions of the script
let sd = 12345; const rnd = () => { sd = (Math.imul(sd, 1664525) + 1013904223) >>> 0; return sd / 4294967296; }; Math.random = rnd;
const Dt = Date.now; Date.now = () => 1.79e12;
const q = (s) => { const e = document.querySelector(s); return e ? e.textContent.replace(/\s+/g, ' ').trim() : ''; }, f3 = (v) => (+v).toFixed(3);
const state = (k) => { const a = g.ac, c = g.camera; log('=', k, g.state, g.mission ? g.mission.phase : '-', [a.x, a.y, a.z, a.psi, a.theta, a.phi, a.V].map(f3).join(' '), 'cam', c.position.toArray().map(f3).join(' '), c.quaternion.toArray().map(f3).join(' '), f3(c.fov), '|', ['#topbar', '#target', '#advice', '#hint', '#lv-thr', '#lv-brk', '#bt-gear', '#bt-flap', '#bt-pbrk', '#toasts', '#vcard'].map(q).join(' ; ')); };
g.last = tv; const step = async (n, draw = 0) => { for (let i = 0; i < n; i++) { tv += 34; g.nextFrameT = undefined; __timers(); __app.tick(); if (draw) __frame(tv, 1); else g.frame(tv); if (draw && i % 4 === 0) await sleep(2); } };
const R0 = g.render, H0 = g.hud.draw, M0 = g.minimap.draw, z = () => {}, skip = (on) => { g.render = on ? z : R0; g.hud.draw = on ? z : H0; g.minimap.draw = on ? z : M0; };
const pic = async (n) => { skip(false); g.timeScale = 1; await step(12, 1); N.wait(); N.shot(n); skip(true); };
const texts = (n) => { for (const s of ['#menu', '#stages', '#tods', '#wxs', '#aircraft', '#liveries', '#board', '#pil-status', '#cs-sum', '#records', '#pause']) log('T', n, s, q(s)); };
texts('menu'); g.setMenuMode('pilot'); await sleep(100); texts('pilot'); g.setMenuMode('scenario'); await sleep(300);
await __app.fly({ route: 'HLP-BDO', weather: 'cloudy', slot: 'morning', aircraft: 'at76', auto: true }).catch((e) => log('fly', e.message)); state('start'); sd = 777; g.boarding.finish(); skip(true); await step(60); state('taxi');
for (const cam of ['nose', 'fin', 'belly', 'chase']) { g.handleEvent('camera'); await step(30); state('cam ' + cam); }
g.handleEvent('speedCard'); g.handleEvent('mapTab'); await step(20); state('keys'); g.handleEvent('mapTab'); await pic('a-taxi');
let n = 0, seen = ''; while (g.state === 'playing' && n < 60000) { g.timeScale = g.canAccelerate() ? 4 : 1; await step(30); n += 30; if (n % 900 === 0) { state(n); await sleep(0); } if (g.mission.phase !== seen) { seen = g.mission.phase; state('phase ' + seen); await pic('b-' + seen); } if (n === 9000) await pic('c-9000'); }
state('end'); for (let i = 0; i < 4; i++) { await step(30); await sleep(50); } for (const s of ['#res-stage', '#res-total', '#res-rows', '#res-pens', '#res-miles', '#res-replay-sum']) log('T', s, q(s));
log('REC', JSON.stringify((g.records.history || g.records.sessions || []).slice(-1))); g.toMenu(); await sleep(300); texts('after');
await __app.fly({ route: 'HLP-BDO', weather: 'fair', slot: 'night', aircraft: 'at76', auto: false }).catch((e) => log('fly', e.message)); sd = 99; g.boarding.finish(); await step(40); g.input.keys.add('KeyB'); await step(20); state('rear'); g.input.keys.clear(); await pic('d-night');
g.ac.crash('test crash'); await step(80); await sleep(100); state('crash'); log('T', q('#crash-reason'), q('#crash-score')); await pic('e-crash'); g.toMenu(); state('menu again'); log('errors', globalThis.__errors || 0);
