// Clicks, typing, pointer and keys on the pages, sent to the game.
import { post, elementByNumber } from './post.js';

const MOVE_MS = 12;
const numbered = (e) => e.target.closest?.('[data-u]');
const listening = (e, type) => e.target.closest?.(`[data-e~="${type}"]`);
const capture = (type, handler) => addEventListener(type, handler, true);

function postEvent(type, number, e, extra) {
  const { left, top } = elementByNumber(number).getBoundingClientRect();
  const x = e.clientX || 0, y = e.clientY || 0;
  post({ t: 'ev', k: type, u: number, x, y, ox: x - left, oy: y - top, p: e.pointerId || 1, ...extra });
}

const valueOf = (el) =>
  el.value === undefined || el.tagName === 'BUTTON' ? {} : { v: String(el.value), c: !!el.checked };

function postFile(input, e) {
  const [file] = input.files, reader = new FileReader();
  reader.onload = () => {
    const base64 = reader.result.slice(reader.result.indexOf(',') + 1);
    postEvent('change', input.dataset.u, e, { f: { name: file.name, type: file.type, d: base64 } });
    input.value = '';
  };
  reader.readAsDataURL(file);
}

capture('click', (e) => {
  const el = numbered(e);
  if (!el) return;
  postEvent('click', el.dataset.u, e, valueOf(el));
  if (el.closest('#replay-ui')) document.activeElement?.blur();
});

for (const type of ['input', 'change'])
  capture(type, (e) => {
    const el = numbered(e);
    if (!el) return;
    if (el.type === 'file') {
      if (type === 'change' && el.files[0]) postFile(el, e);
      return;
    }
    el.typed = el.value;
    postEvent(type, el.dataset.u, e, valueOf(el));
  });

capture('pointerdown', (e) => {
  const el = numbered(e);
  if (!el) return;
  if (el.tagName === 'CANVAS') {
    try {
      el.setPointerCapture(e.pointerId);
    } catch {}
    e.preventDefault();
    document.activeElement?.blur();
  }
  postEvent('pointerdown', el.dataset.u, e);
});

for (const type of ['pointerup', 'pointercancel', 'pointerover'])
  capture(type, (e) => {
    if (listening(e, type)) postEvent(type, numbered(e).dataset.u, e);
  });

let lastMove = null;
capture('pointermove', (e) => {
  const el = listening(e, 'pointermove');
  if (!el) return;
  if (!lastMove)
    setTimeout(() => {
      const [number, event] = lastMove;
      lastMove = null;
      if (elementByNumber(number)) postEvent('pointermove', number, event);
    }, MOVE_MS);
  lastMove = [el.dataset.u, e];
});

capture('pointerout', (e) => {
  const el = listening(e, 'pointerleave');
  if (el && !(e.relatedTarget && el.contains(e.relatedTarget))) postEvent('pointerleave', el.dataset.u, e);
});

addEventListener('wheel', (e) => {
  const el = listening(e, 'wheel');
  if (!el) return;
  e.preventDefault();
  postEvent('wheel', el.dataset.u, e, { dx: e.deltaX, dy: e.deltaY, dm: e.deltaMode });
}, { capture: true, passive: false });

const isTyping = () => {
  const el = document.activeElement;
  if (!el) return false;
  if (el.tagName === 'INPUT') return !/checkbox|range|color|file/.test(el.type);
  return el.tagName === 'TEXTAREA' || el.tagName === 'SELECT';
};

for (const type of ['keydown', 'keyup'])
  capture(type, (e) => {
    if (e.metaKey || e.repeat || (isTyping() && e.code !== 'Escape')) return;
    post({ t: 'key', k: type, code: e.code, s: e.shiftKey });
    if (!/^(Tab|Space|Enter|Arrow|Page|Home|End)/.test(e.code)) e.preventDefault();
  });

addEventListener('contextmenu', (e) => {
  if (!isTyping()) e.preventDefault();
});
addEventListener('dragstart', (e) => e.preventDefault());
