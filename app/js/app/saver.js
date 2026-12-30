// Saver: 30 pictures a second in a lower resolution, with coarser clouds (cloud-detail.js). Chosen by hand, or on by itself while the Mac is hot, on battery or
// in low power mode (Sources/App/Power.swift reports the reason).
import { game, native } from './game.js';
import { app } from './state.js';

const FULL = { fps: 60, scale: 1 }, LIGHT = { fps: 30, scale: 0.65 };
const stored = (key, fallback) => (localStorage.getItem(key) ?? fallback) === '1';

app.saverPick = !!localStorage.getItem('native-saver');
app.autoSaver = stored('native-auto-saver', '1');
app.saver = false;
app.why = '';

export function updateSaver() {
  const was = app.saver;
  app.saver = app.saverPick || (app.autoSaver && !!app.why);
  if (app.saver === was) return;
  const mode = app.saver ? LIGHT : FULL;
  native.power(mode.fps, mode.scale);
}

globalThis.__power = (reason) => {
  if (reason === app.why) return;
  const was = app.saver;
  app.why = reason;
  updateSaver();
  if (app.saver !== was && game.state === 'playing')
    game.toast(app.saver ? `Saver on: ${reason}` : 'Saver off');
};

setTimeout(updateSaver, 0);
