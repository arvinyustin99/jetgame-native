// The picture behind a <canvas> or an image: its number for Sources/Canvas, its size and its recorder (x).
const native = globalThis.__native;
const cleanUp = typeof FinalizationRegistry === 'function'
  ? new FinalizationRegistry((id) => native.c2dDel(id))
  : null;
let nextId = 1;

export class CanvasCore {
  constructor() {
    this.__cid = nextId++;
    this.w = 300;
    this.h = 150;
    this.made = false;
    this.x = null;
    cleanUp?.register(this, this.__cid);
  }

  size(w, h) {
    this.w = Math.max(0, Math.floor(w) || 0);
    this.h = Math.max(0, Math.floor(h) || 0);
    this.made = false;
    this.x?.reset();
  }

  // mode: 0 draw now, 1 draw on the canvas's own queue, 2 the same but wait for it
  flush(mode = 0) {
    if (!this.made) {
      native.c2dNew(this.__cid, Math.max(1, this.w), Math.max(1, this.h));
      this.made = true;
    }
    const context = this.x;
    if (!context || !context.n) return;
    native.c2dRun(this.__cid, context.b, context.n, context.s, +mode);
    context.n = 0;
    context.s = [];
    context.held.length = 0;
  }
}
