// AudioContext as a sender of commands to Sources/Sound.swift: only what the game's audio.js uses
let on = false; const G = globalThis, N = G.__native; let id = 1, bid = 1, n = 0; const q = new Float64Array(6 * 4000);
const send = (op, a = 0, b = 0, c = 0, d = 0, e = 0) => { if (n + 6 > q.length) flush(); q[n++] = op; q[n++] = a; q[n++] = b; q[n++] = c; q[n++] = d; q[n++] = e; };
export const flush = (G.__soundFlush = () => { if (on) { N.audRun(q, n); n = 0; } });
class Param {
  constructor(o, i, v) { this.o = o; this.i = i; this._v = v; this.g = null; }
  get value() { return this._v; } set value(v) { this._v = v; this.g = null; send(3, this.o.id, this.i, v); }
  setValueAtTime(v, t) { this._v = v; this.g = null; send(4, this.o.id, this.i, v, t); return this; }
  exponentialRampToValueAtTime(v, t) { this._v = v; this.g = null; send(5, this.o.id, this.i, v, t); return this; } linearRampToValueAtTime(v, t) { this._v = v; this.g = null; send(6, this.o.id, this.i, v, t); return this; }
  // the game asks for the same level again every frame: going on towards it changes nothing
  setTargetAtTime(v, t, c) { if (this.g === v && this.c === c) return this; this.g = v; this.c = c; this._v = v; send(7, this.o.id, this.i, v, t, c); return this; }
}
class Node {
  constructor(kind, names = [], defs = []) { this.id = id++; send(0, this.id, kind); names.forEach((k, i) => { this[k] = new Param(this, i, defs[i]); }); }
  connect(o) { if (o instanceof Param) send(2, this.id, o.o.id, 1); else send(2, this.id, o.id, 0); return o; } disconnect() {}
  start(t = 0, off = 0) { if (this._b) send(10, this.id, this._b.id, this.loop ? 1 : 0, this.loopStart || 0); send(8, this.id, t, off); } stop(t = 0) { send(9, this.id, t); }
}
const T = { sine: 0, square: 1, sawtooth: 2, triangle: 3 }, F = { lowpass: 0, bandpass: 1 };
const typed = (o, m, d) => { let v = d; Object.defineProperty(o, 'type', { get: () => v, set(k) { if (!(k in m)) N.log('sound type? ' + k); v = k; send(1, o.id, m[k] || 0); } }); return o; };
class Buffer { constructor(ch, len, rate) { this.length = len; this.sampleRate = rate; this.d = new Float32Array(len); this.sent = 0; this._id = bid++; } getChannelData() { return this.d; } get id() { if (!this.sent) { this.sent = 1; N.audBuf(this._id, this.d, this.sampleRate); } return this._id; } }
export class AudioContext {
  constructor() { this.sampleRate = N.audStart(); on = true; this.destination = { id: 0 }; this.state = 'running'; } get currentTime() { return N.audTime(); }
  resume() { this.state = 'running'; return Promise.resolve(); } suspend() { return Promise.resolve(); } close() { this.state = 'closed'; return Promise.resolve(); }
  createGain() { return new Node(0, ['gain'], [1]); } createOscillator() { return typed(new Node(1, ['frequency', 'detune'], [440, 0]), T, 'sine'); } createBiquadFilter() { return typed(new Node(2, ['frequency', 'Q'], [350, 1]), F, 'lowpass'); }
  createBufferSource() { const s = new Node(3, ['playbackRate'], [1]); Object.defineProperty(s, 'buffer', { get: () => s._b, set(b) { s._b = b; } }); s.loop = false; return s; }
  createStereoPanner() { return new Node(4, ['pan'], [0]); } createDynamicsCompressor() { return new Node(5, ['threshold', 'ratio'], [-24, 12]); } createBuffer(c, l, r) { return new Buffer(c, l, r); }
  async decodeAudioData(a) { const d = N.audDecode(new Uint8Array(a)); if (!d) throw new Error('not a sound file'); const b = new Buffer(1, d[0].length / 4, d[1]); b.d = new Float32Array(d[0].buffer, d[0].byteOffset, d[0].length / 4); return b; }
}
if (N.audio) G.AudioContext = AudioContext;
// callouts and warnings spoken by the Mac's own voice, recorded beforehand (Sources/Sound.swift Voice)
let ready = false;
G.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; this.rate = this.pitch = this.volume = 1; } };
G.speechSynthesis = { speak: (u) => N.say(u.text, u.rate, u.pitch, u.volume), cancel: () => N.say('', 0, 0, 0), prepare: (L) => { if (!ready) { ready = true; for (const u of L) N.sayPrepare(u.text, u.rate, u.pitch, u.volume); } } };
