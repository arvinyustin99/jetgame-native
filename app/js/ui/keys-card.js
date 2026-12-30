import { $, SYS, MONO, AMBER } from './theme.js';

const MAC_KEYS = [['N', 'Music off · all sound off · on'], ['O', 'Autopilot on / off, first waypoint to ILS']];
const LEFT = 12, ROW_H = 17, HEIGHT = 11 * ROW_H + 18;

function gameKeys() {
  const cells = $('#keys').children, keys = [];
  for (let i = 0; i + 1 < cells.length; i += 2)
    keys.push([cells[i].textContent, cells[i + 1].textContent.replace(/\s+/g, ' ')]);
  return keys;
}

export function drawKeysCard(surface) {
  const top = surface.h - 12 - HEIGHT;
  surface.ctx.globalAlpha = 0.8;
  surface.box(LEFT, top, 364, HEIGHT, 12);
  [...gameKeys(), ...MAC_KEYS].forEach(([key, meaning], i) => {
    const y = top + 21 + i * ROW_H;
    surface.text(key, LEFT + 12, y, `700 11px ${MONO}`, { color: AMBER, alpha: 0.85 });
    surface.text(meaning, LEFT + 58, y, `400 11.5px ${SYS}`, { alpha: 0.8 });
  });
}
