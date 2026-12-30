import { $, AMBER, GREEN, LABEL, VALUE } from './theme.js';

const LABEL_STYLE = { alpha: 0.6, spacing: 1.2 };

function figure(surface, x, w, label, value, { line, color } = {}) {
  surface.box(x, 12, w, 48, 10, null, line);
  surface.text(label, x + 12, 28, LABEL, LABEL_STYLE);
  surface.text(value, x + 12, 50, VALUE, { color });
}

function autopilotFigure(surface, x, app) {
  const seconds = Math.max(0, Math.round(app.apLeft)), soon = seconds < 60;
  const clock = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
  const value = app.ap ? `ON  ${clock}` : 'READY · O';
  const label = app.ap ? (soon ? 'AUTOPILOT · YOU FLY SOON' : 'AUTOPILOT · O TO TAKE OVER') : 'AUTOPILOT';
  const w = Math.max(surface.measure(label, LABEL, 1.2), surface.measure(value, VALUE)) + 26;
  const color = soon ? AMBER : GREEN;
  figure(surface, x, w, label, value, app.ap ? { line: color, color } : undefined);
}

export function drawTopBar(surface) {
  let x = 14;
  for (const el of $('#topbar').children) {
    if (el.style.display === 'none') continue;
    const label = el.querySelector('small').textContent.trim().toUpperCase();
    const value = el.querySelector('b').textContent;
    const w = Math.max(84, surface.measure(label, LABEL, 1.2) + 26, surface.measure(value, VALUE) + 26);
    figure(surface, x, w, label, value);
    x += w + 10;
  }
  const app = globalThis.__app;
  if (app.ap || app.apReady) autopilotFigure(surface, x, app);
}
