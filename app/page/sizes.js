// Tells the game the places and sizes of the elements it asked for.
import { post } from './post.js';

const known = {}; // number of an element -> [left, top, width, height]
const round = (v) => Math.round(v * 10) / 10;

function changedSizes(root) {
  const changed = {};
  for (const el of root.querySelectorAll('[data-r]')) {
    const { left, top, width, height } = el.getBoundingClientRect(), { u: number } = el.dataset;
    const rect = [left, top, width, height].map(round);
    if (String(known[number]) !== String(rect)) changed[number] = known[number] = rect;
  }
  return changed;
}

export function reportSizes() {
  const changed = changedSizes(document.body);
  if (Object.keys(changed).length) post({ t: 'rects', r: changed });
}

// a page that is not open yet: how large its parts will be
export function reportSizesOfClosedPage(id) {
  const page = document.getElementById(id), { className } = page;
  page.classList.remove('hidden');
  page.style.setProperty('display', '');
  page.style.visibility = 'hidden';
  const changed = changedSizes(page);
  page.className = className;
  page.style.visibility = '';
  page.style.setProperty('display', 'none', 'important');
  post({ t: 'rects', r: changed });
}
