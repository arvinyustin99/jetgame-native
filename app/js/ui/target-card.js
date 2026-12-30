import { $, isShown, MONO, MAGENTA, LABEL } from './theme.js';

const ROWS = [['ALT', '#tg-alt'], ['SPD', '#tg-spd'], ['DIST', '#tg-dist'], ['BOX', '#tg-count']];
const ROWS_WITHOUT_BOX = [['SPD', '#tg-spd'], ['DIST', '#tg-dist']];

export function drawTargetCard(surface) {
  const card = $('#target');
  if (!isShown(card)) return;
  const [x, y, w, h] = card.__rect, alpha = card.classList.contains('dim') ? 0.35 : 1;
  const font = `600 13px ${MONO}`;
  surface.box(x, y, w, h);
  surface.text($('#tg-kind').textContent, x + 14, y + 20, LABEL, { alpha: 0.6 * alpha, spacing: 1.2 });
  surface.text($('#tg-name').textContent, x + 14, y + 42, `800 20px ${MONO}`, { color: MAGENTA, alpha });
  let rowY = y + 62;
  for (const [label, id] of card.classList.contains('nobox') ? ROWS_WITHOUT_BOX : ROWS) {
    const value = $(id).textContent;
    if (!value) continue;
    surface.text(label, x + 14, rowY, font, { alpha: 0.6 * alpha });
    surface.text(value, x + 66, rowY, font, { alpha });
    rowY += 15.5;
  }
}
