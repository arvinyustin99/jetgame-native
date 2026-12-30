import { guard } from './console.js';

export class EventTarget {
  addEventListener(type, callback, options) {
    this.listeners ||= {};
    (this.listeners[type] ||= []).push({
      callback,
      capture: options === true || !!options?.capture,
      once: !!options?.once
    });
  }

  removeEventListener(type, callback) {
    const list = this.listeners?.[type];
    if (list) this.listeners[type] = list.filter((listener) => listener.callback !== callback);
  }

  // capture: true or false runs only those listeners, undefined runs all
  fire(event, capture) {
    event.currentTarget = this;
    for (const listener of [...(this.listeners?.[event.type] || [])]) {
      const { callback } = listener;
      if (capture !== undefined && listener.capture !== capture) continue;
      if (listener.once) this.removeEventListener(event.type, callback);
      if (typeof callback === 'function') guard(callback.bind(this), event);
      else guard(callback.handleEvent.bind(callback), event);
    }
    const handler = this['on' + event.type];
    if (typeof handler === 'function' && capture !== true) guard(handler.bind(this), event);
  }

  dispatchEvent(event) {
    event.target ||= this;
    const path = [];
    for (let node = this; node; node = node.parentNode) path.push(node);
    if (!path.includes(globalThis.document)) path.push(globalThis.document);
    path.push(windowTarget);
    for (let i = path.length - 1; i > 0 && !event.stopped; i--) path[i].fire(event, true);
    if (!event.stopped) this.fire(event);
    for (let i = 1; i < path.length && !event.stopped && event.bubbles !== false; i++) path[i].fire(event, false);
    return !event.defaultPrevented;
  }
}

class Event {
  constructor(type, fields) {
    Object.assign(this, { type, bubbles: false, target: null, defaultPrevented: false }, fields);
  }

  preventDefault() {
    this.defaultPrevented = true;
  }

  stopPropagation() {
    this.stopped = true;
  }

  stopImmediatePropagation() {
    this.stopped = true;
  }
}

const windowTarget = new EventTarget();
Object.assign(globalThis, {
  EventTarget,
  Event,
  CustomEvent: Event,
  KeyboardEvent: Event,
  PointerEvent: Event,
  MouseEvent: Event,
  addEventListener: windowTarget.addEventListener.bind(windowTarget),
  removeEventListener: windowTarget.removeEventListener.bind(windowTarget),
  dispatchEvent: (event) => {
    event.target ||= globalThis;
    windowTarget.fire(event);
    return !event.defaultPrevented;
  }
});
