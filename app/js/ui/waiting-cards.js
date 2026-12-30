// Cards shown while the player waits: boarding and loading.
import { $, percent, SYS, CYAN } from './theme.js';

// returns the picture of the cabin as [canvas, x, y, w, h]
export function drawBoardingCard(surface) {
  const card = $('#boarding'), canvas = card.querySelector('canvas'), small = `400 11px ${SYS}`;
  const w = percent(canvas.style.width) || 600, h = percent(canvas.style.height) || 200;
  const x = surface.w / 2 - w / 2 - 12, y = surface.h * 0.08;
  surface.box(x, y, w + 24, h + 76, 14, 'rgba(10,16,26,.86)');
  surface.text(card.querySelector('[data-title]').textContent, x + 12, y + 24, `700 15px ${SYS}`);
  surface.text(card.querySelector('[data-sub]').textContent, x + 12, y + 41, small, { alpha: 0.7 });
  surface.text('Click, Enter or Space to skip', x + 12, y + h + 66, small, { alpha: 0.85 });
  surface.hit(x, y, w + 24, h + 76, card.querySelector('[data-skip]'));
  return [canvas, x + 12, y + 48, w, h];
}

export function drawLoadingCard(surface) {
  const x = surface.w / 2, y = surface.h / 2, done = percent($('#load-bar').style.width);
  surface.box(x - 180, y - 70, 360, 140, 16, 'rgba(10,20,30,.94)');
  surface.text('JETLINE', x, y - 18, `900 34px ${SYS}`, { color: '#fff', align: 'center', spacing: 4 });
  surface.box(x - 140, y + 6, 280, 8, 4, 'rgba(255,255,255,.12)', null);
  if (done > 1) surface.box(x - 140, y + 6, 2.8 * done, 8, 4, CYAN, null);
  const text = $('#load-text').textContent;
  surface.text(text, x, y + 42, `500 13px ${SYS}`, { color: '#cfe0ea', align: 'center' });
}
