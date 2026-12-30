// The layers of the screen, back to front: 3D view, horizon line, HUD, map, cards, lever panel, boarding picture.
import { game, native } from './game.js';
import { UI } from '../ui/ui.js';
import { PANEL, LIGHTS_H } from '../ui/lever-panel.js';

const CARDS_MS = 58;
const $ = (selector) => document.querySelector(selector);
const horizon = $('#hz'), hud = $('#hud'), map = $('#map'), menu = $('#menu');

export const ui = (globalThis.__ui = new UI(game));

let cardsAt = -1e9, cardsTab = false, calculatorWasOn = false;

function addFlightLayers(layers) {
  for (const canvas of [horizon, hud]) {
    canvas.C.flush(true);
    layers.push(canvas.__cid, 0, 0, native.w, native.h);
  }
  map.C.flush(true);
  // the calculator's card arrives one picture later, so the map stays one longer beneath it
  const calculatorOn = game.vsPanel.on, r = game.mapRect;
  if (r && !(calculatorOn && calculatorWasOn)) layers.push(map.__cid, r.x, r.y, r.w, r.h);
  calculatorWasOn = calculatorOn;
}

function drawCards(t, now) {
  const due = t - cardsAt > CARDS_MS || t < cardsAt;
  if (!due && !now && cardsTab === game.vsPanel.on) return;
  cardsAt = t;
  cardsTab = game.vsPanel.on;
  ui.draw(t);
  ui.cards.canvas.C.flush(true);
}

function addCardLayers(layers) {
  layers.push(ui.cards.canvas.__cid, 0, 0, native.w, native.h);
  if (ui.leversShown) {
    const { canvas } = ui.levers;
    ui.controls();
    canvas.C.flush(2);
    layers.push(canvas.__cid, native.w - PANEL.right, native.h - PANEL.bottom - LIGHTS_H, PANEL.w, PANEL.h + LIGHTS_H);
  }
  if (ui.boardingPicture) {
    const [canvas, x, y, w, h] = ui.boardingPicture;
    canvas.C.flush(true);
    layers.push(canvas.__cid, x, y, w, h);
  }
}

const shows3D = (inFlight) =>
  inFlight
  || ['results', 'replay', 'crashed'].includes(game.state)
  || (game.state === 'menu' && menu.classList.contains('editing'));

export function composeScreen(t, everything) {
  const inFlight = document.body.classList.contains('playing') && game.state !== 'menu';
  const layers = [];
  if (inFlight) addFlightLayers(layers);
  drawCards(t, everything);
  addCardLayers(layers);
  native.layers(new Float64Array(layers), shows3D(inFlight) ? 1 : 0);
}
