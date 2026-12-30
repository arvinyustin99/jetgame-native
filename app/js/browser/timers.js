// Timers and animation frames, run by the native loop through __timers and __raf.
import { guard } from './console.js';

const native = globalThis.__native;

const timers = new Map();
let nextId = 1, sequence = 0, frames = [];

globalThis.performance = { now: () => native.now(), mark() {}, measure() {}, timeOrigin: Date.now() };

const addTimer = (callback, delay, args, every) => {
  const id = nextId++;
  timers.set(id, { at: native.now() + delay, callback, args, every, order: sequence++ });
  return id;
};
globalThis.setTimeout = (callback, ms = 0, ...args) => addTimer(callback, Math.max(0, +ms || 0), args);
globalThis.setInterval = (callback, ms = 0, ...args) => {
  const every = Math.max(4, ms);
  return addTimer(callback, every, args, every);
};
globalThis.clearTimeout = globalThis.clearInterval = (id) => {
  timers.delete(id);
};
globalThis.queueMicrotask = (callback) => {
  Promise.resolve().then(callback);
};

globalThis.requestAnimationFrame = (callback) => {
  const id = nextId++;
  frames.push({ id, callback });
  return id;
};
globalThis.cancelAnimationFrame = (id) => {
  frames = frames.filter((frame) => frame.id !== id);
};

globalThis.__timers = () => {
  const now = native.now();
  const due = [...timers].filter(([, timer]) => timer.at <= now);
  due.sort(([, a], [, b]) => a.at - b.at || a.order - b.order);
  for (const [id, timer] of due) {
    if (!timers.has(id)) continue;
    if (timer.every) timer.at = now + timer.every;
    else timers.delete(id);
    guard(timer.callback, ...timer.args);
  }
  return due.length;
};

globalThis.__raf = (t) => {
  const running = frames;
  frames = [];
  for (const frame of running) guard(frame.callback, t);
  return running.length;
};
