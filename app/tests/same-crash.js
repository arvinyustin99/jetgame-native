// the same flight with the same luck: positions, texts and pictures, to compare two versions of the script
let sd = 12345; const rnd = () => { sd = (Math.imul(sd, 1664525) + 1013904223) >>> 0; return sd / 4294967296; }; Math.random = rnd;
const Dt = Date.now; Date.now = () => 1.79e12;
const q = (s) => { const e = document.querySelector(s); return e ? e.textContent.replace(/\s+/g, ' ').trim() : ''; }, f3 = (v) => (+v).toFixed(3);
const state = (k) => { const a = g.ac, c = g.camera; log('=', k, g.state, g.mission ? g.mission.phase : '-', [a.x, a.y, a.z, a.psi, a.theta, a.phi, a.V].map(f3).join(' '), 'cam', c.position.toArray().map(f3).join(' '), c.quaternion.toArray().map(f3).join(' '), f3(c.fov), '|', ['#topbar', '#target', '#advice', '#hint', '#lv-thr', '#lv-brk', '#bt-gear', '#bt-flap', '#bt-pbrk', '#toasts', '#vcard'].map(q).join(' ; ')); };
g.last = tv; const step = async (n, draw = 0) => { for (let i = 0; i < n; i++) { tv += 34; g.nextFrameT = undefined; __timers(); __app.tick(); if (draw) __frame(tv, 1); else g.frame(tv); if (draw && i % 4 === 0) await sleep(2); } };
const R0 = g.render, H0 = g.hud.draw, M0 = g.minimap.draw, z = () => {}, skip = (on) => { g.render = on ? z : R0; g.hud.draw = on ? z : H0; g.minimap.draw = on ? z : M0; };
const pic = async (n) => { skip(false); g.timeScale = 1; await step(12, 1); N.wait(); N.shot(n); skip(true); };
const texts = (n) => { for (const s of ['#menu', '#stages', '#tods', '#wxs', '#aircraft', '#liveries', '#board', '#pil-status', '#cs-sum', '#records', '#pause']) log('T', n, s, q(s)); };
texts('menu');
await __app.fly({ route: 'HLP-BDO', weather: 'fair', slot: 'night', aircraft: 'at76', auto: false }).catch((e) => log('fly', e.message)); sd = 99; g.boarding.finish(); await step(40); g.input.keys.add('KeyB'); await step(20); state('rear'); g.input.keys.clear(); await pic('d-night');
g.ac.crash('test crash'); await step(80); await sleep(100); state('crash'); log('T', q('#crash-reason'), q('#crash-score')); await pic('e-crash'); g.toMenu(); state('menu again'); log('errors', globalThis.__errors || 0);
