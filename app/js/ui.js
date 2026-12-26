// The HTML parts of the screen (cards, levers, messages, results) drawn with Canvas 2D from the text the game writes into its page.
const $ = (s) => document.querySelector(s);
const MONO = '"SF Mono"', SYS = 'system-ui';
const vis = (e) => e && !e.classList.contains('hidden');
export class UI {
  constructor(game) { this.g = game; this.c = document.createElement('canvas'); this.x = this.c.getContext('2d'); this.p = document.createElement('canvas'); this.px = this.p.getContext('2d'); this.panelHits = []; this.hits = []; this.fade = new Map(); this.menu = null; }
  resize(w, h, k) { this.w = w; this.h = h; this.k = k; this.c.width = Math.round(w * k); this.c.height = Math.round(h * k); this.p.width = Math.round(244 * k); this.p.height = Math.round(178 * k); }
  // levers and buttons at the bottom right: a small picture of their own, every frame
  drawPanel() { const x = this.x, h = this.hits; this.x = this.px; this.hits = this.panelHits = []; this.x.setTransform(this.k, 0, 0, this.k, 0, 0); this.x.clearRect(0, 0, 244, 178); this.x.translate(256 - this.w, 190 - this.h); this.controls(); this.x = x; this.hits = h; }
  box(x, y, w, h, r = 10, bg, line = 'rgba(255,255,255,.18)') { const c = this.x; c.beginPath(); c.roundRect(x, y, w, h, r); c.fillStyle = bg || (this.night ? 'rgba(4,8,14,.78)' : 'rgba(10,20,30,.72)'); c.fill(); if (line) { c.strokeStyle = line; c.lineWidth = 1; c.stroke(); } }
  t(s, x, y, font, col = '#eef4f8', al = 'left', a = 1, sp = 0) { const c = this.x; c.globalAlpha = a; c.font = font; c.fillStyle = col; c.textAlign = al; c.textBaseline = 'alphabetic'; c.letterSpacing = sp + 'px'; c.fillText(s, x, y); c.globalAlpha = 1; c.letterSpacing = '0px'; }
  mw(s, font, sp = 0) { const c = this.x; c.font = font; c.letterSpacing = sp + 'px'; const w = c.measureText(s).width; c.letterSpacing = '0px'; return w; }
  wrap(s, font, w) { const out = []; let l = ''; for (const q of String(s).split(/\s+/)) { const n = l ? l + ' ' + q : q; if (l && this.mw(n, font) > w) { out.push(l); l = q; } else l = n; } if (l) out.push(l); return out; }
  btn(el, x, y, w, h, primary) { this.box(x, y, w, h, 8, primary ? '#5fe6ff' : '#16232e'); this.t(el.textContent.trim(), x + w / 2, y + h / 2 + 5, `700 13px ${SYS}`, primary ? '#08131f' : '#eef4f8', 'center'); this.hits.push([x, y, w, h, el]); }
  // where the game's own layout code expects its elements
  layout() {
    const W = this.w, H = this.h, tg = $('#target'); tg.__rect = [W - 14 - 214, 12, 214, tg.classList.contains('nobox') ? 88 : 122]; $('#ctl').__rect = [W - 12 - 244, H - 12 - 178, 244, 178];
    const m = this.g.mapRect; if (m) $('#map').__rect = [m.x, m.y, m.w, m.h];
  }
  draw(now) {
    const x = this.x, W = this.w, H = this.h, g = this.g; this.hits = []; this.panel = false; this.night = document.body.classList.contains('night');
    x.setTransform(this.k, 0, 0, this.k, 0, 0); x.clearRect(0, 0, W, H); this.layout();
    const playing = document.body.classList.contains('playing');
    if (playing && vis($('#topbar'))) this.flight(now);
    if (vis($('#boarding'))) this.boarding();
    if (vis($('#loading')) && !(globalThis.__web && globalThis.__web.up)) { this.box(W / 2 - 180, H / 2 - 70, 360, 140, 16, 'rgba(10,20,30,.94)'); this.t('JETLINE', W / 2, H / 2 - 18, `900 34px ${SYS}`, '#fff', 'center', 1, 4); const p = parseFloat($('#load-bar').style.width) || 0; this.box(W / 2 - 140, H / 2 + 6, 280, 8, 4, 'rgba(255,255,255,.12)', null); if (p > 1) this.box(W / 2 - 140, H / 2 + 6, 2.8 * p, 8, 4, '#5fe6ff', null); this.t($('#load-text').textContent, W / 2, H / 2 + 42, `500 13px ${SYS}`, '#cfe0ea', 'center'); }
  }
  flight(now) {
    const x = this.x, W = this.w, H = this.h; let px = 14;
    for (const d of $('#topbar').children) { if (d.style.display === 'none') continue; const s = d.querySelector('small').textContent.trim().toUpperCase(), b = d.querySelector('b').textContent, w = Math.max(84, this.mw(s, `400 10px ${SYS}`, 1.2) + 26, this.mw(b, `700 18px ${MONO}`) + 26); this.box(px, 12, w, 48); this.t(s, px + 12, 28, `400 10px ${SYS}`, '#eef4f8', 'left', 0.6, 1.2); this.t(b, px + 12, 50, `700 18px ${MONO}`); px += w + 10; }
    const A0 = globalThis.__app; if (A0.ap || A0.apReady) { const l = Math.max(0, Math.round(A0.apLeft)), b = A0.ap ? `ON  ${Math.floor(l / 60)}:${String(l % 60).padStart(2, '0')}` : 'READY · O', s = A0.ap ? (l < 60 ? 'AUTOPILOT · YOU FLY SOON' : 'AUTOPILOT · O TO TAKE OVER') : 'AUTOPILOT', w = Math.max(this.mw(s, `400 10px ${SYS}`, 1.2), this.mw(b, `700 18px ${MONO}`)) + 26; this.box(px, 12, w, 48, 10, null, A0.ap ? (l < 60 ? '#ffcf3a' : '#6dff9c') : undefined); this.t(s, px + 12, 28, `400 10px ${SYS}`, '#eef4f8', 'left', 0.6, 1.2); this.t(b, px + 12, 50, `700 18px ${MONO}`, A0.ap ? (l < 60 ? '#ffcf3a' : '#6dff9c') : '#eef4f8'); }
    const T = $('#target'), r = T.__rect; if (vis(T)) {
      x.globalAlpha = 1; const dim = T.classList.contains('dim') ? 0.35 : 1; this.box(...r); this.t($('#tg-kind').textContent, r[0] + 14, r[1] + 20, `400 10px ${SYS}`, '#eef4f8', 'left', 0.6 * dim, 1.2); this.t($('#tg-name').textContent, r[0] + 14, r[1] + 42, `800 20px ${MONO}`, '#ff5ce1', 'left', dim);
      let y = r[1] + 62; for (const [l, id] of T.classList.contains('nobox') ? [['SPD', 'tg-spd'], ['DIST', 'tg-dist']] : [['ALT', 'tg-alt'], ['SPD', 'tg-spd'], ['DIST', 'tg-dist'], ['BOX', 'tg-count']]) { const v = $('#' + id).textContent; if (!v) continue; this.t(l, r[0] + 14, y, `600 13px ${MONO}`, '#eef4f8', 'left', 0.6 * dim); this.t(v, r[0] + 66, y, `600 13px ${MONO}`, '#eef4f8', 'left', dim); y += 15.5; }
    }
    const m = this.g.mapRect; if (m) { this.mapTabs(m); x.beginPath(); x.roundRect(m.x - 0.5, m.y - 24.5, m.w + 1, m.h + 25, 4); x.strokeStyle = 'rgba(255,255,255,.3)'; x.lineWidth = 1; x.stroke(); let y = m.y + m.h + 12; for (const d of $('#toasts').children) { const s = d.textContent, f = `600 13px ${SYS}`, w = this.mw(s, f) + 22; const c = d.classList; this.box(W - 14 - w, y, w, 26, 8, 'rgba(8,16,24,.8)', c.contains('bad') ? '#ff6a6a' : c.contains('good') ? '#6dff9c' : c.contains('warn') ? '#ffcf3a' : 'rgba(255,255,255,.2)'); this.t(s, W - 14 - w + 11, y + 17.5, f, '#eef4f8', 'left', c.contains('out') ? 0.4 : 1); y += 31; } }
    const A = $('#advice'); if (vis(A)) { const s = A.classList.contains('soon'), f = `700 14px ${SYS}`, L = this.wrap(A.querySelector('.tx').textContent, f, 345), h = 42 + L.length * 18; this.box(14, 72, 380, h, 10, 'rgba(8,16,24,.82)'); x.fillStyle = s ? '#ffcf3a' : '#5fe6ff'; x.fillRect(14, 78, 4, h - 12); this.t(A.querySelector('.lb').textContent, 28, 89, `700 10px ${SYS}`, '#eef4f8', 'left', 0.7, 1.4); this.t(A.querySelector('.cd').textContent, 382, 96, `900 22px ${MONO}`, s ? '#ffcf3a' : '#9fdcff', 'right'); L.forEach((l, i) => this.t(l, 28, 115 + i * 18, f)); }
    const V = $('#vcard'); if (vis(V)) this.speed(V);
    const hint = $('#hint'), ht = hint.textContent; if (ht) { const due = hint.classList.contains('due'), f = `${due ? 800 : 600} 15px ${SYS}`, L = this.wrap(ht, f, 720), w = Math.max(...L.map((l) => this.mw(l, f))) + 34, h = L.length * 20 + 14, y = H - 206 - h; this.box(W / 2 - w / 2, y, w, h, 8, due ? 'rgba(40,28,0,.85)' : 'rgba(8,16,24,.62)', due ? '#ffcf3a' : 'rgba(255,255,255,.15)'); L.forEach((l, i) => this.t(l, W / 2, y + 22 + i * 20, f, due ? '#fff3c4' : '#eef4f8', 'center')); }
    const M = $('#msg'); if (M.classList.contains('show')) { this.t(M.querySelector('.t').textContent, W / 2 + 1.5, H * 0.31 + 2, `900 34px ${SYS}`, '#000', 'center', 0.55); this.t(M.querySelector('.t').textContent, W / 2, H * 0.31, `900 34px ${SYS}`, '#fff', 'center'); this.t(M.querySelector('.s').textContent, W / 2, H * 0.31 + 26, `600 16px ${SYS}`, '#fff', 'center', 0.9); }
    this.panel = true;
    if (!document.body.classList.contains('cards-folded') && W > 900) this.keys();
  }
  // the map panel's two tabs and the vertical speed calculator (web/src/vs-calc.js writes the figures)
  mapTabs(m) {
    const x = this.x, half = m.w / 2, on = this.g.vsPanel.on, S = m.w / 214;
    [['#mt-map', false], ['#mt-vs', true]].forEach(([id, v], i) => { const e = $(id), X = m.x + i * half, a = on === v; x.fillStyle = a ? '#1d3346' : 'rgba(8,16,24,.9)'; x.fillRect(X, m.y - 24, half, 24); if (a) { x.fillStyle = '#5fe6ff'; x.fillRect(X, m.y - 2, half, 2); } this.t(e.textContent, X + half / 2, m.y - 8, `700 10px ${SYS}`, '#eef4f8', 'center', a ? 1 : 0.6, 1); this.hits.push([X, m.y - 24, half, 24, e]); });
    if (!on) return;
    x.fillStyle = this.night ? 'rgba(4,8,14,.9)' : 'rgba(11,26,36,.94)'; x.fillRect(m.x, m.y, m.w, m.h); x.save(); x.translate(m.x, m.y); x.scale(S, S);
    const f = `600 12px ${MONO}`, row = (l, id, y, col = '#eef4f8', w = 600) => { this.t(l, 12, y, f, '#eef4f8', 'left', 0.6); this.t($(id).textContent, 202, y, `${w} 12px ${MONO}`, col, 'right'); }, line = (y) => { x.fillStyle = 'rgba(255,255,255,.18)'; x.fillRect(12, y, 190, 1); };
    row('CALCULATED', '#vc-time', 18); row('IAS', '#vc-ias', 34); row('NEXT', '#vc-wpt', 50, '#ff5ce1', 800); row('DISTANCE', '#vc-dist', 66); row('ALTITUDE', '#vc-alt', 82); line(89);
    row('TARGET ALT', '#vc-tgt', 105); row('NEEDED V/S', '#vc-need', 121, '#5fe6ff', 800); row('YOUR V/S', '#vc-vs', 137); line(144);
    const c = $('#vc-res').classList, col = c.contains('ok') ? '#6dff9c' : c.contains('off') ? '#ffcf3a' : '#eef4f8';
    this.t($('#vc-at').textContent, 12, 160, `600 11px ${MONO}`, '#eef4f8', 'left', 0.6); this.t($('#vc-est').textContent, 12, 181, `800 19px ${MONO}`, col); this.t($('#vc-note').textContent, 12, 200, f, col); x.restore();
  }
  speed(V) {
    const x = this.x, y0 = 168; if (V.classList.contains('folded')) { this.box(0, y0, 24, 92, 8, 'rgba(8,16,24,.86)'); x.save(); x.translate(8, y0 + 12); x.rotate(Math.PI / 2); this.t('SPEEDS ▸', 0, 0, `800 10px ${SYS}`, '#ffcf3a', 'left', 1, 1.6); x.restore(); this.hits.push([0, y0, 24, 92, V]); return; }
    const k = +(/scale\(([\d.]+)/.exec(V.style.transform || '') || [0, 1])[1]; x.save(); x.translate(14, y0); x.scale(k, k); const rows = V.querySelectorAll('.row'), h = 62 + rows.length * 27; this.box(0, 0, 262, h, 10, 'rgba(8,16,24,.86)'); x.fillStyle = '#ffcf3a'; x.fillRect(0, 6, 4, h - 12);
    this.t(V.querySelector('b').textContent, 14, 21, `800 13px ${SYS}`); this.t('SPEED CARD', 250, 21, `700 9px ${SYS}`, '#eef4f8', 'right', 0.65, 1); this.t(V.querySelector('.sub').textContent, 14, 37, `400 11px ${SYS}`, '#eef4f8', 'left', 0.65);
    let y = 46; for (const r of rows) { const c = r.classList.contains('to') ? '#5fe6ff' : r.classList.contains('fl') ? '#ffcf3a' : '#ff5a5a', s = r.querySelector('span'); this.t(s.childNodes[0].textContent, 14, y + 11, `700 11px ${SYS}`); this.t(s.querySelector('i').textContent, 14, y + 21, `600 9px ${SYS}`, '#eef4f8', 'left', 0.6); this.box(72, y + 5, 124, 10, 3, 'rgba(255,255,255,.08)', null); this.box(72, y + 5, 1.24 * parseFloat(r.querySelector('.bar b').style.width), 10, 3, c, null); this.t(r.querySelector('em').textContent, 250, y + 15, `800 13px ${MONO}`, '#eef4f8', 'right'); y += 27; }
    x.restore(); this.hits.push([14, y0, 262 * k, h * k, V]);
  }
  controls() {
    const x = this.x, W = this.w, H = this.h, X = W - 256, Y = H - 190; this.box(X, Y, 244, 178, 12);
    [['#lv-thr', '#2b8a4f', '#6dff9c'], ['#lv-brk', '#8a5b2b', '#ffcf3a']].forEach(([id, a, b], i) => { const e = $(id), lx = X + 10 + i * 68, p = parseFloat(e.querySelector('.lv-fill').style.height) || 0; this.t(e.querySelector('.lbl').textContent, lx + 29, Y + 20, `700 10px ${SYS}`, '#eef4f8', 'center', 0.7, 1); this.box(lx + 14, Y + 27, 30, 118, 8, '#141f29'); if (p > 0) this.box(lx + 17, Y + 142 - 1.12 * p, 24, 1.12 * p, 5, b, null); this.box(lx + 6, Y + 127 - p, 46, 16, 5, '#dfe6ec', '#fff'); this.t(e.querySelector('.val').textContent, lx + 29, Y + 158, `700 13px ${MONO}`, '#eef4f8', 'center'); const tr = e.querySelector('.lv-track'); tr.__rect = [lx + 14, Y + 27, 30, 118]; this.hits.push([lx, Y + 22, 58, 126, tr, 'lever']); });
    this.t($('#n1').textContent, X + 39, Y + 171, `600 9.5px ${MONO}`, '#eef4f8', 'center', 0.7);
    const sb = (id, y, h, lab) => { const e = $(id), c = e.classList, col = c.contains('green') ? '#6dff9c' : c.contains('amber') ? '#ffbf3a' : c.contains('red') ? '#ff6a6a' : c.contains('on') ? '#ffcf3a' : '#eef4f8'; this.box(X + 148, y, 86, h, 8, '#16232e'); this.t(lab, X + 191, y + 13, `700 10px ${SYS}`, '#eef4f8', 'center', 1, 0.6); this.t(e.querySelector('span').textContent, X + 191, y + 28, `800 13px ${MONO}`, col, 'center'); this.hits.push([X + 148, y, 86, h, e]); };
    sb('#bt-gear', Y + 10, 34, 'GEAR'); sb('#bt-flap', Y + 48, 34, 'FLAPS · G/T'); sb('#bt-pbrk', Y + 86, 34, 'SPD BRK'); sb('#bt-brake', Y + 124, 34, 'BRAKES');
  }
  keys() {
    const K = $('#keys').children, X = 12, h = 11 * 17 + 18, Y = this.h - 12 - h; this.x.globalAlpha = 0.8; this.box(X, Y, 364, h, 12); let y = Y + 21;
    for (let i = 0; i + 1 < K.length; i += 2) { this.t(K[i].textContent, X + 12, y, `700 11px ${MONO}`, '#ffcf3a', 'left', 0.85); this.t(K[i + 1].textContent.replace(/\s+/g, ' '), X + 58, y, `400 11.5px ${SYS}`, '#eef4f8', 'left', 0.8); y += 17; }
    this.t('N', X + 12, y, `700 11px ${MONO}`, '#ffcf3a', 'left', 0.85); this.t('Music off · all sound off · on', X + 58, y, `400 11.5px ${SYS}`, '#eef4f8', 'left', 0.8); y += 17;
    this.t('O', X + 12, y, `700 11px ${MONO}`, '#ffcf3a', 'left', 0.85); this.t('Autopilot on / off, from SID to STAR', X + 58, y, `400 11.5px ${SYS}`, '#eef4f8', 'left', 0.8);
  }
  boarding() { const B = $('#boarding'), c = B.querySelector('canvas'), w = parseFloat(c.style.width) || 600, h = parseFloat(c.style.height) || 200, X = this.w / 2 - w / 2 - 12, Y = this.h * 0.08; this.box(X, Y, w + 24, h + 76, 14, 'rgba(10,16,26,.86)'); this.t(B.querySelector('[data-title]').textContent, X + 12, Y + 24, `700 15px ${SYS}`); this.t(B.querySelector('[data-sub]').textContent, X + 12, Y + 41, `400 11px ${SYS}`, '#eef4f8', 'left', 0.7); this.t('Click, Enter or Space to skip', X + 12, Y + h + 66, `400 11px ${SYS}`, '#eef4f8', 'left', 0.85); this.brd = [c, X + 12, Y + 48, w, h]; this.hits.push([X, Y, w + 24, h + 76, B.querySelector('[data-skip]')]); }
  down(x, y) { const H = this.panel ? [...this.panelHits, ...this.hits] : this.hits; for (let i = H.length - 1; i >= 0; i--) { const [a, b, w, h, el, k] = H[i]; if (x >= a && x <= a + w && y >= b && y <= b + h) { if (k === 'lever') { this.drag = el; this.ptr('pointerdown', x, y); } else if (typeof el === 'function') el(); else { const e = new Event('pointerdown', { bubbles: true, clientX: x, clientY: y, pointerId: 1 }); el.dispatchEvent(e); el.click(); } return true; } } return false; }
  ptr(t, x, y) { if (this.drag) this.drag.dispatchEvent(new Event(t, { bubbles: true, clientX: x, clientY: y, pointerId: 1 })); if (t === 'pointerup') this.drag = null; }
}
