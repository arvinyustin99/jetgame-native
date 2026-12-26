// The game's menu pages, shown by a web view over the picture (page/client.js). The game writes its own small document (dom.js) as always;
// here it is sent over whenever something in it changed, and clicks come back as events. Later changes to the web game's menus come along by themselves.
const G = globalThis, N = G.__native, doc = G.document;
const NATIVE = new Set(['gl', 'hz', 'hud', 'topbar', 'target', 'msg', 'boarding', 'hint', 'vcard', 'advice', 'bottom', 'stick']); // drawn with Metal
const PTR = ['pointerup', 'pointercancel', 'pointermove', 'pointerleave', 'pointerover', 'wheel'];
export const web = { up: false, shown: false }; let uid = 1; const sent = new Map(); let lastV = '', lastB = '', first = false; G.__scrolls = [];
G.__web = web;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])), keb = (k) => (k.startsWith('--') ? k : k.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase()));
const VOID = new Set(['input', 'br', 'img', 'hr']);
function ser(n) {
  if (n.nodeType === 3) return esc(n.data); if (n.nodeType !== 1) return ''; const t = n.localName; let s = `<${t} data-u="${n.__u || (n.__u = uid++)}"`; const c = n.className; if (c) s += ` class="${esc(c)}"`;
  let st = ''; for (const k in n.style) { const v = n.style[k]; if (typeof v !== 'function' && v !== '' && v != null) st += `${keb(k)}:${v};`; } if (st) s += ` style="${esc(st)}"`;
  for (const k in n.attrs) if (!k.startsWith('data-') && k !== 'checked' && k !== 'disabled' && !(k === 'value' && t !== 'option') && !(t === 'canvas' && (k === 'width' || k === 'height'))) s += ` ${k}="${esc(n.attrs[k])}"`;
  for (const k in n.dataset) s += ` data-${keb(k)}="${esc(n.dataset[k])}"`; if (n.title && !n.attrs.title) s += ` title="${esc(n.title)}"`; if (n.disabled) s += ' disabled';
  if (t === 'select' || t === 'textarea' || (t === 'input' && n.type !== 'file')) s += n.type === 'checkbox' ? ` data-c="${n.checked ? 1 : 0}"` : ` data-v="${esc(n.value)}"`;
  if (n.__l) { const e = PTR.filter((k) => n.__l[k] && n.__l[k].length); if (e.length) s += ` data-e="${e.join(' ')}"`; } if (n.__want || t === 'canvas') s += ' data-r="1"';
  if (VOID.has(t)) return s + '>'; s += '>'; for (const q of n.childNodes) s += ser(q); return s + `</${t}>`;
}
const roots = () => doc.body.children.filter((e) => e.id && !NATIVE.has(e.id));
const open = (e, playing) => (e.id === 'menu-bg' ? !e.classList.contains('off') : e.id === 'toasts' ? !playing && e.childNodes.length > 0 : !e.classList.contains('hidden'));
// pictures inside the pages: their drawing commands go over, not the pixels
const adopt = () => { for (const r of roots()) for (const c of r.querySelectorAll('canvas')) { if (c.__mirror) continue; c.__mirror = true; c.C.flush = () => {}; } };
const R4 = (v) => Math.round(v * 1e4) / 1e4;
export function sync() {
  if (!web.up) return; const playing = doc.body.classList.contains('playing'), all = roots(), vis = all.filter((e) => open(e, playing)), show = vis.some((e) => e.id !== 'menu-bg');
  if (!show) { if (web.shown) { web.shown = false; N.webShow(0); } if (!first) return; }
  const m = {}, B = doc.body.className; if (B !== lastB) m.b = lastB = B; const list = first ? all : vis, r = [];
  for (const e of list) { const h = ser(e); if (sent.get(e.id) !== h) { sent.set(e.id, h); r.push([e.id, h]); } } if (r.length) m.r = r;
  const V = vis.map((e) => e.id); if (String(V) !== lastV || first) { lastV = String(V); m.v = V; } if (first) { if (!V.includes('routemap')) m.pre = ['routemap']; first = false; }
  const cs = []; for (const e of vis) for (const c of e.querySelectorAll('canvas')) { const C = c.C, x = C.x; if (!c.__mirror || !x || (!x.n && C.made)) continue; const o = { u: c.__u, b: Array.from(x.b.subarray(0, x.n), R4), s: x.s }; if (!C.made) { o.w = C.w; o.h = C.h; C.made = true; } x.n = 0; x.s = []; cs.push(o); } if (cs.length) m.c = cs;
  if (G.__scrolls.length) { m.sc = G.__scrolls.map((e) => e.__u); G.__scrolls = []; }
  if (Object.keys(m).length) N.web(JSON.stringify(m)); if (show && !web.shown) { web.shown = true; N.webShow(1); }
}
const byUid = (u) => { let f = null; const go = (n) => { for (const c of n.childNodes) { if (c.nodeType !== 1) continue; if (c.__u === u) { f = c; return true; } if (go(c)) return true; } return false; }; for (const r of roots()) { if (r.__u === u) return r; if (go(r)) return f; } return null; };
G.__webmsg = (s) => {
  const m = JSON.parse(s);
  if (m.t === 'up') { web.up = true; sent.clear(); lastV = lastB = '?'; first = true; adopt(); for (const r of roots()) for (const c of r.querySelectorAll('canvas')) if (c.C.x) { c.C.size(c.C.w, c.C.h); } if (web.shown) { web.shown = false; } sync(); return; }
  if (m.t === 'error') { G.__errors = (G.__errors || 0) + 1; N.log('page: ' + m.m); return; }
  if (m.t === 'resized') { first = true; sync(); return; }
  if (m.t === 'rects') { const ro = new Set(); for (const u in m.r) { const e = byUid(+u); if (!e) continue; const o = e.__rect, q = m.r[u]; e.__rect = q; if (e.__ro && (!o || o[2] !== q[2] || o[3] !== q[3])) for (const f of e.__ro) ro.add(f); } for (const f of ro) f.f([], f); if (ro.size) sync(); return; }
  if (m.t === 'key') { G.__key(m.k, m.code, m.s); sync(); return; }
  const e = byUid(+m.u); if (!e) return; if (m.v !== undefined && e.type !== 'file') { e.checked = m.c; if (e.localName !== 'option') e.__v = m.v; }
  if (m.f) { const b = N.unb64(m.f.d), f = new G.Blob([b], { type: m.f.type }); f.name = m.f.name; e.__files = [f]; }
  e.dispatchEvent(new G.Event(m.k, { bubbles: m.k !== 'pointerleave', clientX: m.x, clientY: m.y, offsetX: m.ox, offsetY: m.oy, pointerId: m.p, deltaX: m.dx, deltaY: m.dy, deltaMode: m.dm, button: 0 })); sync();
};
