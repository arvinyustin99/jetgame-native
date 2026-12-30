// AudioParam, AudioNode and AudioBuffer as senders of commands.
import { OP, send } from './commands.js';

const native = globalThis.__native;
const KIND = { gain: 0, oscillator: 1, filter: 2, recording: 3, panner: 4, compressor: 5 };
const WAVES = { sine: 0, square: 1, sawtooth: 2, triangle: 3 };
const FILTERS = { lowpass: 0, bandpass: 1 };
let lastNode = 0, lastRecording = 0;

class Parameter {
  constructor(node, index, value) {
    this.node = node;
    this.index = index;
    this.current = value;
    this.goal = null;
  }

  change(op, value, ...rest) {
    this.current = value;
    this.goal = null;
    send(op, this.node.id, this.index, value, ...rest);
    return this;
  }

  get value() {
    return this.current;
  }

  set value(value) {
    this.change(OP.value, value);
  }

  setValueAtTime(value, time) {
    return this.change(OP.setAt, value, time);
  }

  exponentialRampToValueAtTime(value, time) {
    return this.change(OP.exponentialRamp, value, time);
  }

  linearRampToValueAtTime(value, time) {
    return this.change(OP.linearRamp, value, time);
  }

  // the game asks for the same level again every frame: going on towards it changes nothing
  setTargetAtTime(value, time, timeConstant) {
    if (this.goal === value && this.timeConstant === timeConstant) return this;
    this.change(OP.approach, value, time, timeConstant);
    this.goal = value;
    this.timeConstant = timeConstant;
    return this;
  }
}

class SoundNode {
  // parameters: name -> value at the start
  constructor(kind, parameters) {
    this.id = ++lastNode;
    send(OP.create, this.id, kind);
    Object.entries(parameters).forEach(([name, value], i) => {
      this[name] = new Parameter(this, i, value);
    });
  }

  connect(target) {
    if (target instanceof Parameter) send(OP.connect, this.id, target.node.id, 1);
    else send(OP.connect, this.id, target.id, 0);
    return target;
  }

  disconnect() {}

  start(time = 0, offset = 0) {
    if (this.buffer) send(OP.recording, this.id, this.buffer.id, this.loop ? 1 : 0, this.loopStart || 0);
    send(OP.start, this.id, time, offset);
  }

  stop(time = 0) {
    send(OP.stop, this.id, time);
  }
}

class TypedNode extends SoundNode {
  constructor(kind, parameters, types, type) {
    super(kind, parameters);
    this.types = types;
    this.currentType = type;
  }

  get type() {
    return this.currentType;
  }

  set type(type) {
    if (!(type in this.types)) native.log('sound type? ' + type);
    this.currentType = type;
    send(OP.type, this.id, this.types[type] || 0);
  }
}

// a recording; it goes to the Mac when it is first used
export class Recording {
  constructor(samples, sampleRate) {
    this.samples = samples;
    this.length = samples.length;
    this.sampleRate = sampleRate;
    this.number = 0;
  }

  getChannelData() {
    return this.samples;
  }

  get id() {
    if (!this.number) {
      this.number = ++lastRecording;
      native.audBuf(this.number, this.samples, this.sampleRate);
    }
    return this.number;
  }
}

export const newGain = () => new SoundNode(KIND.gain, { gain: 1 });
export const newOscillator = () => new TypedNode(KIND.oscillator, { frequency: 440, detune: 0 }, WAVES, 'sine');
export const newFilter = () => new TypedNode(KIND.filter, { frequency: 350, Q: 1 }, FILTERS, 'lowpass');
export const newPanner = () => new SoundNode(KIND.panner, { pan: 0 });
export const newCompressor = () => new SoundNode(KIND.compressor, { threshold: -24, ratio: 12 });
export const newSource = () =>
  Object.assign(new SoundNode(KIND.recording, { playbackRate: 1 }), { buffer: null, loop: false });
