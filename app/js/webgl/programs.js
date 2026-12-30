// Shader programs: translated to Metal's language once for each pair of sources.
import { translate } from '../shaders/translate.js';
import { C } from './constants.js';
import { newId } from './commands.js';

const native = globalThis.__native;
const translations = new Map(); // sources -> { id, shader }

const attributeSlots = (attributes) =>
  attributes.flatMap(({ n, loc }) => Array.from({ length: n }, (_, i) => loc + i)).join(',');

function translateProgram(vertexSource, fragmentSource, attributePlaces) {
  const name = /#define SHADER_NAME (\S*)/.exec(fragmentSource)?.[1] || '';
  let shader;
  try {
    shader = translate(vertexSource, fragmentSource, attributePlaces);
  } catch (e) {
    native.log(`translate ${name}: ${e.stack}`);
    native.dump(`fail_${name}.glsl`, vertexSource + '\n//////////\n' + fragmentSource);
    throw e;
  }
  const id = newId();
  native.program(id, name || 'shader', shader.msl, shader.usize, shader.tex.length, attributeSlots(shader.attrs));
  return { id, shader };
}

const words = (bytes) => (bytes || 0) >> 2;

const locationsOf = (program) =>
  new Map(program.shader.active.map(({ name, off, stride, size, t, slot }) =>
    [name, { p: program, o: off >> 2, s: words(stride), n: size, t, slot }]));

export const programMethods = {
  createShader(type) {
    return { type, source: '' };
  },

  shaderSource(shader, source) {
    shader.source = source;
  },

  getShaderSource(shader) {
    return shader.source;
  },

  getShaderParameter() {
    return true;
  },

  getShaderInfoLog() {
    return '';
  },

  createProgram() {
    return { id: 0, attributePlaces: {}, shader: null };
  },

  attachShader(program, shader) {
    program[shader.type === C.VERTEX_SHADER ? 'vertexSource' : 'fragmentSource'] = shader;
  },

  bindAttribLocation(program, index, name) {
    program.attributePlaces[name] = index;
  },

  linkProgram(program) {
    const vertexSource = program.vertexSource.source, fragmentSource = program.fragmentSource.source;
    const key = vertexSource + '\u0000' + fragmentSource + JSON.stringify(program.attributePlaces);
    if (!translations.has(key))
      translations.set(key, translateProgram(vertexSource, fragmentSource, program.attributePlaces));
    const { id, shader } = translations.get(key), data = new Uint8Array(shader.usize);
    Object.assign(program, {
      id,
      shader,
      data,
      F: new Float32Array(data.buffer),
      I: new Int32Array(data.buffer),
      U: new Uint32Array(data.buffer),
      units: new Int32Array(shader.tex.length),
      dirty: true, // uniforms changed since the last copy to the GPU
      uniformsAt: -1,
      copiedInFrame: -1
    });
    program.locations = locationsOf(program);
  },

  getProgramParameter(program, name) {
    switch (name) {
      case C.LINK_STATUS:
      case C.VALIDATE_STATUS: return true;
      case C.COMPLETION_STATUS_KHR: return native.progReady(program.id);
      case C.ACTIVE_ATTRIBUTES: return program.shader.attrs.length;
      case C.ACTIVE_UNIFORMS: return program.shader.active.length;
      default: return null;
    }
  },

  getProgramInfoLog() {
    return '';
  },

  getActiveAttrib(program, i) {
    const { name, type } = program.shader.attrs[i];
    return { name, type, size: 1 };
  },

  getAttribLocation(program, name) {
    return program.shader.attrs.find((a) => a.name === name)?.loc ?? -1;
  },

  getActiveUniform(program, i) {
    const { name, type, size } = program.shader.active[i];
    return { name, type, size };
  },

  getUniformLocation(program, name) {
    return program.locations.get(name) || null;
  },

  useProgram(program) {
    this.program = program;
  }
};
