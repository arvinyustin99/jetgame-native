const N = __native, g = __jl.game, gl = __gl, log = (...a) => console.log(...a), sleep = (ms) => new Promise((r) => setTimeout(r, ms));
while (g.state !== 'menu') { if (globalThis.__errors) throw new Error('loading failed'); await sleep(20); }
let tv = 1e6; const FR = 1000 / 60; const med = (a) => { const b = [...a].sort((p, q) => p - q); return b[b.length >> 1]; }, pct = (a, p) => { const b = [...a].sort((x, y) => x - y); return b[Math.min(b.length - 1, Math.floor(b.length * p))]; };
const frame = (flags = 0) => { tv += FR; g.nextFrameT = undefined; __frame(tv, flags); };
const st = () => JSON.parse(N.stats());
