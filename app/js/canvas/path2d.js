import { OP } from './ops.js';

// the calls a context and a Path2D share; both have record()
export class PathCalls {
  moveTo(x, y) {
    this.record(OP.moveTo, x, y);
  }

  lineTo(x, y) {
    this.record(OP.lineTo, x, y);
  }

  closePath() {
    this.record(OP.closePath);
  }

  rect(x, y, w, h) {
    this.record(OP.rect, x, y, w, h);
  }

  arc(x, y, r, a, b, c) {
    this.record(OP.arc, x, y, r, a, b, c ? 1 : 0);
  }

  ellipse(x, y, rx, ry, q, a, b, c) {
    this.record(OP.ellipse, x, y, rx, ry, q, a, b, c ? 1 : 0);
  }

  arcTo(a, b, c, d, r) {
    this.record(OP.arcTo, a, b, c, d, r);
  }

  quadraticCurveTo(a, b, c, d) {
    this.record(OP.quadraticCurveTo, a, b, c, d);
  }

  bezierCurveTo(a, b, c, d, e, f) {
    this.record(OP.bezierCurveTo, a, b, c, d, e, f);
  }

  roundRect(x, y, w, h, r) {
    this.record(OP.roundRect, x, y, w, h, Math.min(Array.isArray(r) ? r[0] : r || 0, Math.abs(w) / 2, Math.abs(h) / 2));
  }
}

export class Path2D extends PathCalls {
  constructor(source) {
    super();
    this.numbers = source instanceof Path2D ? source.numbers.slice() : [];
  }

  record(...numbers) {
    for (const number of numbers) this.numbers.push(number);
  }

  addPath(path) {
    this.record(...path.numbers);
  }
}
