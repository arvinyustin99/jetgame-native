// What the web view reports: clicks and typing, sizes of elements, keys, errors.
import { walk } from '../browser/selectors.js';
import { pages, startOver, sync, syncEverything } from './page-sync.js';

const native = globalThis.__native;

function elementByNumber(number) {
  for (const page of pages()) {
    let found = page.__u === number ? page : null;
    if (!found)
      walk(page, (el) => {
        if (el.__u === number) found = el;
        return !!found;
      });
    if (found) return found;
  }
  return null;
}

function takeSizes(rects) {
  const observers = new Set();
  for (const number in rects) {
    const el = elementByNumber(+number);
    if (!el) continue;
    const before = el.__rect, now = rects[number];
    el.__rect = now;
    const resized = !before || before[2] !== now[2] || before[3] !== now[3];
    if (el.__ro && resized) el.__ro.forEach((observer) => observers.add(observer));
  }
  for (const observer of observers) observer.f([], observer);
  if (observers.size) sync();
}

function takeFile(el, { d: base64, type, name }) {
  const file = new Blob([native.unb64(base64)], { type });
  file.name = name;
  el.__files = [file];
}

function takeInput(message) {
  const el = elementByNumber(+message.u);
  if (!el) return;
  if (message.v !== undefined && el.type !== 'file') {
    el.checked = message.c;
    if (el.localName !== 'option') el.__v = message.v;
  }
  if (message.f) takeFile(el, message.f);
  el.dispatchEvent(new Event(message.k, {
    bubbles: message.k !== 'pointerleave',
    clientX: message.x,
    clientY: message.y,
    offsetX: message.ox,
    offsetY: message.oy,
    pointerId: message.p,
    deltaX: message.dx,
    deltaY: message.dy,
    deltaMode: message.dm,
    button: 0
  }));
  sync();
}

const handlers = {
  up: startOver,
  resized: syncEverything,
  rects: (message) => takeSizes(message.r),
  error: (message) => {
    globalThis.__errors = (globalThis.__errors || 0) + 1;
    native.log('page: ' + message.m);
  },
  key: (message) => {
    globalThis.__key(message.k, message.code, message.s);
    sync();
  }
};

globalThis.__webmsg = (json) => {
  const message = JSON.parse(json);
  (handlers[message.t] || takeInput)(message);
};
