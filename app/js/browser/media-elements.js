// <img>, decoded by the Mac, and an <audio> that never loads (the Mac app has its own music).
import { EventTarget } from './events.js';
import { Element, defineElement } from './element.js';
import { CanvasCore } from '../canvas/canvas-core.js';
import { blobAt } from './blobs.js';

const native = globalThis.__native;

function readImage(url) {
  if (url.startsWith('data:') && url.includes('base64,')) return native.unb64(url.slice(url.indexOf(',') + 1));
  if (url.startsWith('blob:')) return blobAt(url)?.u8();
  if (/^assets\/[\w.-]+\.(jpg|png)$/.test(url)) return native.assetTry(url.slice('assets/'.length));
  return null;
}

class HTMLImageElement extends Element {
  constructor() {
    super('img');
    this.width = 0;
    this.height = 0;
    this.complete = false;
    this.__img = null;
  }

  get naturalWidth() {
    return this.width;
  }

  get naturalHeight() {
    return this.height;
  }

  get src() {
    return this.url || '';
  }

  set src(url) {
    this.url = url;
    this.complete = false;
    setTimeout(() => this.load(url), 0);
  }

  load(url) {
    const bytes = readImage(url);
    if (bytes && bytes.length) this.show(bytes);
    this.complete = true;
    this.dispatchEvent(new Event(this.__img ? 'load' : 'error'));
  }

  show(bytes) {
    const core = new CanvasCore(), size = native.decode(core.__cid, bytes);
    if (!size) return;
    const [width, height] = size;
    Object.assign(core, { w: width, h: height, made: true });
    Object.assign(this, { width, height, __img: { __cid: core.__cid, width, height, core } });
  }

  decode() {
    return Promise.resolve();
  }
}

class Audio extends EventTarget {
  constructor() {
    super();
    this.volume = 1;
    this.currentTime = 0;
    this.paused = true;
  }

  get src() {
    return this.url || '';
  }

  set src(url) {
    this.url = url;
    setTimeout(() => this.dispatchEvent(new Event('error')), 0);
  }

  play() {
    return Promise.resolve();
  }

  cloneNode() {
    return new Audio();
  }

  canPlayType() {
    return '';
  }

  pause() {}

  load() {}

  removeAttribute() {}
}

defineElement('img', HTMLImageElement);
globalThis.HTMLImageElement = HTMLImageElement;
globalThis.Image = function Image() {
  return new HTMLImageElement();
};
globalThis.Audio = Audio;
globalThis.HTMLVideoElement = class {};
