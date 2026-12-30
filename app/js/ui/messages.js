// Short messages: toasts, advice ahead of time, the hint line and the large message in the middle.
import { $, isShown, SYS, MONO, CYAN, AMBER, GREEN, RED } from './theme.js';

const TOAST_LINES = [['bad', RED], ['good', GREEN], ['warn', AMBER]];

export function drawToasts(surface, y) {
  const font = `600 13px ${SYS}`;
  for (const el of $('#toasts').children) {
    const w = surface.measure(el.textContent, font) + 22, x = surface.w - 14 - w;
    const [, line] = TOAST_LINES.find(([name]) => el.classList.contains(name)) || [0, 'rgba(255,255,255,.2)'];
    surface.box(x, y, w, 26, 8, 'rgba(8,16,24,.8)', line);
    surface.text(el.textContent, x + 11, y + 17.5, font, { alpha: el.classList.contains('out') ? 0.4 : 1 });
    y += 31;
  }
}

export function drawAdvice(surface) {
  const card = $('#advice');
  if (!isShown(card)) return;
  const soon = card.classList.contains('soon'), font = `700 14px ${SYS}`;
  const lines = surface.wrap(card.querySelector('.tx').textContent, font, 345), h = 42 + lines.length * 18;
  surface.box(14, 72, 380, h, 10, 'rgba(8,16,24,.82)');
  surface.rect(14, 78, 4, h - 12, soon ? AMBER : CYAN);
  surface.text(card.querySelector('.lb').textContent, 28, 89, `700 10px ${SYS}`, { alpha: 0.7, spacing: 1.4 });
  const countdown = { color: soon ? AMBER : '#9fdcff', align: 'right' };
  surface.text(card.querySelector('.cd').textContent, 382, 96, `900 22px ${MONO}`, countdown);
  lines.forEach((line, i) => surface.text(line, 28, 115 + i * 18, font));
}

export function drawHint(surface) {
  const el = $('#hint'), text = el.textContent;
  if (!text) return;
  const due = el.classList.contains('due'), font = `${due ? 800 : 600} 15px ${SYS}`;
  const lines = surface.wrap(text, font, 720), middle = surface.w / 2;
  const w = Math.max(...lines.map((line) => surface.measure(line, font))) + 34, h = lines.length * 20 + 14;
  const y = surface.h - 206 - h;
  const fill = due ? 'rgba(40,28,0,.85)' : 'rgba(8,16,24,.62)', line = due ? AMBER : 'rgba(255,255,255,.15)';
  surface.box(middle - w / 2, y, w, h, 8, fill, line);
  const style = { color: due ? '#fff3c4' : undefined, align: 'center' };
  lines.forEach((l, i) => surface.text(l, middle, y + 22 + i * 20, font, style));
}

export function drawBigMessage(surface) {
  const el = $('#msg');
  if (!el.classList.contains('show')) return;
  const title = el.querySelector('.t').textContent, font = `900 34px ${SYS}`;
  const x = surface.w / 2, y = surface.h * 0.31;
  surface.text(title, x + 1.5, y + 2, font, { color: '#000', align: 'center', alpha: 0.55 });
  surface.text(title, x, y, font, { color: '#fff', align: 'center' });
  const below = { color: '#fff', align: 'center', alpha: 0.9 };
  surface.text(el.querySelector('.s').textContent, x, y + 26, `600 16px ${SYS}`, below);
}
