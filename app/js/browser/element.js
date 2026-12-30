import { Node, Text } from './node.js';
import { parseInto, escapeText } from './html.js';
import { matches, findAll, findFirst } from './selectors.js';

const byId = new Map();
const classes = new Map(); // tag -> class, for elements that do more than hold text

export const defineElement = (tag, type) => classes.set(tag, type);

export function createElement(tag) {
  const name = tag.toLowerCase(), Type = classes.get(name) || Element;
  return new Type(name);
}

const camelCase = (name) => name.replace(/-(\w)/g, (m, c) => c.toUpperCase());

function parseStyle(text) {
  const style = {};
  for (const rule of text.split(';')) {
    const colon = rule.indexOf(':'), name = rule.slice(0, colon).trim();
    if (colon > 0) style[name.startsWith('--') ? name : camelCase(name)] = rule.slice(colon + 1).trim();
  }
  return style;
}

const createStyle = () => ({
  setProperty(name, value) {
    this[name] = value;
  },
  removeProperty(name) {
    delete this[name];
  },
  getPropertyValue(name) {
    return this[name] || '';
  }
});

class ClassList {
  constructor() {
    this.names = new Set();
  }

  add(...names) {
    for (const name of names) this.names.add(name);
  }

  remove(...names) {
    for (const name of names) this.names.delete(name);
  }

  contains(name) {
    return this.names.has(name);
  }

  toggle(name, force) {
    const on = force === undefined ? !this.names.has(name) : !!force;
    if (on) this.names.add(name);
    else this.names.delete(name);
    return on;
  }

  get value() {
    return [...this.names].join(' ');
  }

  set value(text) {
    this.names = new Set(String(text).split(/\s+/).filter(Boolean));
  }
}

export class Element extends Node {
  constructor(tag) {
    super();
    this.nodeType = 1;
    this.localName = tag;
    this.tagName = tag.toUpperCase();
    this.nodeName = this.tagName;
    this.attrs = {};
    this.classList = new ClassList();
    this.style = createStyle();
    this.dataset = {};
    this.__v = undefined;
    this.checked = false;
    this.disabled = false;
    this.scrollTop = 0;
  }

  get id() {
    return this.attrs.id || '';
  }

  set id(v) {
    this.attrs.id = v;
  }

  get className() {
    return this.classList.value;
  }

  set className(v) {
    this.classList.value = v;
  }

  setAttribute(k, v) {
    v = String(v);
    if (k === 'class') this.className = v;
    else if (k === 'style') Object.assign(this.style, parseStyle(v));
    else {
      this.attrs[k] = v;
      if (k.startsWith('data-')) this.dataset[camelCase(k.slice(5))] = v;
      if (k === 'value') this.__v = v;
      if (k === 'checked') this.checked = true;
      if (k === 'disabled') this.disabled = true;
    }
  }

  getAttribute(k) {
    if (k === 'class') return this.className;
    if (k.startsWith('data-')) return this.dataset[k.slice(5)] ?? null;
    return this.attrs[k] ?? null;
  }

  removeAttribute(k) {
    delete this.attrs[k];
  }

  hasAttribute(k) {
    return this.getAttribute(k) !== null;
  }

  get children() {
    return this.childNodes.filter((n) => n.nodeType === 1);
  }

  get firstChild() {
    return this.childNodes[0] || null;
  }

  get lastChild() {
    return this.childNodes[this.childNodes.length - 1] || null;
  }

  get firstElementChild() {
    return this.children[0] || null;
  }

  get lastElementChild() {
    const c = this.children;
    return c[c.length - 1] || null;
  }

  sibling(d) {
    const c = this.parentNode ? this.parentNode.children : [];
    return c[c.indexOf(this) + d] || null;
  }

  get nextElementSibling() {
    return this.sibling(1);
  }

  get previousElementSibling() {
    return this.sibling(-1);
  }

  insertBefore(n, r) {
    if (typeof n === 'string') n = new Text(n);
    if (n.nodeType === 11) {
      for (const q of n.childNodes.slice()) this.insertBefore(q, r);
      return n;
    }
    n.remove();
    const i = r ? this.childNodes.indexOf(r) : -1;
    if (i < 0) this.childNodes.push(n);
    else this.childNodes.splice(i, 0, n);
    n.parentNode = this;
    return n;
  }

  appendChild(n) {
    return this.insertBefore(n, null);
  }

  append(...a) {
    for (const n of a) this.insertBefore(n, null);
  }

  prepend(...a) {
    const f = this.firstChild;
    for (const n of a) this.insertBefore(n, f);
  }

  removeChild(n) {
    const i = this.childNodes.indexOf(n);
    if (i >= 0) this.childNodes.splice(i, 1);
    n.parentNode = null;
    return n;
  }

  replaceChildren(...a) {
    for (const n of this.childNodes.slice()) this.removeChild(n);
    this.append(...a);
  }

  get textContent() {
    return this.childNodes.map((n) => n.textContent).join('');
  }

  set textContent(v) {
    v = v == null ? '' : String(v);
    const c = this.childNodes;
    if (c.length === 1 && c[0].nodeType === 3) {
      c[0].data = v;
      return;
    }
    for (const n of c) n.parentNode = null;
    this.childNodes = [];
    if (v) this.appendChild(new Text(v));
  }

  get innerText() {
    return this.textContent;
  }

  set innerText(v) {
    this.textContent = v;
  }

  get innerHTML() {
    return this.childNodes.map((n) => (n.nodeType === 3 ? escapeText(n.data) : n.outerHTML)).join('');
  }

  set innerHTML(h) {
    for (const n of this.childNodes) n.parentNode = null;
    this.childNodes = [];
    parseInto(this, String(h));
  }

  get outerHTML() {
    return `<${this.localName}>${this.innerHTML}</${this.localName}>`;
  }

  insertAdjacentHTML(p, h) {
    const t = new Element('div');
    t.innerHTML = h;
    for (const n of t.childNodes.slice())
      this.insertBefore(n, p === 'afterbegin' ? this.firstChild : null);
  }

  get value() {
    if (this.localName === 'select') {
      const o = this.querySelectorAll('option');
      if (this.__v !== undefined && o.some((q) => q.value === this.__v)) return this.__v;
      const s = o.find((q) => q.attrs.selected !== undefined) || o[0];
      return s ? s.value : '';
    }
    if (this.localName === 'option') return this.attrs.value ?? this.textContent;
    return this.__v ?? '';
  }

  set value(v) {
    this.__v = String(v);
    if (this.localName === 'option') this.attrs.value = String(v);
  }

  get options() {
    return this.querySelectorAll('option');
  }

  get selectedIndex() {
    return this.options.findIndex((o) => o.value === this.value);
  }

  get files() {
    return this.__files || [];
  }

  get type() {
    return this.attrs.type || '';
  }

  matches(s) {
    return matches(this, s);
  }

  closest(s) {
    let n = this;
    while (n && n.nodeType === 1) {
      if (n.matches(s)) return n;
      n = n.parentNode;
    }
    return null;
  }

  contains(n) {
    while (n) {
      if (n === this) return true;
      n = n.parentNode;
    }
    return false;
  }

  querySelectorAll(s) {
    return findAll(this, s);
  }

  querySelector(s) {
    const id = this === document && (/^#([\w-]+)$/.exec(s) || [])[1];
    const known = id && byId.get(id);
    if (known && known.attrs.id === id && known.isConnected) return known;
    const found = findFirst(this, s);
    if (id && found) byId.set(id, found);
    return found;
  }

  getElementById(i) {
    return this.querySelector('#' + i);
  }

  getElementsByTagName(t) {
    return this.querySelectorAll(t);
  }

  getBoundingClientRect() {
    this.__want = 1;
    const r = this.__rect || [0, 0, 0, 0];
    return {
      left: r[0],
      top: r[1],
      width: r[2],
      height: r[3],
      right: r[0] + r[2],
      bottom: r[1] + r[3],
      x: r[0],
      y: r[1]
    };
  }

  get clientWidth() {
    this.__want = 1;
    return this.__rect ? this.__rect[2] : 0;
  }

  get clientHeight() {
    this.__want = 1;
    return this.__rect ? this.__rect[3] : 0;
  }

  get offsetWidth() {
    return this.clientWidth;
  }

  get offsetHeight() {
    return this.clientHeight;
  }

  get offsetParent() {
    return this.parentNode;
  }

  focus() {}
  blur() {}
  click() {
    const e = new Event('click', { bubbles: true });
    this.dispatchEvent(e);
  }

  setPointerCapture() {}
  releasePointerCapture() {}
  scrollIntoView() {
    if (globalThis.__scrolls) globalThis.__scrolls.push(this);
  }

  animate() {
    return { finished: Promise.resolve(), cancel() {} };
  }
}

globalThis.Element = globalThis.HTMLElement = Element;
