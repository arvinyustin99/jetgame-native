// Canvas 2D as a recorder: calls become numbers (ops.js) and texts, replayed later by the Mac or the web view.
import { OP } from './ops.js';
import { color } from './color.js';
import { measure } from './text-measure.js';
import { Gradient, LINEAR, RADIAL } from './gradient.js';
import { PathCalls, Path2D } from './path2d.js';
import { ImageData } from './image-data.js';

const native = globalThis.__native;
const CAPS = { butt: 0, round: 1, square: 2 };
const JOINS = { miter: 0, round: 1, bevel: 2 };
const ALIGNMENTS = { left: 0, start: 0, center: 1, right: 2, end: 2 };
const BASELINES = { alphabetic: 0, middle: 1, top: 2, hanging: 2, bottom: 3, ideographic: 3 };
const FLUSH_AT = 60000; // numbers

// browsers ignore calls with numbers that are not finite; so does this (the replay checks the points)
let reported = 0;
const reportNaN = (call) => {
  if (reported++ >= 3) return;
  const callers = (new Error().stack || '').split('\n').slice(2, 6).join(' < ');
  native.log(`not a number in ${call} ${callers}`);
};

const defaultState = () => ({
  fillStyle: '#000000',
  strokeStyle: '#000000',
  lineWidth: 1,
  lineCap: 'butt',
  lineJoin: 'miter',
  miterLimit: 10,
  lineDashOffset: 0,
  font: '10px sans-serif',
  textAlign: 'start',
  textBaseline: 'alphabetic',
  globalAlpha: 1,
  shadowBlur: 0,
  shadowColor: 'rgba(0,0,0,0)',
  shadowOffsetX: 0,
  shadowOffsetY: 0,
  imageSmoothingEnabled: true,
  letterSpacing: '0px',
  dash: [],
  globalCompositeOperation: 'source-over',
  filter: 'none',
  imageSmoothingQuality: 'low',
  direction: 'ltr',
  fontKerning: 'auto'
});
export class CanvasRenderingContext2D extends PathCalls {
  constructor(canvas) {
    super();
    this.canvas = canvas;
    this.b = new Float64Array(1024); // recorded numbers, n of them used
    this.reset();
  }

  reset() {
    this.n = 0;
    this.s = []; // texts
    this.held = []; // pictures drawn from: kept until the replay, or a clean-up of memory leaves them empty
    this.S = defaultState();
    this.stack = [];
    this.m = [1, 0, 0, 1, 0, 0];
  }

  reserve(count) {
    if (this.n + count <= this.b.length) return;
    const larger = new Float64Array(Math.max(this.b.length * 2, this.n + count + 64));
    larger.set(this.b);
    this.b = larger;
  }

  record(op, ...numbers) {
    this.reserve(numbers.length + 1);
    const { b } = this;
    let { n } = this;
    b[n++] = op;
    for (let i = 0; i < numbers.length; i++) b[n++] = numbers[i];
    this.n = n;
    if (n > FLUSH_AT && !this.canvas.__live) this.canvas.__flush();
  }

  recordAll(numbers) {
    this.reserve(numbers.length);
    this.b.set(numbers, this.n);
    this.n += numbers.length;
  }

  withPath(path, draw) {
    this.record(OP.beginPath2D);
    this.recordAll(path.numbers);
    draw();
    this.record(OP.endPath2D);
  }

  keepText(s) {
    this.s.push(s);
    return this.s.length - 1;
  }

  save() {
    this.stack.push([{ ...this.S }, this.m]);
    this.record(OP.save);
  }

  restore() {
    const saved = this.stack.pop();
    if (!saved) return;
    [this.S, this.m] = saved;
    this.record(OP.restore);
  }

  addTransform(a, b, c, d, e, f) {
    if (!Number.isFinite(a + b + c + d + e + f)) {
      reportNaN('transform');
      return;
    }
    const m = this.m;
    this.m = [
      m[0] * a + m[2] * b,
      m[1] * a + m[3] * b,
      m[0] * c + m[2] * d,
      m[1] * c + m[3] * d,
      m[0] * e + m[2] * f + m[4],
      m[1] * e + m[3] * f + m[5]
    ];
    this.record(OP.setTransform, ...this.m);
  }

  setTransform(a, b, c, d, e, f) {
    if (typeof a === 'object') ({ a, b, c, d, e, f } = a);
    if (a !== undefined && !Number.isFinite(a + b + c + d + e + f)) {
      reportNaN('setTransform');
      return;
    }
    this.m = a === undefined ? [1, 0, 0, 1, 0, 0] : [a, b, c, d, e, f];
    this.record(OP.setTransform, ...this.m);
  }

  resetTransform() {
    this.setTransform(1, 0, 0, 1, 0, 0);
  }

  getTransform() {
    const [a, b, c, d, e, f] = this.m;
    return { a, b, c, d, e, f };
  }

  transform(a, b, c, d, e, f) {
    this.addTransform(a, b, c, d, e, f);
  }

  translate(x, y) {
    this.addTransform(1, 0, 0, 1, x, y);
  }

  scale(x, y) {
    this.addTransform(x, 0, 0, y, 0, 0);
  }

  rotate(r) {
    const c = Math.cos(r), s = Math.sin(r);
    this.addTransform(c, s, -s, c, 0, 0);
  }

  beginPath() {
    this.record(OP.beginPath);
  }

  fill(path, rule) {
    if (path instanceof Path2D) this.withPath(path, () => this.fill(rule));
    else this.record(OP.fill, path === 'evenodd' ? 1 : 0);
  }

  stroke(path) {
    if (path instanceof Path2D) this.withPath(path, () => this.stroke());
    else this.record(OP.stroke);
  }

  clip(path, rule) {
    if (path instanceof Path2D) this.withPath(path, () => this.clip(rule));
    else this.record(OP.clip, path === 'evenodd' ? 1 : 0);
  }

  fillRect(x, y, w, h) {
    this.record(OP.fillRect, x, y, w, h);
  }

  strokeRect(x, y, w, h) {
    this.record(OP.strokeRect, x, y, w, h);
  }

  coversPicture(x, y, w, h) {
    const [sx, shearY, shearX, sy, dx, dy] = this.m, { width, height } = this.canvas;
    return !this.stack.length && shearX === 0 && shearY === 0
      && x * sx + dx <= 0 && y * sy + dy <= 0
      && (x + w) * sx + dx >= width - 0.5 && (y + h) * sy + dy >= height - 0.5;
  }

  clearRect(x, y, w, h) {
    if (this.coversPicture(x, y, w, h)) this.record(OP.clearAll);
    else this.record(OP.clearRect, x, y, w, h);
  }

  fillText(t, x, y) {
    this.record(OP.fillText, this.keepText(String(t)), x, y);
  }

  strokeText(t, x, y) {
    this.record(OP.strokeText, this.keepText(String(t)), x, y);
  }

  measureText(t) {
    return measure(this.S.font, String(t), parseFloat(this.S.letterSpacing) || 0);
  }

  drawImage(image, ...a) {
    const source = image.__img || image;
    if (!source || source.__cid === undefined) return;
    source.__flush?.();
    const { width, height } = source;
    if (!width || !height) return;
    const [from, to] = a.length === 8 ? [a.slice(0, 4), a.slice(4)] : [[0, 0, width, height], a];
    if (this.held.at(-1) !== source) this.held.push(source);
    this.record(OP.drawImage, source.__cid, ...from, to[0], to[1], to[2] ?? width, to[3] ?? height);
  }

  createLinearGradient(...a) {
    return new Gradient(LINEAR, [...a, 0, 0]);
  }

  createRadialGradient(...a) {
    return new Gradient(RADIAL, a);
  }

  setLineDash(d) {
    this.S.dash = d.slice();
    this.record(OP.lineDash, d.length, ...d);
  }

  getLineDash() {
    return this.S.dash;
  }

  getImageData(x, y, w, h) {
    const d = new Uint8ClampedArray(w * h * 4);
    this.canvas.__flush();
    native.c2dRead(this.canvas.__cid, x, y, w, h, d);
    return new ImageData(d, w, h);
  }

  createImageData(w, h) {
    if (typeof w === 'object') return new ImageData(w.width, w.height);
    return new ImageData(w, h);
  }

  putImageData(im, x, y) {
    this.canvas.__flush();
    native.c2dWrite(this.canvas.__cid, x, y, im.width, im.height, im.data);
  }

  isPointInPath() {
    return false;
  }
}

const setPaint = (context, colorOp, gradientOp, value) => {
  if (value instanceof Gradient)
    context.record(gradientOp, value.kind, ...value.geometry, value.stops.length / 5, ...value.stops);
  else context.record(colorOp, ...color(value));
};

const recordShadow = (context) => {
  const { shadowColor, shadowBlur, shadowOffsetX, shadowOffsetY } = context.S;
  context.record(OP.shadow, ...color(shadowColor), shadowBlur, shadowOffsetX, shadowOffsetY);
};
const ignore = () => {};

// property -> how a new value is recorded
const PROPERTIES = {
  fillStyle: (context, v) => setPaint(context, OP.fillColor, OP.fillGradient, v),
  strokeStyle: (context, v) => setPaint(context, OP.strokeColor, OP.strokeGradient, v),
  lineWidth: (context, v) => context.record(OP.lineWidth, v),
  lineCap: (context, v) => context.record(OP.lineCap, CAPS[v]),
  lineJoin: (context, v) => context.record(OP.lineJoin, JOINS[v]),
  lineDashOffset: (context, v) => context.record(OP.lineDashOffset, v),
  miterLimit: (context, v) => context.record(OP.miterLimit, v),
  font: (context, v) => context.record(OP.font, context.keepText(v)),
  textAlign: (context, v) => context.record(OP.textAlign, ALIGNMENTS[v] || 0),
  textBaseline: (context, v) => context.record(OP.textBaseline, BASELINES[v] || 0),
  globalAlpha: (context, v) => context.record(OP.globalAlpha, v),
  imageSmoothingEnabled: (context, v) => context.record(OP.imageSmoothing, v ? 1 : 0),
  letterSpacing: (context, v) => context.record(OP.letterSpacing, parseFloat(v) || 0),
  shadowBlur: recordShadow,
  shadowColor: recordShadow,
  shadowOffsetX: recordShadow,
  shadowOffsetY: recordShadow,
  globalCompositeOperation: ignore,
  filter: ignore,
  imageSmoothingQuality: ignore,
  direction: ignore,
  fontKerning: ignore
};

for (const [name, recordValue] of Object.entries(PROPERTIES))
  Object.defineProperty(CanvasRenderingContext2D.prototype, name, {
    get() {
      return this.S[name];
    },
    set(value) {
      if (this.S[name] === value) return;
      this.S[name] = value;
      recordValue(this, value);
    },
    configurable: true,
    enumerable: true
  });
