// What this WebGL says about itself.
import { C } from './constants.js';

const native = globalThis.__native;
const EXTENSIONS = {
  EXT_clip_control: {
    LOWER_LEFT_EXT: 0x8ca1,
    ZERO_TO_ONE_EXT: 0x935f,
    NEGATIVE_ONE_TO_ONE_EXT: 0x935e,
    clipControlEXT() {}
  },
  EXT_color_buffer_float: {},
  EXT_color_buffer_half_float: {},
  EXT_texture_filter_anisotropic: {
    TEXTURE_MAX_ANISOTROPY_EXT: C.TEXTURE_MAX_ANISOTROPY_EXT,
    MAX_TEXTURE_MAX_ANISOTROPY_EXT: C.MAX_TEXTURE_MAX_ANISOTROPY_EXT
  },
  KHR_parallel_shader_compile: { COMPLETION_STATUS_KHR: C.COMPLETION_STATUS_KHR },
  OES_texture_float_linear: {},
  WEBGL_lose_context: { loseContext() {}, restoreContext() {} }
};

const PARAMETERS = {
  [C.VERSION]: 'WebGL 2.0 (Metal)',
  [C.SHADING_LANGUAGE_VERSION]: 'WebGL GLSL ES 3.00',
  [C.VENDOR]: 'Apple',
  [C.MAX_TEXTURE_IMAGE_UNITS]: 16,
  [C.MAX_VERTEX_TEXTURE_IMAGE_UNITS]: 16,
  [C.MAX_COMBINED_TEXTURE_IMAGE_UNITS]: 32,
  [C.MAX_TEXTURE_SIZE]: 16384,
  [C.MAX_CUBE_MAP_TEXTURE_SIZE]: 16384,
  [C.MAX_VERTEX_ATTRIBS]: 16,
  [C.MAX_VERTEX_UNIFORM_VECTORS]: 1024,
  [C.MAX_FRAGMENT_UNIFORM_VECTORS]: 1024,
  [C.MAX_VARYING_VECTORS]: 30,
  [C.MAX_SAMPLES]: 4,
  [C.MAX_TEXTURE_MAX_ANISOTROPY_EXT]: 16,
  [C.IMPLEMENTATION_COLOR_READ_FORMAT]: C.RGBA,
  [C.IMPLEMENTATION_COLOR_READ_TYPE]: C.UNSIGNED_BYTE
};

export const capabilityMethods = {
  getContextAttributes() {
    return this.attributes;
  },

  isContextLost() {
    return false;
  },

  getExtension(name) {
    return EXTENSIONS[name] || null;
  },

  getSupportedExtensions() {
    return Object.keys(EXTENSIONS);
  },

  getParameter(name) {
    if (name === C.RENDERER) return native.gpu;
    if (name === C.SAMPLES) return native.samples;
    if (name === C.SCISSOR_BOX || name === C.VIEWPORT)
      return new Int32Array([0, 0, this.canvas.width, this.canvas.height]);
    return PARAMETERS[name] ?? null;
  },

  getShaderPrecisionFormat() {
    return { rangeMin: 127, rangeMax: 127, precision: 23 };
  },

  getError() {
    return 0;
  }
};
