// One screen refresh, called by Sources/App/GameView.swift and the tests.
import { game, gl, native } from './game.js';
import { app } from './state.js';
import { flush as flushSound } from '../sound/commands.js';
import { sync as syncPages } from '../pages/page-sync.js';
import { frameGap } from './pacing.js';
import { dimAirports } from './airport-dimmer.js';
import { updateMusic } from './music.js';
import { updateHandover } from './enroute-autopilot.js';
import { updateCloudDetail } from './cloud-detail.js';
import { composeScreen } from './screen.js';
import { prepareMenus } from './flight-start.js';

const DRAW_NOW = 1, UNSEEN = 2; // flags of __frame
const MENU_GAP = 95, MENU_GAP_UNSEEN = 480; // ms: the start screen only moves its small route preview
const routeMap = document.querySelector('#routemap');
const times = (globalThis.__t = { js: 0, hud: 0 });
const skip = () => {};
let lastT = -1, pageTurn = 0;

function isDue(t, flags) {
  if (t === lastT) return false; // two frames at one instant would divide by zero in the flight model
  if (flags & DRAW_NOW || t < lastT) return true;
  const quietMenu = game.state === 'menu' && app.ready && routeMap.classList.contains('hidden');
  if (quietMenu && t - lastT < (flags & UNSEEN ? MENU_GAP_UNSEEN : MENU_GAP)) return false;
  return t - lastT >= frameGap(t);
}

function runGame(t) {
  globalThis.__timers();
  globalThis.__raf(t);
}

function runGameUndrawn(t) {
  game.render = game.hud.draw = game.minimap.draw = skip;
  try {
    runGame(t);
  } finally {
    delete game.render;
    delete game.hud.draw;
    delete game.minimap.draw;
  }
}

function syncPagesInTurn() {
  const every = native.fps < 45 || app.saver || game.state === 'menu' ? 1 : 2;
  if (pageTurn++ % every === 0) syncPages();
}

globalThis.__frame = (t, flags = 0) => {
  if (!isDue(t, flags)) return false;
  lastT = t;
  dimAirports(t);
  const start = native.now();
  gl.cameraDepths[0] = game.camera.near;
  gl.cameraDepths[1] = game.camera.far;
  updateMusic();
  updateHandover();

  const drawnBefore = game.framesDrawn;
  if (flags & UNSEEN && game.state === 'playing') {
    runGameUndrawn(t);
    flushSound();
    if (game.state === 'playing') return false;
  } else {
    if (game.state === 'playing') updateCloudDetail(t);
    runGame(t);
  }

  if (game.state === 'menu') prepareMenus();
  if (app.freeCards) app.freeCards();
  const composing = native.now();
  composeScreen(t, flags & DRAW_NOW);
  syncPagesInTurn();
  flushSound();
  gl.flushFrame();
  times.js = composing - start;
  times.hud = native.now() - composing;
  return game.framesDrawn !== drawnBefore;
};
