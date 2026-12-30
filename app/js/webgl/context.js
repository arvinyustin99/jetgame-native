// The part of WebGL 2 that three.js uses, as a recorder: state lives in JavaScript, every draw becomes a few dozen integers in
// one command list, and uniforms go into memory the GPU reads. Sources/Graphics turns the list into Metal once a frame.
import { C } from './constants.js';
import { MAX_NUMBERS } from './commands.js';
import { capabilityMethods } from './capabilities.js';
import { newState, stateMethods } from './state.js';
import { passMethods } from './passes.js';
import { bufferMethods, newVertexArray } from './buffers.js';
import { newUnpackSettings, textureMethods } from './textures.js';
import { programMethods } from './programs.js';
import { uniformMethods } from './uniforms.js';
import { drawMethods } from './draws.js';

const native = globalThis.__native;
const TEXTURE_UNITS = 32;
const DEFAULT_ATTRIBUTES = {
  alpha: true,
  depth: true,
  stencil: true,
  antialias: true,
  premultipliedAlpha: true,
  preserveDrawingBuffer: false
};
// calls that change nothing here
const IGNORED = [
  'flush', 'finish', 'lineWidth', 'scissor', 'hint', 'deleteSync', 'blendColor', 'depthRange', 'deleteFramebuffer',
  'drawBuffers', 'readBuffer', 'invalidateFramebuffer', 'vertexAttrib1fv', 'vertexAttrib2fv', 'vertexAttrib3fv',
  'vertexAttrib4fv', 'compileShader', 'deleteShader', 'detachShader', 'validateProgram', 'deleteProgram'
];

export class GL {
  constructor(canvas, attributes) {
    this.canvas = canvas;
    this.attributes = { ...DEFAULT_ATTRIBUTES, ...attributes };
    this.list = new Int32Array(MAX_NUMBERS);
    Object.assign(this, newState());
    this.units = Array.from({ length: TEXTURE_UNITS }, () => ({}));
    this.unit = 0;
    this.unpack = newUnpackSettings();
    this.buffers = {};
    this.vertexArray = this.defaultVertexArray = newVertexArray();
    this.program = null;
    this.framebuffer = null;
    this.waitingClear = null;
    this.cameraDepths = [1, 40000]; // near and far, for the shaders that work with distances
    this.frame = 0;
    this.finished = []; // what to do once the frame has been handed over
    this.memories = new Map();
    this.stats = { draws: 0, tris: 0, cmds: 0, uni: 0 };
    this.startFrame();
  }

  startFrame() {
    this.length = 0;
    this.uniformBytes = 0;
    const heap = native.heap();
    if (!this.memories.has(heap)) this.memories.set(heap, new Uint8Array(heap));
    this.uniformMemory = this.memories.get(heap);
    this.passFor = undefined; // the framebuffer a pass is open for
    this.stats.draws = 0;
    this.stats.tris = 0;
  }

  afterFrame(job) {
    this.finished.push(job);
  }

  // hands the frame to Metal
  flushFrame() {
    if (this.waitingClear) this.beginPass();
    this.stats.cmds = this.length;
    this.stats.uni = this.uniformBytes;
    native.submit(this.list, this.length, this.uniformBytes);
    for (const job of this.finished) job();
    this.finished.length = 0;
    this.frame++;
    this.startFrame();
  }

  fenceSync() {
    return {};
  }

  clientWaitSync() {
    return C.ALREADY_SIGNALED;
  }
}

Object.assign(
  GL.prototype, C, Object.fromEntries(IGNORED.map((name) => [name, () => {}])), capabilityMethods, stateMethods,
  passMethods, bufferMethods, textureMethods, programMethods, uniformMethods, drawMethods
);
