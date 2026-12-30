import { $, isShown, SYS, MONO, CYAN, AMBER, DARK_CARD } from './theme.js';

const TOP = 168, ROW_H = 27;

function drawFolded(surface, card) {
  surface.box(0, TOP, 24, 92, 8, DARK_CARD);
  surface.within(8, TOP + 12, 1, () => {
    surface.ctx.rotate(Math.PI / 2);
    surface.text('SPEEDS ▸', 0, 0, `800 10px ${SYS}`, { color: AMBER, spacing: 1.6 });
  });
  surface.hit(0, TOP, 24, 92, card);
}

const barColor = (row) =>
  row.classList.contains('to') ? CYAN : row.classList.contains('fl') ? AMBER : '#ff5a5a';

function drawRow(surface, row, y) {
  const name = row.querySelector('span'), filled = parseFloat(row.querySelector('.bar b').style.width);
  surface.text(name.childNodes[0].textContent, 14, y + 11, `700 11px ${SYS}`);
  surface.text(name.querySelector('i').textContent, 14, y + 21, `600 9px ${SYS}`, { alpha: 0.6 });
  surface.box(72, y + 5, 124, 10, 3, 'rgba(255,255,255,.08)', null);
  surface.box(72, y + 5, 1.24 * filled, 10, 3, barColor(row), null);
  surface.text(row.querySelector('em').textContent, 250, y + 15, `800 13px ${MONO}`, { align: 'right' });
}

export function drawSpeedCard(surface) {
  const card = $('#vcard');
  if (!isShown(card)) return;
  if (card.classList.contains('folded')) {
    drawFolded(surface, card);
    return;
  }
  const scale = +(/scale\(([\d.]+)/.exec(card.style.transform || '') || [0, 1])[1];
  const rows = card.querySelectorAll('.row'), h = 62 + rows.length * ROW_H;
  surface.within(14, TOP, scale, () => {
    surface.box(0, 0, 262, h, 10, DARK_CARD);
    surface.rect(0, 6, 4, h - 12, AMBER);
    surface.text(card.querySelector('b').textContent, 14, 21, `800 13px ${SYS}`);
    surface.text('SPEED CARD', 250, 21, `700 9px ${SYS}`, { align: 'right', alpha: 0.65, spacing: 1 });
    surface.text(card.querySelector('.sub').textContent, 14, 37, `400 11px ${SYS}`, { alpha: 0.65 });
    rows.forEach((row, i) => drawRow(surface, row, 46 + i * ROW_H));
  });
  surface.hit(14, TOP, 262 * scale, h * scale, card);
}
