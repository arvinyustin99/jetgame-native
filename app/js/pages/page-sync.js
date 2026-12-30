// The game's menu pages, shown by a web view over the picture (page/client.js). The game writes its own document as
// always; whatever changed in it is sent over. Later changes to the web game's menus come along by themselves.
import { serialize } from './serialize.js';

const native = globalThis.__native;
const DRAWN_WITH_METAL = new Set([
  'gl', 'hz', 'hud', 'topbar', 'target', 'msg', 'boarding', 'hint', 'vcard', 'advice', 'bottom', 'stick'
]);

export const web = (globalThis.__web = { up: false, shown: false });
globalThis.__scrolls = [];

const sent = new Map(); // id of a page -> HTML the web view has
let sentVisible = '', sentBodyClass = '', sendAll = false;

export const pages = () => document.body.children.filter((el) => el.id && !DRAWN_WITH_METAL.has(el.id));

function isOpen(page, playing) {
  if (page.id === 'menu-bg') return !page.classList.contains('off');
  if (page.id === 'toasts') return !playing && page.childNodes.length > 0;
  return !page.classList.contains('hidden');
}

function show(on) {
  if (web.shown === on) return;
  web.shown = on;
  native.webShow(on ? 1 : 0);
}

function changedPages(list) {
  const changed = [];
  for (const page of list) {
    const html = serialize(page);
    if (sent.get(page.id) === html) continue;
    sent.set(page.id, html);
    changed.push([page.id, html]);
  }
  return changed;
}

const round = (v) => Math.round(v * 1e4) / 1e4;

// pictures inside the pages: their drawing commands go over, not the pixels
function takeDrawing(canvas) {
  const core = canvas.C, context = core.x;
  if (!canvas.mirrored || !context || (!context.n && core.made)) return null;
  const drawing = { u: canvas.__u, b: Array.from(context.b.subarray(0, context.n), round), s: context.s };
  if (!core.made) Object.assign(drawing, { w: core.w, h: core.h });
  core.made = true;
  context.n = 0;
  context.s = [];
  context.held.length = 0;
  return drawing;
}

function takeScrolls() {
  const numbers = globalThis.__scrolls.map((el) => el.__u);
  globalThis.__scrolls = [];
  return numbers;
}

function collectChanges(all, open) {
  const message = {}, bodyClass = document.body.className, ids = open.map((page) => page.id);
  if (bodyClass !== sentBodyClass) message.b = sentBodyClass = bodyClass;
  const changed = changedPages(sendAll ? all : open);
  if (changed.length) message.r = changed;
  if (String(ids) !== sentVisible || sendAll) {
    sentVisible = String(ids);
    message.v = ids;
  }
  if (sendAll && !ids.includes('routemap')) message.pre = ['routemap'];
  sendAll = false;
  const drawings = open.flatMap((page) => page.querySelectorAll('canvas')).map(takeDrawing).filter(Boolean);
  if (drawings.length) message.c = drawings;
  const scrolls = takeScrolls();
  if (scrolls.length) message.sc = scrolls;
  return message;
}

export function sync() {
  if (!web.up) return;
  const playing = document.body.classList.contains('playing');
  const all = pages(), open = all.filter((page) => isOpen(page, playing));
  const needed = open.some((page) => page.id !== 'menu-bg');
  if (!needed) {
    show(false);
    if (!sendAll) return;
  }
  const message = collectChanges(all, open);
  if (Object.keys(message).length) native.web(JSON.stringify(message));
  if (needed) show(true);
}

export function syncEverything() {
  sendAll = true;
  sync();
}

function mirror(canvas) {
  if (!canvas.mirrored) canvas.C.flush = () => {};
  canvas.mirrored = true;
  if (canvas.C.x) canvas.C.size(canvas.C.w, canvas.C.h);
}

// the web view (re)started with an empty page
export function startOver() {
  sent.clear();
  sentVisible = sentBodyClass = '?';
  web.up = true;
  web.shown = false;
  for (const page of pages()) page.querySelectorAll('canvas').forEach(mirror);
  syncEverything();
}
