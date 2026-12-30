// The cards of the screen, drawn from the texts the game writes in its page, and the clicks on them.
import { $, isShown } from './theme.js';
import { Surface } from './surface.js';
import { drawTopBar } from './top-bar.js';
import { drawTargetCard } from './target-card.js';
import { drawMapPanel } from './map-panel.js';
import { drawToasts, drawAdvice, drawHint, drawBigMessage } from './messages.js';
import { drawSpeedCard } from './speed-card.js';
import { PANEL, LIGHTS_H, drawLeverPanel } from './lever-panel.js';
import { drawKeysCard } from './keys-card.js';
import { drawBoardingCard, drawLoadingCard } from './waiting-cards.js';

const pointer = (type, x, y) => new Event(type, { bubbles: true, clientX: x, clientY: y, pointerId: 1 });

export class UI {
  constructor(game) {
    this.game = game;
    this.cards = new Surface();
    this.levers = new Surface(); // a small picture of its own, drawn every frame
    this.leversShown = false;
    this.boardingPicture = null;
    this.dragged = null;
  }

  get hits() {
    return this.cards.hits;
  }

  get panelHits() {
    return this.levers.hits;
  }

  resize(w, h, scale) {
    this.w = w;
    this.h = h;
    this.cards.resize(w, h, scale);
    this.levers.resize(PANEL.w, PANEL.h + LIGHTS_H, scale);
  }

  // where the game's own layout code expects its elements
  layout() {
    const target = $('#target'), map = this.game.mapRect;
    target.__rect = [this.w - 14 - 214, 12, 214, target.classList.contains('nobox') ? 88 : 122];
    $('#ctl').__rect = [this.w - PANEL.right, this.h - PANEL.bottom, PANEL.w, PANEL.h];
    if (map) $('#map').__rect = [map.x, map.y, map.w, map.h];
  }

  draw() {
    const page = document.body.classList;
    this.leversShown = false;
    this.boardingPicture = null;
    this.cards.night = this.levers.night = page.contains('night');
    this.cards.begin();
    this.layout();
    if (page.contains('playing') && isShown($('#topbar'))) this.drawFlight();
    if (isShown($('#boarding'))) this.boardingPicture = drawBoardingCard(this.cards);
    if (isShown($('#loading')) && !globalThis.__web?.up) drawLoadingCard(this.cards);
  }

  drawFlight() {
    const { cards, game } = this, map = game.mapRect;
    drawTopBar(cards);
    drawTargetCard(cards);
    if (map) {
      drawMapPanel(cards, map, game.vsPanel.on);
      drawToasts(cards, map.y + map.h + 12);
    }
    drawAdvice(cards);
    drawSpeedCard(cards);
    drawHint(cards);
    drawBigMessage(cards);
    this.leversShown = true;
    if (!document.body.classList.contains('cards-folded') && this.w > 900) drawKeysCard(cards);
  }

  controls() {
    const left = this.w - PANEL.right, top = this.h - PANEL.bottom;
    this.levers.begin(left, top - LIGHTS_H);
    drawLeverPanel(this.levers, left, top);
  }

  pointerDown(x, y) {
    const hits = this.leversShown ? [...this.panelHits, ...this.hits] : this.hits;
    const hit = hits.findLast(([hx, hy, w, h]) => x >= hx && x <= hx + w && y >= hy && y <= hy + h);
    if (!hit) return false;
    const [, , , , element, kind] = hit;
    element.dispatchEvent(pointer('pointerdown', x, y));
    if (kind === 'lever') this.dragged = element;
    else element.click();
    return true;
  }

  pointerMove(type, x, y) {
    if (this.dragged) this.dragged.dispatchEvent(pointer(type, x, y));
    if (type === 'pointerup') this.dragged = null;
  }
}
