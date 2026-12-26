// Just enough of a browser for the game's code: a small document built from the game's own template, events, timers, images, storage.
import { CanvasRenderingContext2D, CanvasCore, ImageData, Path2D } from './c2d.js';
import { GL } from './gl.js';
import TEMPLATE from '../../web/template.html';
const G = globalThis, N = G.__native;
G.window = G.self = G; G.top = G; G.ImageData = ImageData; G.CanvasRenderingContext2D = CanvasRenderingContext2D; G.WebGL2RenderingContext = GL;
const fmt = (a) => a.map((v) => (v instanceof Error ? v.message + '\n' + v.stack : typeof v === 'object' && v ? (() => { try { return JSON.stringify(v).slice(0, 600); } catch (e) { return String(v); } })() : String(v))).join(' ');
G.console = { log: (...a) => N.log(fmt(a)), warn: (...a) => N.log('warn: ' + fmt(a)), error: (...a) => N.log('error: ' + fmt(a)), info: (...a) => N.log(fmt(a)), debug() {}, time() {}, timeEnd() {}, trace() {}, group() {}, groupEnd() {}, assert() {}, table() {} };
G.performance = { now: () => N.now(), mark() {}, measure() {}, timeOrigin: Date.now() };

// ------------------------------------------------------------------ timers, run by __tick from the native loop
let tid = 1, seq = 0; const timers = new Map(); let rafs = [];
G.setTimeout = (f, ms = 0, ...a) => { const id = tid++; timers.set(id, { at: N.now() + Math.max(0, +ms || 0), f, a, q: seq++ }); return id; };
G.setInterval = (f, ms = 0, ...a) => { const id = tid++; timers.set(id, { at: N.now() + Math.max(4, ms), f, a, every: Math.max(4, ms), q: seq++ }); return id; };
G.clearTimeout = G.clearInterval = (id) => { timers.delete(id); };
G.requestAnimationFrame = (f) => { const id = tid++; rafs.push({ id, f }); return id; };
G.cancelAnimationFrame = (id) => { rafs = rafs.filter((r) => r.id !== id); };
G.queueMicrotask = (f) => { Promise.resolve().then(f); };
const guard = (f, ...a) => { try { return f(...a); } catch (e) { console.error(e); G.__errors = (G.__errors || 0) + 1; } };
G.__timers = () => { const t = N.now(), due = []; for (const [id, r] of timers) if (r.at <= t) due.push([id, r]); if (!due.length) return 0; due.sort((p, q) => p[1].at - q[1].at || p[1].q - q[1].q); for (const [id, r] of due) { if (!timers.has(id)) continue; if (r.every) r.at = t + r.every; else timers.delete(id); guard(r.f, ...r.a); } return due.length; };
G.__raf = (t) => { const q = rafs; rafs = []; for (const r of q) guard(r.f, t); return q.length; };

// ------------------------------------------------------------------ events
export class ET {
  addEventListener(t, f, o) { const L = this.__l || (this.__l = {}); (L[t] || (L[t] = [])).push({ f, cap: o === true || !!(o && o.capture), once: !!(o && o.once) }); }
  removeEventListener(t, f) { const L = this.__l && this.__l[t]; if (L) this.__l[t] = L.filter((r) => r.f !== f); }
  __fire(e, cap) { e.currentTarget = this; const L = this.__l && this.__l[e.type]; if (L) for (const r of L.slice()) { if (cap !== undefined && r.cap !== cap) continue; if (r.once) this.removeEventListener(e.type, r.f); guard(typeof r.f === 'function' ? r.f.bind(this) : r.f.handleEvent.bind(r.f), e); } const h = this['on' + e.type]; if (typeof h === 'function' && cap !== true) guard(h.bind(this), e); }
  dispatchEvent(e) { if (!e.target) e.target = this; const p = []; let n = this; while (n) { p.push(n); n = n.parentNode; } if (!p.includes(G.document) && this !== G) p.push(G.document); if (this !== G) p.push(winT); for (let i = p.length - 1; i > 0 && !e.__stop; i--) p[i].__fire(e, true); if (!e.__stop) this.__fire(e); for (let i = 1; i < p.length && !e.__stop && e.bubbles !== false; i++) p[i].__fire(e, false); return !e.defaultPrevented; }
}
G.EventTarget = ET;
G.Event = class { constructor(t, o) { Object.assign(this, { type: t, bubbles: false, target: null, defaultPrevented: false }, o); } preventDefault() { this.defaultPrevented = true; } stopPropagation() { this.__stop = true; } stopImmediatePropagation() { this.__stop = true; } };
G.CustomEvent = G.Event; G.KeyboardEvent = G.Event; G.PointerEvent = G.Event; G.MouseEvent = G.Event;
const winT = new ET(); G.addEventListener = winT.addEventListener.bind(winT); G.removeEventListener = winT.removeEventListener.bind(winT); G.dispatchEvent = (e) => { e.target = e.target || G; winT.__fire(e); return !e.defaultPrevented; }; G.__fire = winT.__fire.bind(winT);

// ------------------------------------------------------------------ nodes
const VOID = new Set(['input', 'br', 'img', 'hr', 'meta', 'link', 'path', 'rect', 'circle', 'fefunca']);
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', nbsp: '\u00a0', minus: '−', times: '×', deg: '°' };
const dec = (s) => (s.includes('&') ? s.replace(/&(#x?[0-9a-f]+|\w+);/gi, (m, e) => (e[0] === '#' ? String.fromCodePoint(e[1] === 'x' ? parseInt(e.slice(2), 16) : +e.slice(1)) : ENT[e] ?? m)) : s);
const esc = (s) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
class Node extends ET { constructor() { super(); this.parentNode = null; this.childNodes = []; } get parentElement() { return this.parentNode; } remove() { if (this.parentNode) this.parentNode.removeChild(this); } get isConnected() { let n = this; while (n.parentNode) n = n.parentNode; return n === G.document; } }
class Text extends Node { constructor(t) { super(); this.nodeType = 3; this.data = t; } get textContent() { return this.data; } set textContent(v) { this.data = String(v); } get nodeValue() { return this.data; } }
class ClassList { constructor(e) { this.e = e; this.s = new Set(); } add(...c) { for (const q of c) this.s.add(q); } remove(...c) { for (const q of c) this.s.delete(q); } contains(c) { return this.s.has(c); } toggle(c, f) { const on = f === undefined ? !this.s.has(c) : !!f; if (on) this.s.add(c); else this.s.delete(c); return on; } get value() { return [...this.s].join(' '); } }
const cssProxy = () => { const o = { setProperty(k, v) { o[k] = v; }, removeProperty(k) { delete o[k]; }, getPropertyValue(k) { return o[k] || ''; } }; return o; };
export class Element extends Node {
  constructor(tag) { super(); this.nodeType = 1; this.localName = tag; this.tagName = tag.toUpperCase(); this.nodeName = this.tagName; this.attrs = {}; this.classList = new ClassList(this); this.style = cssProxy(); this.dataset = {}; this.__v = undefined; this.checked = false; this.disabled = false; this.scrollTop = 0; }
  get id() { return this.attrs.id || ''; } set id(v) { this.attrs.id = v; } get className() { return this.classList.value; } set className(v) { this.classList.s = new Set(String(v).split(/\s+/).filter(Boolean)); }
  setAttribute(k, v) { v = String(v); if (k === 'class') this.className = v; else if (k === 'style') { for (const d of v.split(';')) { const i = d.indexOf(':'); if (i > 0) this.style[d.slice(0, i).trim().replace(/-(\w)/g, (m, c) => (d.trim().startsWith('--') ? m : c.toUpperCase()))] = d.slice(i + 1).trim(); } } else { this.attrs[k] = v; if (k.startsWith('data-')) this.dataset[k.slice(5).replace(/-(\w)/g, (m, c) => c.toUpperCase())] = v; if (k === 'value') this.__v = v; if (k === 'checked') this.checked = true; if (k === 'disabled') this.disabled = true; } }
  getAttribute(k) { return k === 'class' ? this.className : k.startsWith('data-') ? this.dataset[k.slice(5)] ?? null : this.attrs[k] ?? null; } removeAttribute(k) { delete this.attrs[k]; } hasAttribute(k) { return this.getAttribute(k) !== null; }
  get children() { return this.childNodes.filter((n) => n.nodeType === 1); } get firstChild() { return this.childNodes[0] || null; } get lastChild() { return this.childNodes[this.childNodes.length - 1] || null; } get firstElementChild() { return this.children[0] || null; } get lastElementChild() { const c = this.children; return c[c.length - 1] || null; }
  _sib(d) { const c = this.parentNode ? this.parentNode.children : []; return c[c.indexOf(this) + d] || null; } get nextElementSibling() { return this._sib(1); } get previousElementSibling() { return this._sib(-1); }
  insertBefore(n, r) { if (typeof n === 'string') n = new Text(n); if (n.nodeType === 11) { for (const q of n.childNodes.slice()) this.insertBefore(q, r); return n; } n.remove(); const i = r ? this.childNodes.indexOf(r) : -1; if (i < 0) this.childNodes.push(n); else this.childNodes.splice(i, 0, n); n.parentNode = this; return n; }
  appendChild(n) { return this.insertBefore(n, null); } append(...a) { for (const n of a) this.insertBefore(n, null); } prepend(...a) { const f = this.firstChild; for (const n of a) this.insertBefore(n, f); } removeChild(n) { const i = this.childNodes.indexOf(n); if (i >= 0) this.childNodes.splice(i, 1); n.parentNode = null; return n; } replaceChildren(...a) { for (const n of this.childNodes.slice()) this.removeChild(n); this.append(...a); }
  get textContent() { return this.childNodes.map((n) => n.textContent).join(''); } set textContent(v) { v = v == null ? '' : String(v); const c = this.childNodes; if (c.length === 1 && c[0].nodeType === 3) { c[0].data = v; return; } for (const n of c) n.parentNode = null; this.childNodes = []; if (v) this.appendChild(new Text(v)); } get innerText() { return this.textContent; } set innerText(v) { this.textContent = v; }
  get innerHTML() { return this.childNodes.map((n) => (n.nodeType === 3 ? esc(n.data) : n.outerHTML)).join(''); } set innerHTML(h) { for (const n of this.childNodes) n.parentNode = null; this.childNodes = []; parseInto(this, String(h)); } get outerHTML() { return `<${this.localName}>${this.innerHTML}</${this.localName}>`; } insertAdjacentHTML(p, h) { const t = new Element('div'); t.innerHTML = h; for (const n of t.childNodes.slice()) this.insertBefore(n, p === 'afterbegin' ? this.firstChild : null); }
  get value() { if (this.localName === 'select') { const o = this.querySelectorAll('option'); if (this.__v !== undefined && o.some((q) => q.value === this.__v)) return this.__v; const s = o.find((q) => q.attrs.selected !== undefined) || o[0]; return s ? s.value : ''; } if (this.localName === 'option') return this.attrs.value ?? this.textContent; return this.__v ?? ''; } set value(v) { this.__v = String(v); if (this.localName === 'option') this.attrs.value = String(v); }
  get options() { return this.querySelectorAll('option'); } get selectedIndex() { return this.options.findIndex((o) => o.value === this.value); } get files() { return this.__files || []; } get type() { return this.attrs.type || ''; }
  matches(s) { return sel(s).some((c) => hit(this, c)); } closest(s) { let n = this; while (n && n.nodeType === 1) { if (n.matches(s)) return n; n = n.parentNode; } return null; } contains(n) { while (n) { if (n === this) return true; n = n.parentNode; } return false; }
  querySelectorAll(s) { const c = sel(s), r = []; walk(this, (n) => { if (c.some((q) => hit(n, q))) r.push(n); }); return r; }
  querySelector(s) { const m = /^#([\w-]+)$/.exec(s); if (m && this === G.document) { const k = m[1], e = ids.get(k); if (e && e.attrs.id === k && e.isConnected) return e; } const c = sel(s); let r = null; walk(this, (n) => { if (c.some((q) => hit(n, q))) { r = n; return true; } }); if (m && r && this === G.document) ids.set(m[1], r); return r; } getElementById(i) { return this.querySelector('#' + i); } getElementsByTagName(t) { return this.querySelectorAll(t); }
  getBoundingClientRect() { this.__want = 1; const r = this.__rect || [0, 0, 0, 0]; return { left: r[0], top: r[1], width: r[2], height: r[3], right: r[0] + r[2], bottom: r[1] + r[3], x: r[0], y: r[1] }; } get clientWidth() { this.__want = 1; return this.__rect ? this.__rect[2] : 0; } get clientHeight() { this.__want = 1; return this.__rect ? this.__rect[3] : 0; } get offsetWidth() { return this.clientWidth; } get offsetHeight() { return this.clientHeight; } get offsetParent() { return this.parentNode; }
  focus() {} blur() {} click() { const e = new G.Event('click', { bubbles: true }); this.dispatchEvent(e); } setPointerCapture() {} releasePointerCapture() {} scrollIntoView() { if (G.__scrolls) G.__scrolls.push(this); } animate() { return { finished: Promise.resolve(), cancel() {} }; }
}
const ids = new Map();
function walk(n, f) { for (const c of n.childNodes) if (c.nodeType === 1) { if (f(c) || walk(c, f)) return true; } return false; }
const sc = new Map();
function sel(s) { let r = sc.get(s); if (!r) { r = s.split(',').map((q) => q.trim().replace(/\s*>\s*/g, ' > ').split(/\s+/).map((w) => { const p = w.replace(/:not\([^)]*\)/g, ''); return w === '>' ? w : { tag: (/^[\w-]+/.exec(p) || [])[0], id: (/#([\w-]+)/.exec(p) || [])[1], cls: [...p.replace(/\[[^\]]*\]/g, '').matchAll(/\.([\w-]+)/g)].map((m) => m[1]), at: [...p.matchAll(/\[([\w-]+)(?:=["']?([^"'\]]*)["']?)?\]/g)].map((m) => [m[1], m[2]]), not: (/:not\(([^)]*)\)/.exec(w) || [])[1] }; })); sc.set(s, r); } return r; }
const one = (n, p) => n.nodeType === 1 && (!p.tag || n.localName === p.tag.toLowerCase()) && (!p.id || n.attrs.id === p.id) && p.cls.every((c) => n.classList.s.has(c)) && p.at.every(([k, v]) => { const q = n.getAttribute(k); return q !== null && (v === undefined || q === v); }) && (!p.not || !n.matches(p.not));
function hit(n, c, i = c.length - 1) { if (!one(n, c[i])) return false; if (i === 0) return true; if (c[i - 1] === '>') return !!n.parentNode && hit(n.parentNode, c, i - 2); let q = n.parentNode; while (q) { if (q.nodeType === 1 && hit(q, c, i - 1)) return true; q = q.parentNode; } return false; }
export function make(tag) { tag = tag.toLowerCase(); return tag === 'canvas' ? new HTMLCanvasElement() : tag === 'img' ? new HTMLImageElement() : new Element(tag); }
function parseInto(root, h) {
  const re = /<!--[\s\S]*?-->|<\/([\w-]+)\s*>|<([\w-]+)((?:\s+[^\s=>/]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+))?)*)\s*(\/?)>|[^<]+|</g; let m, cur = root;
  while ((m = re.exec(h))) {
    if (m[0].startsWith('<!--')) continue;
    if (m[1]) { let q = cur; const t = m[1].toLowerCase(); while (q !== root && q.localName !== t) q = q.parentNode; if (q !== root) cur = q.parentNode; } else if (m[2]) {
      const e = make(m[2]); for (const a of (m[3] || '').matchAll(/([^\s=>/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g)) e.setAttribute(a[1], dec(a[2] ?? a[3] ?? a[4] ?? ''));
      cur.appendChild(e); if (!m[4] && !VOID.has(e.localName)) cur = e;
    } else if (m[0].trim() || cur.childNodes.length) cur.appendChild(new Text(dec(m[0].replace(/\s+/g, ' '))));
  }
}
class HTMLCanvasElement extends Element {
  constructor() { super('canvas'); this.C = new CanvasCore(); this.__cid = this.C.__cid; this.glc = null; }
  get width() { return this.C.w; } set width(v) { this.C.size(v, this.C.h); } get height() { return this.C.h; } set height(v) { this.C.size(this.C.w, v); }
  getContext(t, o) { if (t === '2d') { if (!this.C.x) this.C.x = new CanvasRenderingContext2D(this); return this.C.x; } if (t === 'webgl2') { if (!this.glc) { this.glc = new GL(this, o); G.__gl = this.glc; } return this.glc; } return null; }
  __flush() { this.C.flush(); } toDataURL() { if (this.C.flush === CanvasCore.prototype.flush) this.C.flush(); return 'data:image/png;base64,' + N.png(this.__cid); } toBlob(f) { f(null); }
}
class HTMLImageElement extends Element {
  constructor() { super('img'); this.width = 0; this.height = 0; this.complete = false; this.__img = null; } get naturalWidth() { return this.width; } get naturalHeight() { return this.height; }
  get src() { return this._s || ''; }
  set src(v) { this._s = v; this.complete = false; setTimeout(() => {
    let b = null; if (v.startsWith('data:') && v.includes('base64,')) b = N.unb64(v.slice(v.indexOf(',') + 1)); else if (v.startsWith('blob:')) { const q = blobs.get(v); b = q && q.u8(); } else if (/^assets\/[\w.-]+\.(jpg|png)$/.test(v)) b = N.assetTry(v.slice(7));
    if (b && b.length) { const c = new CanvasCore(), r = N.decode(c.__cid, b); if (r) { c.w = r[0]; c.h = r[1]; c.made = true; this.width = r[0]; this.height = r[1]; this.__img = { __cid: c.__cid, width: r[0], height: r[1], core: c }; } }
    this.complete = true; const ok = !!this.__img; this.dispatchEvent(new G.Event(ok ? 'load' : 'error'));
  }, 0); }
  setAttribute(k, v) { super.setAttribute(k, v); } decode() { return Promise.resolve(); }
}
G.Path2D = Path2D; G.Audio = class extends ET { set src(v) { this._s = v; setTimeout(() => this.dispatchEvent(new G.Event('error')), 0); } get src() { return this._s || ''; } removeAttribute() {} constructor() { super(); this.volume = 1; this.currentTime = 0; this.paused = true; } play() { return Promise.resolve(); } pause() {} load() {} cloneNode() { return new G.Audio(); } canPlayType() { return ''; } };
G.HTMLCanvasElement = HTMLCanvasElement; G.HTMLImageElement = HTMLImageElement; G.Image = function Image() { return new HTMLImageElement(); }; G.HTMLElement = G.Element = Element; G.Node = Node; G.HTMLVideoElement = class {}; G.VideoFrame = undefined; G.OffscreenCanvas = undefined; G.ImageBitmap = undefined;
delete G.OffscreenCanvas; delete G.ImageBitmap; delete G.VideoFrame;
const blobs = new Map(); let bn = 1;
G.Blob = class Blob { constructor(p = [], o = {}) { this.p = p; this.type = o.type || ''; } u8() { const a = this.p.map((q) => (typeof q === 'string' ? new TextEncoder().encode(q) : q instanceof ArrayBuffer ? new Uint8Array(q) : new Uint8Array(q.buffer, q.byteOffset, q.byteLength))); if (a.length === 1) return a[0]; const r = new Uint8Array(a.reduce((s, x) => s + x.length, 0)); let o = 0; for (const x of a) { r.set(x, o); o += x.length; } return r; } get size() { return this.u8().length; } async text() { return N.utf8(this.u8()); } async arrayBuffer() { const u = this.u8(); return u.buffer.slice(u.byteOffset, u.byteOffset + u.byteLength); } };
if (!G.URLSearchParams) G.URLSearchParams = class { constructor(s = '') { this.m = new Map(String(s).replace(/^\?/, '').split('&').filter(Boolean).map((q) => q.split('=').map(decodeURIComponent))); } get(k) { return this.m.has(k) ? this.m.get(k) ?? '' : null; } has(k) { return this.m.has(k); } };
G.URL = class { constructor(u) { this.href = u; } static createObjectURL(b) { const u = 'blob:' + bn++; blobs.set(u, b); return u; } static revokeObjectURL(u) { blobs.delete(u); } };
G.TextDecoder = class { decode(b) { return b ? N.utf8(b instanceof ArrayBuffer ? new Uint8Array(b) : b) : ''; } };
G.TextEncoder = class { encode(s) { const e = unescape(encodeURIComponent(s)), u = new Uint8Array(e.length); for (let i = 0; i < e.length; i++) u[i] = e.charCodeAt(i); return u; } };
G.atob = (s) => { const u = N.unb64(s); let r = ''; for (let i = 0; i < u.length; i += 8192) r += String.fromCharCode.apply(null, u.subarray(i, i + 8192)); return r; };
G.__unb64 = (s) => N.unb64(s);
G.navigator = { userAgent: 'JetlineNative', platform: 'MacIntel', maxTouchPoints: 0, language: 'en', getGamepads: () => [], clipboard: { writeText: (t) => { N.copy(t); return Promise.resolve(); } } };
G.location = { search: N.query || '', href: 'app://jetline', protocol: 'app:', hash: '', reload() {} };
const ls = JSON.parse(N.lsGet() || '{}'); G.localStorage = { getItem: (k) => (k in ls ? ls[k] : null), setItem: (k, v) => { ls[k] = String(v); N.lsSet(JSON.stringify(ls)); }, removeItem: (k) => { delete ls[k]; N.lsSet(JSON.stringify(ls)); } };
G.matchMedia = () => ({ matches: false, addEventListener() {}, addListener() {} });
G.getComputedStyle = () => ({ getPropertyValue: () => '' }); G.ResizeObserver = class { constructor(f) { this.f = f; this.s = new Set(); } observe(e) { e.__want = 1; (e.__ro || (e.__ro = new Set())).add(this); this.s.add(e); } unobserve(e) { if (e.__ro) e.__ro.delete(this); } disconnect() { for (const e of this.s) this.unobserve(e); } }; G.MutationObserver = G.IntersectionObserver = class { observe() {} disconnect() {} unobserve() {} };
G.fetch = () => Promise.reject(new Error('no network in the native app')); G.AbortController = class { constructor() { this.signal = {}; } abort() {} };
G.innerWidth = N.w; G.innerHeight = N.h; G.devicePixelRatio = N.scale; G.indexedDB = undefined;

class Doc extends Element { constructor() { super('#document'); this.hidden = false; this.title = ''; this.fullscreenElement = null; this.visibilityState = 'visible'; } createElement(t) { return make(t); } createElementNS(n, t) { return make(t); } createTextNode(t) { return new Text(t); } createDocumentFragment() { const f = new Element('#fragment'); f.nodeType = 11; return f; } hasFocus() { return true; } }
const doc = (G.document = new Doc()), html = new Element('html'), body = new Element('body'); doc.appendChild(html); html.appendChild(new Element('head')); html.appendChild(body); doc.documentElement = html; doc.body = body; doc.head = html.children[0];
parseInto(body, TEMPLATE.slice(TEMPLATE.indexOf('<body>') + 6, TEMPLATE.indexOf('<script>/*__GAME_JS__*/')));
