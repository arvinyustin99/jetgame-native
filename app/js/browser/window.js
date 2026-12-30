// The rest of a browser's window: sizes, storage, location, clipboard, and features the Mac app goes without.
const native = globalThis.__native;
const saved = JSON.parse(native.lsGet() || '{}');
const store = () => native.lsSet(JSON.stringify(saved));

globalThis.window = globalThis.self = globalThis.top = globalThis;
globalThis.innerWidth = native.w;
globalThis.innerHeight = native.h;
globalThis.devicePixelRatio = native.scale;

globalThis.localStorage = {
  getItem: (key) => (key in saved ? saved[key] : null),
  setItem: (key, value) => {
    saved[key] = String(value);
    store();
  },
  removeItem: (key) => {
    delete saved[key];
    store();
  }
};

globalThis.navigator = {
  userAgent: 'JetlineNative',
  platform: 'MacIntel',
  maxTouchPoints: 0,
  language: 'en',
  getGamepads: () => [],
  clipboard: {
    writeText: async (text) => {
      native.copy(text);
    }
  }
};
globalThis.location = { search: native.query || '', href: 'app://jetline', protocol: 'app:', hash: '', reload() {} };

globalThis.URLSearchParams ||= class {
  constructor(query = '') {
    const pairs = String(query).replace(/^\?/, '').split('&').filter(Boolean);
    this.values = new Map(pairs.map((pair) => pair.split('=').map(decodeURIComponent)));
  }

  get(name) {
    return this.values.has(name) ? this.values.get(name) ?? '' : null;
  }

  has(name) {
    return this.values.has(name);
  }
};

// js/web.js calls the observers of an element when the page reports a new size for it
globalThis.ResizeObserver = class {
  constructor(callback) {
    this.f = callback;
    this.elements = new Set();
  }

  observe(el) {
    el.__want = 1;
    (el.__ro ||= new Set()).add(this);
    this.elements.add(el);
  }

  unobserve(el) {
    el.__ro?.delete(this);
  }

  disconnect() {
    for (const el of this.elements) this.unobserve(el);
  }
};
globalThis.MutationObserver = globalThis.IntersectionObserver = class {
  observe() {}

  unobserve() {}

  disconnect() {}
};

globalThis.matchMedia = () => ({ matches: false, addEventListener() {}, addListener() {} });
globalThis.getComputedStyle = () => ({ getPropertyValue: () => '' });
globalThis.fetch = () => Promise.reject(new Error('no network in the native app'));
globalThis.AbortController = class {
  constructor() {
    this.signal = {};
  }

  abort() {}
};
globalThis.indexedDB = undefined;
for (const name of ['OffscreenCanvas', 'ImageBitmap', 'VideoFrame']) delete globalThis[name];
