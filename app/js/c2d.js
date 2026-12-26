// Canvas 2D as a recorder: calls become numbers, CoreGraphics replays them (Canvas.swift), for the HUD on another thread.
const N = globalThis.__native;
const fin = typeof FinalizationRegistry === 'function' ? new FinalizationRegistry((id) => N.c2dDel(id)) : null;
let cid = 1;
// browsers ignore calls with numbers that are not finite; so does this (the replay checks the points)
let told = 0; const nan = (w) => { if (told++ < 3) N.log('not a number in ' + w + ' ' + (new Error().stack || '').split('\n').slice(2, 6).join(' < ')); };
const NAMED = { white: [255, 255, 255, 1], black: [0, 0, 0, 1], transparent: [0, 0, 0, 0], red: [255, 0, 0, 1], none: [0, 0, 0, 0], gray: [128, 128, 128, 1], grey: [128, 128, 128, 1], yellow: [255, 255, 0, 1], orange: [255, 165, 0, 1], green: [0, 128, 0, 1], blue: [0, 0, 255, 1], cyan: [0, 255, 255, 1] };
const cc = new Map();
export function color(s) {
  let c = cc.get(s); if (c) return c; s = String(s).trim(); let m;
  if (s[0] === '#') { let h = s.slice(1); if (h.length < 6) h = [...h].map((q) => q + q).join(''); const v = parseInt(h.slice(0, 6), 16); c = [(v >> 16) & 255, (v >> 8) & 255, v & 255, h.length === 8 ? parseInt(h.slice(6), 16) / 255 : 1]; } else if ((m = /^rgba?\(([^)]*)\)/.exec(s))) { const p = m[1].split(/[\s,/]+/).filter(Boolean).map((q, i) => (q.endsWith('%') ? parseFloat(q) * (i < 3 ? 2.55 : 0.01) : +q)); c = [p[0], p[1], p[2], p[3] === undefined ? 1 : p[3]]; } else if ((m = /^hsla?\(([^)]*)\)/.exec(s))) {
    const p = m[1].split(/[\s,/]+/).filter(Boolean).map(parseFloat), h = ((p[0] % 360) + 360) % 360, S = p[1] / 100, L = p[2] / 100, f = (n) => { const k = (n + h / 30) % 12, a = S * Math.min(L, 1 - L); return 255 * (L - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))); }; c = [f(0), f(8), f(4), p[3] === undefined ? 1 : p[3]];
  } else c = NAMED[s.toLowerCase()] || (N.log('colour? ' + s), [255, 0, 255, 1]);
  c = [c[0] / 255, c[1] / 255, c[2] / 255, c[3]]; if (cc.size > 20000) cc.clear(); cc.set(s, c); return c;
}
export class Gradient { constructor(k, a) { this.k = k; this.a = a; this.s = []; } addColorStop(t, c) { this.s.push(t, ...color(c)); } }
const CAPS = { butt: 0, round: 1, square: 2 }, JOINS = { miter: 0, round: 1, bevel: 2 }, AL = { left: 0, start: 0, center: 1, right: 2, end: 2 }, BL = { alphabetic: 0, middle: 1, top: 2, hanging: 2, bottom: 3, ideographic: 3 };
const DEF = () => ({ fillStyle: '#000000', strokeStyle: '#000000', lineWidth: 1, lineCap: 'butt', lineJoin: 'miter', miterLimit: 10, lineDashOffset: 0, font: '10px sans-serif', textAlign: 'start', textBaseline: 'alphabetic', globalAlpha: 1, shadowBlur: 0, shadowColor: 'rgba(0,0,0,0)', shadowOffsetX: 0, shadowOffsetY: 0, imageSmoothingEnabled: true, letterSpacing: '0px', dash: [], globalCompositeOperation: 'source-over', filter: 'none', imageSmoothingQuality: 'low', direction: 'ltr', fontKerning: 'auto' });
export class CanvasRenderingContext2D {
  constructor(c) { this.canvas = c; this.b = new Float64Array(1024); this.n = 0; this.s = []; this.S = DEF(); this.stack = []; this.m = [1, 0, 0, 1, 0, 0]; }
  _reset() { this.n = 0; this.s = []; this.S = DEF(); this.stack = []; this.m = [1, 0, 0, 1, 0, 0]; }
  _o(op, ...a) { let n = this.n; if (n + a.length + 1 > this.b.length) { const q = new Float64Array(Math.max(this.b.length * 2, n + a.length + 64)); q.set(this.b); this.b = q; } const b = this.b; b[n++] = op; for (let i = 0; i < a.length; i++) b[n++] = a[i]; this.n = n; if (n > 60000 && !this.canvas.__live) this.canvas.__flush(); }
  _str(s) { this.s.push(s); return this.s.length - 1; }
  save() { this.stack.push([{ ...this.S }, this.m]); this._o(0); } restore() { const q = this.stack.pop(); if (q) { this.S = q[0]; this.m = q[1]; this._o(1); } }
  _t(a, b, c, d, e, f) { if (!Number.isFinite(a + b + c + d + e + f)) { nan('transform'); return; } const m = this.m; this.m = [m[0] * a + m[2] * b, m[1] * a + m[3] * b, m[0] * c + m[2] * d, m[1] * c + m[3] * d, m[0] * e + m[2] * f + m[4], m[1] * e + m[3] * f + m[5]]; this._o(2, ...this.m); }
  setTransform(a, b, c, d, e, f) { if (typeof a === 'object') ({ a, b, c, d, e, f } = a); if (a !== undefined && !Number.isFinite(a + b + c + d + e + f)) { nan('setTransform'); return; } this.m = a === undefined ? [1, 0, 0, 1, 0, 0] : [a, b, c, d, e, f]; this._o(2, ...this.m); } resetTransform() { this.setTransform(1, 0, 0, 1, 0, 0); } getTransform() { const [a, b, c, d, e, f] = this.m; return { a, b, c, d, e, f }; }
  transform(a, b, c, d, e, f) { this._t(a, b, c, d, e, f); } translate(x, y) { this._t(1, 0, 0, 1, x, y); } scale(x, y) { this._t(x, 0, 0, y, 0, 0); } rotate(r) { const c = Math.cos(r), s = Math.sin(r); this._t(c, s, -s, c, 0, 0); }
  beginPath() { this._o(4); } moveTo(x, y) { this._o(5, x, y); } lineTo(x, y) { this._o(6, x, y); } closePath() { this._o(7); } rect(x, y, w, h) { this._o(8, x, y, w, h); } arc(x, y, r, a, b, c) { this._o(9, x, y, r, a, b, c ? 1 : 0); } ellipse(x, y, rx, ry, q, a, b, c) { this._o(10, x, y, rx, ry, q, a, b, c ? 1 : 0); }
  arcTo(a, b, c, d, r) { this._o(11, a, b, c, d, r); } quadraticCurveTo(a, b, c, d) { this._o(12, a, b, c, d); } bezierCurveTo(a, b, c, d, e, f) { this._o(13, a, b, c, d, e, f); } roundRect(x, y, w, h, r) { this._o(40, x, y, w, h, Math.min(Array.isArray(r) ? r[0] : r || 0, Math.abs(w) / 2, Math.abs(h) / 2)); }
  fill(p, r) { this._o(14, (typeof p === 'string' ? p : r) === 'evenodd' ? 1 : 0); } stroke() { this._o(15); } clip(p, r) { this._o(16, (typeof p === 'string' ? p : r) === 'evenodd' ? 1 : 0); }
  fillRect(x, y, w, h) { this._o(17, x, y, w, h); } strokeRect(x, y, w, h) { this._o(18, x, y, w, h); }
  clearRect(x, y, w, h) { const c = this.canvas, m = this.m; if (!this.stack.length && m[1] === 0 && m[2] === 0 && x * m[0] + m[4] <= 0 && y * m[3] + m[5] <= 0 && (x + w) * m[0] + m[4] >= c.width - 0.5 && (y + h) * m[3] + m[5] >= c.height - 0.5) { this._o(41); return; } this._o(19, x, y, w, h); }
  fillText(t, x, y) { this._o(20, this._str(String(t)), x, y); } strokeText(t, x, y) { this._o(21, this._str(String(t)), x, y); }
  measureText(t) { return measure(this.S.font, String(t), parseFloat(this.S.letterSpacing) || 0); }
  drawImage(im, ...a) {
    const c = im.__img || im; if (!c || c.__cid === undefined) return; c.__flush && c.__flush(); const W = c.width, H = c.height; if (!W || !H) return;
    const q = a.length === 2 ? [0, 0, W, H, a[0], a[1], W, H] : a.length === 4 ? [0, 0, W, H, ...a] : a; if (this._live) this._live.push(c); this._o(22, c.__cid, ...q);
  }
  createLinearGradient(...a) { return new Gradient(0, [...a, 0, 0]); } createRadialGradient(...a) { return new Gradient(1, a); }
  setLineDash(d) { this.S.dash = d.slice(); this._o(30, d.length, ...d); } getLineDash() { return this.S.dash; }
  getImageData(x, y, w, h) { const d = new Uint8ClampedArray(w * h * 4); this.canvas.__flush(); N.c2dRead(this.canvas.__cid, x, y, w, h, d); return new ImageData(d, w, h); }
  createImageData(w, h) { if (typeof w === 'object') return new ImageData(w.width, w.height); return new ImageData(w, h); }
  putImageData(im, x, y) { this.canvas.__flush(); N.c2dWrite(this.canvas.__cid, x, y, im.width, im.height, im.data); }
  isPointInPath() { return false; }
}
const P = CanvasRenderingContext2D.prototype;
export class Path2D { constructor(p) { this.o = p instanceof Path2D ? p.o.slice() : []; } _o(...a) { for (const v of a) this.o.push(v); } addPath(p) { for (const v of p.o) this.o.push(v); } }
for (const k of ['moveTo', 'lineTo', 'closePath', 'rect', 'arc', 'ellipse', 'arcTo', 'quadraticCurveTo', 'bezierCurveTo', 'roundRect']) Path2D.prototype[k] = P[k];
P._many = function (a) { let n = this.n; if (n + a.length > this.b.length) { const q = new Float64Array(Math.max(this.b.length * 2, n + a.length + 64)); q.set(this.b); this.b = q; } this.b.set(a, n); this.n = n + a.length; };
P._with = function (p, f) { this._o(42); this._many(p.o); f(); this._o(43); };
{ const fill = P.fill, stroke = P.stroke, clip = P.clip; P.fill = function (p, r) { if (p instanceof Path2D) this._with(p, () => fill.call(this, r)); else fill.call(this, p); }; P.stroke = function (p) { if (p instanceof Path2D) this._with(p, () => stroke.call(this)); else stroke.call(this); }; P.clip = function (p, r) { if (p instanceof Path2D) this._with(p, () => clip.call(this, r)); else clip.call(this, p); }; }
const prop = (k, f) => Object.defineProperty(P, k, { get() { return this.S[k]; }, set(v) { if (this.S[k] === v) return; this.S[k] = v; f(this, v); }, configurable: true, enumerable: true });
const style = (t, op, v) => { if (v instanceof Gradient) t._o(op + 2, v.k, ...v.a, v.s.length / 5, ...v.s); else { const c = color(v); t._o(op, c[0], c[1], c[2], c[3]); } };
prop('fillStyle', (t, v) => style(t, 23, v)); prop('strokeStyle', (t, v) => style(t, 24, v)); prop('lineWidth', (t, v) => t._o(27, v)); prop('lineCap', (t, v) => t._o(28, CAPS[v])); prop('lineJoin', (t, v) => t._o(29, JOINS[v])); prop('lineDashOffset', (t, v) => t._o(31, v)); prop('miterLimit', (t, v) => t._o(39, v));
prop('font', (t, v) => t._o(32, t._str(v))); prop('textAlign', (t, v) => t._o(33, AL[v] || 0)); prop('textBaseline', (t, v) => t._o(34, BL[v] || 0)); prop('globalAlpha', (t, v) => t._o(35, v)); prop('imageSmoothingEnabled', (t, v) => t._o(37, v ? 1 : 0)); prop('letterSpacing', (t, v) => t._o(38, parseFloat(v) || 0));
const shadow = (t) => { const S = t.S, c = color(S.shadowColor); t._o(36, c[0], c[1], c[2], c[3], S.shadowBlur, S.shadowOffsetX, S.shadowOffsetY); };
for (const k of ['shadowBlur', 'shadowColor', 'shadowOffsetX', 'shadowOffsetY']) prop(k, shadow);
for (const k of ['globalCompositeOperation', 'filter', 'imageSmoothingQuality', 'direction', 'fontKerning']) prop(k, () => {});
const mc = new Map();
export function measure(font, t, sp = 0) {
  const k = font + '|' + sp + '|' + t; let r = mc.get(k); if (r) return r; const [w, a, d] = N.measure(font, t, sp);
  r = { width: w, actualBoundingBoxLeft: 0, actualBoundingBoxRight: w, actualBoundingBoxAscent: a * 0.78, actualBoundingBoxDescent: d * 0.5, fontBoundingBoxAscent: a, fontBoundingBoxDescent: d }; if (mc.size > 5000) mc.clear(); mc.set(k, r); return r;
}
export class ImageData { constructor(a, b, c) { if (typeof a === 'number') { this.width = a; this.height = b; this.data = new Uint8ClampedArray(a * b * 4); } else { this.data = a; this.width = b; this.height = c || a.length / 4 / b; } this.colorSpace = 'srgb'; } }
// what a <canvas> element adds to an element
export class CanvasCore {
  constructor() { this.__cid = cid++; this.w = 300; this.h = 150; this.made = false; this.x = null; if (fin) fin.register(this, this.__cid); }
  size(w, h) { this.w = Math.max(0, Math.floor(w) || 0); this.h = Math.max(0, Math.floor(h) || 0); this.made = false; if (this.x) this.x._reset(); }
  flush(async = false) {
    if (!this.made) { N.c2dNew(this.__cid, Math.max(1, this.w), Math.max(1, this.h)); this.made = true; }
    const x = this.x; if (x && x.n) { N.c2dRun(this.__cid, x.b, x.n, x.s, +async); x.n = 0; x.s = []; }
  }
}
