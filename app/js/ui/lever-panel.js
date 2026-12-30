// Thrust and brake levers, gear, flap and brake buttons at the bottom right.
import { $, percent, SYS, MONO, TEXT, AMBER, GREEN, RED } from './theme.js';

export const PANEL = { w: 244, h: 178, right: 256, bottom: 190 };
const LEVERS = [['#lv-thr', GREEN], ['#lv-brk', AMBER]];
const BUTTONS = [['#bt-gear', 'GEAR'], ['#bt-flap', 'FLAPS · G/T'], ['#bt-pbrk', 'SPD BRK'], ['#bt-brake', 'BRAKES']];
const LAMPS = [['green', GREEN], ['amber', '#ffbf3a'], ['red', RED], ['on', AMBER]];

function drawLever(surface, id, color, x, top) {
  const lever = $(id), track = lever.querySelector('.lv-track');
  const level = percent(lever.querySelector('.lv-fill').style.height);
  const label = { align: 'center', alpha: 0.7, spacing: 1 };
  surface.text(lever.querySelector('.lbl').textContent, x + 29, top + 20, `700 10px ${SYS}`, label);
  surface.box(x + 14, top + 27, 30, 118, 8, '#141f29');
  if (level > 0) surface.box(x + 17, top + 142 - 1.12 * level, 24, 1.12 * level, 5, color, null);
  surface.box(x + 6, top + 127 - level, 46, 16, 5, '#dfe6ec', '#fff');
  surface.text(lever.querySelector('.val').textContent, x + 29, top + 158, `700 13px ${MONO}`, { align: 'center' });
  track.__rect = [x + 14, top + 27, 30, 118];
  surface.hit(x, top + 22, 58, 126, track, 'lever');
}

function drawButton(surface, id, label, x, y) {
  const button = $(id), [, color] = LAMPS.find(([name]) => button.classList.contains(name)) || [0, TEXT];
  surface.box(x, y, 86, 34, 8, '#16232e');
  surface.text(label, x + 43, y + 13, `700 10px ${SYS}`, { align: 'center', spacing: 0.6 });
  const value = button.querySelector('span').textContent;
  surface.text(value, x + 43, y + 28, `800 13px ${MONO}`, { color, align: 'center' });
  surface.hit(x, y, 86, 34, button);
}

// the row of the aircraft's lights, above the panel (src/auto-lights.js); LIGHTS_H: its height with the gap
export const LIGHTS_H = 24;
function drawLights(surface, left, top) {
  const lamps = [...$('#lamps').children];
  if (!lamps.length) return;
  surface.box(left, top, PANEL.w, 19, 8);
  const step = (PANEL.w - 14) / lamps.length;
  lamps.forEach((lamp, i) => {
    const on = lamp.classList.contains('on');
    surface.hit(left + 7 + step * i, top, step, 19, lamp);
    surface.text(lamp.textContent, left + 7 + step * (i + 0.5), top + 13, `700 8px ${SYS}`, { align: 'center', color: on ? GREEN : TEXT, alpha: on ? 1 : 0.42 });
  });
}

export function drawLeverPanel(surface, left, top) {
  drawLights(surface, left, top - LIGHTS_H);
  surface.box(left, top, PANEL.w, PANEL.h, 12);
  LEVERS.forEach(([id, color], i) => drawLever(surface, id, color, left + 10 + i * 68, top));
  const n1 = { align: 'center', alpha: 0.7 };
  surface.text($('#n1').textContent, left + 39, top + 171, `600 9.5px ${MONO}`, n1);
  BUTTONS.forEach(([id, label], i) => drawButton(surface, id, label, left + 148, top + 10 + i * 38));
}
