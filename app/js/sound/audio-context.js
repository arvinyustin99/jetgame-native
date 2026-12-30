// The part of Web Audio the game's own sound code uses, mixed by Sources/Sound.
import { startOutput } from './commands.js';
import {
  Recording, newCompressor, newFilter, newGain, newOscillator, newPanner, newSource
} from './nodes.js';

const native = globalThis.__native;

class AudioContext {
  constructor() {
    this.sampleRate = startOutput();
    this.destination = { id: 0 };
    this.state = 'running';
  }

  get currentTime() {
    return native.audTime();
  }

  async resume() {
    this.state = 'running';
  }

  async suspend() {}

  async close() {
    this.state = 'closed';
  }

  createBuffer(channels, length, sampleRate) {
    return new Recording(new Float32Array(length), sampleRate);
  }

  async decodeAudioData(file) {
    const decoded = native.audDecode(new Uint8Array(file));
    if (!decoded) throw new Error('not a sound file');
    const [bytes, sampleRate] = decoded;
    return new Recording(new Float32Array(bytes.buffer, bytes.byteOffset, bytes.length / 4), sampleRate);
  }
}

Object.assign(AudioContext.prototype, {
  createGain: newGain,
  createOscillator: newOscillator,
  createBiquadFilter: newFilter,
  createBufferSource: newSource,
  createStereoPanner: newPanner,
  createDynamicsCompressor: newCompressor
});

if (native.audio) globalThis.AudioContext = AudioContext;
