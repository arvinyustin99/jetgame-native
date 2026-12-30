// Shows the game's menu pages. The game itself runs elsewhere (JavaScriptCore) and sends its pages as text.
import { morph, applyValues } from './morph.js';
import { replay } from './drawing.js';
import { reportSizes, reportSizesOfClosedPage } from './sizes.js';
import { post, elementByNumber } from './post.js';
import './input.js';

const MAX_ERRORS = 5;
let errors = 0;

function updatePage([id, html]) {
  const template = document.createElement('template');
  template.innerHTML = html;
  const fresh = template.content.firstElementChild, old = document.getElementById(id);
  if (old) morph(old, fresh);
  else document.body.appendChild(fresh);
  applyValues(old || fresh);
}

function showOnly(ids) {
  for (const page of document.body.children)
    if (page.dataset.u) page.style.setProperty('display', ids.includes(page.id) ? '' : 'none', 'important');
}

function draw({ u: number, w, h, b: numbers, s: texts }) {
  const canvas = elementByNumber(number);
  if (!canvas) return;
  if (w !== undefined) Object.assign(canvas, { width: w, height: h });
  replay(canvas.getContext('2d'), numbers, texts);
}

function applyMessage({ b: bodyClass, r: pages = [], v: visible, pre: closed = [], c: drawings = [], sc: scrolls = [] }) {
  if (bodyClass !== undefined) document.body.className = bodyClass;
  pages.forEach(updatePage);
  if (visible) showOnly(visible);
  closed.forEach(reportSizesOfClosedPage);
  reportSizes();
  drawings.forEach(draw);
  for (const number of scrolls) elementByNumber(number)?.scrollIntoView({ block: 'nearest' });
}

// called by Sources/App/MenuPages.swift
window.J = (message) => {
  try {
    applyMessage(message);
  } catch (e) {
    if (errors++ < MAX_ERRORS) post({ t: 'error', m: String((e && e.stack) || e) });
  }
};

addEventListener('resize', () => {
  reportSizes();
  post({ t: 'resized' });
});
addEventListener('scroll', reportSizes, true);
post({ t: 'up' });
