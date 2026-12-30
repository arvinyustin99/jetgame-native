// Frame and tabs of the map panel, and the vertical speed calculator (web/src/vs-calc.js writes the figures).
import { $, SYS, MONO, TEXT, CYAN, MAGENTA, GREEN, AMBER } from './theme.js';

const TABS = [['#mt-map', false], ['#mt-vs', true]];
const TAB_H = 24, DESIGN_W = 214;

function drawTabs(surface, r, calculatorOn) {
  const w = r.w / 2, y = r.y - TAB_H;
  TABS.forEach(([id, isCalculator], i) => {
    const el = $(id), x = r.x + i * w, active = calculatorOn === isCalculator;
    surface.rect(x, y, w, TAB_H, active ? '#1d3346' : 'rgba(8,16,24,.9)');
    if (active) surface.rect(x, r.y - 2, w, 2, CYAN);
    const style = { align: 'center', alpha: active ? 1 : 0.6, spacing: 1 };
    surface.text(el.textContent, x + w / 2, r.y - 8, `700 10px ${SYS}`, style);
    surface.hit(x, y, w, TAB_H, el);
  });
}

function drawCalculator(surface) {
  const font = `600 12px ${MONO}`;
  const row = (label, id, y, color = TEXT, weight = 600) => {
    surface.text(label, 12, y, font, { alpha: 0.6 });
    surface.text($(id).textContent, 202, y, `${weight} 12px ${MONO}`, { color, align: 'right' });
  };
  const line = (y) => surface.rect(12, y, 190, 1, 'rgba(255,255,255,.18)');
  row('CALCULATED', '#vc-time', 18);
  row('IAS', '#vc-ias', 34);
  row('NEXT', '#vc-wpt', 50, MAGENTA, 800);
  row('DISTANCE', '#vc-dist', 66);
  row('ALTITUDE', '#vc-alt', 82);
  line(89);
  row('TARGET ALT', '#vc-tgt', 105);
  row('NEEDED V/S', '#vc-need', 121, CYAN, 800);
  row('YOUR V/S', '#vc-vs', 137);
  line(144);
  const verdict = $('#vc-res').classList;
  const color = verdict.contains('ok') ? GREEN : verdict.contains('off') ? AMBER : TEXT;
  surface.text($('#vc-at').textContent, 12, 160, `600 11px ${MONO}`, { alpha: 0.6 });
  surface.text($('#vc-est').textContent, 12, 181, `800 19px ${MONO}`, { color });
  surface.text($('#vc-note').textContent, 12, 200, font, { color });
}

export function drawMapPanel(surface, r, calculatorOn) {
  drawTabs(surface, r, calculatorOn);
  if (calculatorOn) {
    surface.rect(r.x, r.y, r.w, r.h, surface.night ? 'rgba(4,8,14,.9)' : 'rgba(11,26,36,.94)');
    surface.within(r.x, r.y, r.w / DESIGN_W, () => drawCalculator(surface));
  }
  const { ctx } = surface;
  ctx.beginPath();
  ctx.roundRect(r.x - 0.5, r.y - TAB_H - 0.5, r.w + 1, r.h + TAB_H + 1, 4);
  ctx.strokeStyle = 'rgba(255,255,255,.3)';
  ctx.lineWidth = 1;
  ctx.stroke();
}
