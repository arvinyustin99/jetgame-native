// the same flight with the same luck: positions, texts and pictures, to compare two versions of the script
let sd = 12345; const rnd = () => { sd = (Math.imul(sd, 1664525) + 1013904223) >>> 0; return sd / 4294967296; }; Math.random = rnd;
const Dt = Date.now; Date.now = () => 1.79e12;
const q = (s) => { const e = document.querySelector(s); return e ? e.textContent.replace(/\s+/g, ' ').trim() : ''; }, f3 = (v) => (+v).toFixed(3);
const state = (k) => { const a = g.ac, c = g.camera; log('=', k, g.state, g.mission ? g.mission.phase : '-', [a.x, a.y, a.z, a.psi, a.theta, a.phi, a.V].map(f3).join(' '), 'cam', c.position.toArray().map(f3).join(' '), c.quaternion.toArray().map(f3).join(' '), f3(c.fov), '|', ['#topbar', '#target', '#advice', '#hint', '#lv-thr', '#lv-brk', '#bt-gear', '#bt-flap', '#bt-pbrk', '#toasts', '#vcard'].map(q).join(' ; ')); };
g.last = tv; const step = async (n, draw = 0) => { for (let i = 0; i < n; i++) { tv += 34; g.nextFrameT = undefined; __timers(); __app.tick(); if (draw) __frame(tv, 1); else g.frame(tv); if (draw && i % 4 === 0) await sleep(2); } };
const R0 = g.render, H0 = g.hud.draw, M0 = g.minimap.draw, z = () => {}, skip = (on) => { g.render = on ? z : R0; g.hud.draw = on ? z : H0; g.minimap.draw = on ? z : M0; };
const pic = async (n) => { skip(false); g.timeScale = 1; await step(12, 1); N.wait(); N.shot(n); skip(true); };
const texts = (n) => { for (const s of ['#menu', '#stages', '#tods', '#wxs', '#aircraft', '#liveries', '#board', '#pil-status', '#cs-sum', '#records', '#pause']) log('T', n, s, q(s)); };
const s0 = g.customStage(); log('stage', s0.name, s0.subtitle, q('#cs-sum'));
for (const [ap, mode] of [['BDO', 'landing'], ['DPS', 'takeoff'], ['CGK', 'taxi']]) { Object.assign(g.customForm, { ap, mode, rw: 'random', proc: 'random', gate: 'random', seed: 4242 }); const s2 = g.customStage(); log('stage', ap, mode, s2.name, s2.desc, JSON.stringify(s2.start)); }
Object.assign(g.customForm, { ap: 'BDO', mode: 'landing', seed: 4242 }); window.__jlAutopilot = true; await g.startStage(g.customStage()); sd = 5; skip(true); state('start'); let n = 0; while (g.state === 'playing' && n < 9000) { g.timeScale = g.canAccelerate() ? 4 : 1; await step(30); n += 30; if (n % 900 === 0) { state(n); await sleep(0); } }
state('end'); for (let i = 0; i < 4; i++) { await step(30); await sleep(50); } for (const s of ['#res-stage', '#res-total', '#res-rows', '#res-pens', '#res-replay-sum']) log('T', s, q(s)); await pic('f-results'); g.toMenu(); texts('after'); log('errors', globalThis.__errors || 0);
