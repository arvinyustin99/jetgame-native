import { EventTarget } from './events.js';

export class Node extends EventTarget {
  constructor() {
    super();
    this.parentNode = null;
    this.childNodes = [];
  }
  get parentElement() {
    return this.parentNode;
  }
  remove() {
    if (this.parentNode) this.parentNode.removeChild(this);
  }
  get isConnected() {
    let n = this;
    while (n.parentNode)
      n = n.parentNode;
    return n === globalThis.document;
  }
}

export class Text extends Node {
  constructor(t) {
    super();
    this.nodeType = 3;
    this.data = t;
  }
  get textContent() {
    return this.data;
  }
  set textContent(v) {
    this.data = String(v);
  }
  get nodeValue() {
    return this.data;
  }
}

globalThis.Node = Node;
