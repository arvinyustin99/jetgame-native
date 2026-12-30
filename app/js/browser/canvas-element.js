import { Element, defineElement } from './element.js';
import { CanvasRenderingContext2D } from '../canvas/context.js';
import { CanvasCore } from '../canvas/canvas-core.js';
import { ImageData } from '../canvas/image-data.js';
import { Path2D } from '../canvas/path2d.js';
import { GL } from '../webgl/context.js';

class HTMLCanvasElement extends Element {
  constructor() {
    super('canvas');
    this.C = new CanvasCore();
    this.__cid = this.C.__cid;
    this.webgl = null;
  }

  get width() {
    return this.C.w;
  }

  set width(v) {
    this.C.size(v, this.C.h);
  }

  get height() {
    return this.C.h;
  }

  set height(v) {
    this.C.size(this.C.w, v);
  }

  getContext(type, options) {
    if (type === '2d') return (this.C.x ||= new CanvasRenderingContext2D(this));
    if (type !== 'webgl2') return null;
    this.webgl ||= globalThis.__gl = new GL(this, options);
    return this.webgl;
  }

  __flush() {
    this.C.flush();
  }

  toDataURL() {
    if (this.C.flush === CanvasCore.prototype.flush) this.C.flush();
    return 'data:image/png;base64,' + globalThis.__native.png(this.__cid);
  }

  toBlob(done) {
    done(null);
  }
}

defineElement('canvas', HTMLCanvasElement);
Object.assign(globalThis, {
  HTMLCanvasElement,
  CanvasRenderingContext2D,
  ImageData,
  Path2D,
  WebGL2RenderingContext: GL
});
