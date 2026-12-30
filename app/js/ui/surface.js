// A picture with the few drawing helpers the cards need, and the places on it that react to a click.
import { TEXT } from './theme.js';

export class Surface {
  constructor() {
    this.canvas = document.createElement('canvas');
    this.ctx = this.canvas.getContext('2d');
    this.hits = []; // [x, y, w, h, element, kind]
    this.night = false;
  }

  resize(w, h, scale) {
    this.w = w;
    this.h = h;
    this.scale = scale;
    this.canvas.width = Math.round(w * scale);
    this.canvas.height = Math.round(h * scale);
  }

  // x, y: the point of the screen at the picture's top left corner
  begin(x = 0, y = 0) {
    this.hits = [];
    this.ctx.setTransform(this.scale, 0, 0, this.scale, 0, 0);
    this.ctx.clearRect(0, 0, this.w, this.h);
    if (x || y) this.ctx.translate(-x, -y);
  }

  hit(x, y, w, h, element, kind) {
    this.hits.push([x, y, w, h, element, kind]);
  }

  box(x, y, w, h, radius = 10, fill, line = 'rgba(255,255,255,.18)') {
    const { ctx } = this;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, radius);
    ctx.fillStyle = fill || (this.night ? 'rgba(4,8,14,.78)' : 'rgba(10,20,30,.72)');
    ctx.fill();
    if (!line) return;
    ctx.strokeStyle = line;
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  rect(x, y, w, h, fill) {
    this.ctx.fillStyle = fill;
    this.ctx.fillRect(x, y, w, h);
  }

  text(text, x, y, font, { color = TEXT, align = 'left', alpha = 1, spacing = 0 } = {}) {
    const { ctx } = this;
    ctx.globalAlpha = alpha;
    ctx.font = font;
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = 'alphabetic';
    ctx.letterSpacing = spacing + 'px';
    ctx.fillText(text, x, y);
    ctx.globalAlpha = 1;
    ctx.letterSpacing = '0px';
  }

  measure(text, font, spacing = 0) {
    const { ctx } = this;
    ctx.font = font;
    ctx.letterSpacing = spacing + 'px';
    const { width } = ctx.measureText(text);
    ctx.letterSpacing = '0px';
    return width;
  }

  wrap(text, font, width) {
    const lines = [];
    let line = '';
    for (const word of String(text).split(/\s+/)) {
      const longer = line ? line + ' ' + word : word;
      if (line && this.measure(longer, font) > width) {
        lines.push(line);
        line = word;
      } else line = longer;
    }
    if (line) lines.push(line);
    return lines;
  }

  within(x, y, scale, draw) {
    this.ctx.save();
    this.ctx.translate(x, y);
    this.ctx.scale(scale, scale);
    draw();
    this.ctx.restore();
  }
}
