// Keys, mouse, size and focus of the window (Sources/App/GameView.swift) as the events the game listens to.
import { game, native } from './game.js';
import { app } from './state.js';
import { ui } from './screen.js';
import { noteInput } from './pacing.js';

const $ = (selector) => document.querySelector(selector);
const isHidden = (selector) => $(selector).classList.contains('hidden');

app.pauseAway = (localStorage.getItem('native-pause-away') ?? '1') === '1';

globalThis.__key = (type, code, shift) => {
  noteInput();
  if (type === 'keydown' && code === 'Enter' && !isHidden('#boarding')) {
    $('[data-skip]').click();
    return;
  }
  dispatchEvent(new Event(type, { code, key: code, shiftKey: shift, target: document.body }));
};

globalThis.__mouse = (type, x, y) => {
  noteInput();
  if (type !== 'pointerdown') ui.pointerMove(type, x, y);
  else if (!ui.pointerDown(x, y)) dispatchEvent(new Event(type, { clientX: x, clientY: y, target: document.body }));
};

globalThis.__resize = (w, h, scale) => {
  globalThis.innerWidth = w;
  globalThis.innerHeight = h;
  globalThis.devicePixelRatio = scale;
  dispatchEvent(new Event('resize'));
};

globalThis.__leave = () => {
  if (!app.pauseAway || game.state !== 'playing' || game.paused) return;
  game.togglePause();
  noteInput();
};

// the window works through timers faster while this is true
globalThis.__busy = () => !app.ready || !isHidden('#loading');

const fitScreen = () => {
  ui.resize(native.w, native.h, Math.min(2, native.scale));
  ui.layout();
};
fitScreen();
addEventListener('resize', fitScreen);
