// Shows the game's menu pages. The game itself runs elsewhere (JavaScriptCore) and sends its page as text; clicks go back.
const send = (o) => webkit.messageHandlers.j.postMessage(JSON.stringify(o)), $u = (u) => document.querySelector(`[data-u="${u}"]`);
// changes the old element into the new one in place: scroll positions, focus and open lists stay
function morph(a, b) {
  for (const { name } of [...a.attributes]) if (!b.hasAttribute(name) && !(a.tagName === 'CANVAS' && (name === 'width' || name === 'height'))) a.removeAttribute(name);
  for (const { name, value } of b.attributes) if (a.getAttribute(name) !== value) a.setAttribute(name, value);
  if (a.tagName !== 'CANVAS') { const p = [...a.childNodes], q = [...b.childNodes];
    q.forEach((n, i) => { const o = p[i]; if (!o) a.appendChild(n); else if (o.nodeType !== n.nodeType || o.nodeName !== n.nodeName) o.replaceWith(n); else if (n.nodeType === 3) { if (o.data !== n.data) o.data = n.data; } else morph(o, n); }); for (let i = q.length; i < p.length; i++) p[i].remove(); }
}
const values = (r) => { for (const e of r.querySelectorAll('[data-v],[data-c]')) { if (e.dataset.c !== undefined) e.checked = e.dataset.c === '1'; if (e.dataset.v !== undefined && e.value !== e.dataset.v && (e !== document.activeElement || e.tagName === 'SELECT' || e._sent !== undefined && e._sent !== e.dataset.v)) e.value = e.dataset.v; } };
const css = (b, i) => `rgba(${Math.round(b[i] * 255)},${Math.round(b[i + 1] * 255)},${Math.round(b[i + 2] * 255)},${b[i + 3]})`;
const AL = ['left', 'center', 'right'], BL = ['alphabetic', 'middle', 'top', 'bottom'];
// the drawing commands of js/c2d.js
function run(x, b, s) {
  let i = 0, P = null, T = null; const n = b.length;
  while (i < n) { const o = b[i++], t = P || x; switch (o) {
    case 0: x.save(); break; case 1: x.restore(); break; case 2: x.setTransform(b[i], b[i + 1], b[i + 2], b[i + 3], b[i + 4], b[i + 5]); i += 6; break; case 4: x.beginPath(); break;
    case 5: t.moveTo(b[i], b[i + 1]); i += 2; break; case 6: t.lineTo(b[i], b[i + 1]); i += 2; break; case 7: t.closePath(); break; case 8: t.rect(b[i], b[i + 1], b[i + 2], b[i + 3]); i += 4; break;
    case 9: t.arc(b[i], b[i + 1], b[i + 2], b[i + 3], b[i + 4], !!b[i + 5]); i += 6; break; case 10: t.ellipse(b[i], b[i + 1], b[i + 2], b[i + 3], b[i + 4], b[i + 5], b[i + 6], !!b[i + 7]); i += 8; break;
    case 11: t.arcTo(b[i], b[i + 1], b[i + 2], b[i + 3], b[i + 4]); i += 5; break; case 12: t.quadraticCurveTo(b[i], b[i + 1], b[i + 2], b[i + 3]); i += 4; break; case 13: t.bezierCurveTo(b[i], b[i + 1], b[i + 2], b[i + 3], b[i + 4], b[i + 5]); i += 6; break;
    case 40: t.roundRect(b[i], b[i + 1], b[i + 2], b[i + 3], b[i + 4]); i += 5; break; case 42: P = new Path2D(); break; case 43: P = null; break;
    case 14: { const r = b[i++] ? 'evenodd' : 'nonzero'; if (P) x.fill(P, r); else x.fill(r); break; } case 15: if (P) x.stroke(P); else x.stroke(); break; case 16: { const r = b[i++] ? 'evenodd' : 'nonzero'; if (P) x.clip(P, r); else x.clip(r); break; }
    case 17: x.fillRect(b[i], b[i + 1], b[i + 2], b[i + 3]); i += 4; break; case 18: x.strokeRect(b[i], b[i + 1], b[i + 2], b[i + 3]); i += 4; break; case 19: x.clearRect(b[i], b[i + 1], b[i + 2], b[i + 3]); i += 4; break;
    case 41: x.save(); x.resetTransform(); x.clearRect(0, 0, x.canvas.width, x.canvas.height); x.restore(); break; case 20: x.fillText(s[b[i]], b[i + 1], b[i + 2]); i += 3; break; case 21: x.strokeText(s[b[i]], b[i + 1], b[i + 2]); i += 3; break; case 22: i += 9; break;
    case 23: x.fillStyle = css(b, i); i += 4; break; case 24: x.strokeStyle = css(b, i); i += 4; break;
    case 25: case 26: { const a = b.slice(i + 1, i + 7), g = b[i] ? x.createRadialGradient(...a) : x.createLinearGradient(a[0], a[1], a[2], a[3]), k = b[i + 7]; i += 8; for (let j = 0; j < k; j++, i += 5) g.addColorStop(b[i], css(b, i + 1)); if (o === 25) x.fillStyle = g; else x.strokeStyle = g; break; }
    case 27: x.lineWidth = b[i++]; break; case 28: x.lineCap = ['butt', 'round', 'square'][b[i++]]; break; case 29: x.lineJoin = ['miter', 'round', 'bevel'][b[i++]]; break; case 30: { const k = b[i++]; x.setLineDash(b.slice(i, i + k)); i += k; break; } case 31: x.lineDashOffset = b[i++]; break;
    case 32: x.font = s[b[i++]]; break; case 33: x.textAlign = AL[b[i++]]; break; case 34: x.textBaseline = BL[b[i++]]; break; case 35: x.globalAlpha = b[i++]; break;
    case 36: x.shadowColor = css(b, i); x.shadowBlur = b[i + 4]; x.shadowOffsetX = b[i + 5]; x.shadowOffsetY = b[i + 6]; i += 7; break; case 37: x.imageSmoothingEnabled = !!b[i++]; break; case 38: x.letterSpacing = b[i++] + 'px'; break; case 39: x.miterLimit = b[i++]; break;
    default: throw new Error('drawing command ' + o);
  } }
}
let rects = {}, errors = 0;
const measure = (r, out) => { for (const e of r.querySelectorAll('[data-r]')) { const u = e.dataset.u, q = e.getBoundingClientRect(), v = [q.left, q.top, q.width, q.height].map((k) => Math.round(k * 10) / 10); if (String(rects[u]) !== String(v)) out[u] = rects[u] = v; } };
const report = () => { const o = {}; measure(document.body, o); if (Object.keys(o).length) send({ t: 'rects', r: o }); };
window.J = (m) => { try {
  if (m.b !== undefined) document.body.className = m.b;
  for (const [id, html] of m.r || []) { const t = document.createElement('template'); t.innerHTML = html; const n = t.content.firstElementChild, o = document.getElementById(id); if (o) morph(o, n); else document.body.appendChild(n); const e = o || n; values(e); if (e._off === undefined) e._off = false; }
  if (m.v) for (const e of document.body.children) if (e.dataset.u) e.style.setProperty('display', m.v.includes(e.id) ? '' : 'none', 'important');
  // a page that is not open yet: how large its parts will be
  if (m.pre) for (const id of m.pre) { const e = document.getElementById(id), c = e.className; e.classList.remove('hidden'); e.style.setProperty('display', ''); e.style.visibility = 'hidden'; const o = {}; measure(e, o); e.className = c; e.style.visibility = ''; e.style.setProperty('display', 'none', 'important'); send({ t: 'rects', r: o }); }
  report();
  for (const c of m.c || []) { const e = $u(c.u); if (!e) continue; if (c.w !== undefined) { e.width = c.w; e.height = c.h; } run(e.getContext('2d'), c.b, c.s); }
  for (const u of m.sc || []) { const e = $u(u); if (e) e.scrollIntoView({ block: 'nearest' }); }
} catch (e) { if (errors++ < 5) send({ t: 'error', m: String(e && e.stack || e) }); } };
const on = (e, t) => e.target.closest && e.target.closest(`[data-e~="${t}"]`), near = (e) => e.target.closest && e.target.closest('[data-u]');
const ev = (t, u, e, o) => { const r = $u(u).getBoundingClientRect(); send({ t: 'ev', k: t, u, x: e.clientX || 0, y: e.clientY || 0, ox: (e.clientX || 0) - r.left, oy: (e.clientY || 0) - r.top, p: e.pointerId || 1, ...o }); };
const state = (e) => (e.value === undefined || e.tagName === 'BUTTON' ? {} : { v: String(e.value), c: !!e.checked });
addEventListener('click', (e) => { const n = near(e); if (n) ev('click', n.dataset.u, e, state(n)); if (n && n.closest('#replay-ui') && document.activeElement) document.activeElement.blur(); }, true);
for (const t of ['input', 'change']) addEventListener(t, async (e) => { const n = near(e); if (!n) return; if (n.type === 'file') { if (t !== 'change' || !n.files[0]) return; const f = n.files[0], r = new FileReader(); r.onload = () => { ev('change', n.dataset.u, e, { f: { name: f.name, type: f.type, d: r.result.slice(r.result.indexOf(',') + 1) } }); n.value = ''; }; r.readAsDataURL(f); return; } n._sent = n.value; ev(t, n.dataset.u, e, state(n)); }, true);
addEventListener('pointerdown', (e) => { const n = near(e); if (!n) return; if (n.tagName === 'CANVAS') { try { n.setPointerCapture(e.pointerId); } catch (q) {} e.preventDefault(); if (document.activeElement) document.activeElement.blur(); } ev('pointerdown', n.dataset.u, e); }, true);
for (const t of ['pointerup', 'pointercancel', 'pointerover']) addEventListener(t, (e) => { const n = on(e, t); if (n) ev(t, near(e).dataset.u, e); }, true);
let mv = null; addEventListener('pointermove', (e) => { const n = on(e, 'pointermove'); if (!n) return; if (!mv) setTimeout(() => { const [u, q] = mv; mv = null; if ($u(u)) ev('pointermove', u, q); }, 12); mv = [n.dataset.u, e]; }, true);
addEventListener('pointerout', (e) => { const n = on(e, 'pointerleave'); if (n && !(e.relatedTarget && n.contains(e.relatedTarget))) ev('pointerleave', n.dataset.u, e); }, true);
addEventListener('wheel', (e) => { const n = on(e, 'wheel'); if (n) { e.preventDefault(); ev('wheel', n.dataset.u, e, { dx: e.deltaX, dy: e.deltaY, dm: e.deltaMode }); } }, { capture: true, passive: false });
const typing = () => { const a = document.activeElement; return a && (a.tagName === 'TEXTAREA' || (a.tagName === 'INPUT' && !/checkbox|range|color|file/.test(a.type)) || a.tagName === 'SELECT'); };
for (const t of ['keydown', 'keyup']) addEventListener(t, (e) => { if (e.metaKey || e.repeat || (typing() && e.code !== 'Escape')) return; send({ t: 'key', k: t, code: e.code, s: e.shiftKey }); if (!/^(Tab|Space|Enter|Arrow|Page|Home|End)/.test(e.code)) e.preventDefault(); }, true);
addEventListener('contextmenu', (e) => { if (!typing()) e.preventDefault(); }); addEventListener('dragstart', (e) => e.preventDefault());
addEventListener('resize', () => { report(); send({ t: 'resized' }); }); addEventListener('scroll', report, true);
send({ t: 'up' });
