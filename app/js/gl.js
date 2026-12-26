// The part of WebGL 2 that three.js uses, as a recorder: state lives in JavaScript, every draw is written as a few dozen integers
// into one command list, and uniforms go straight into memory the GPU reads. Swift (Renderer.swift) turns the list into Metal once a frame.
import { translate } from './glsl2msl.js';
const N = globalThis.__native;
export const C = { ACTIVE_ATTRIBUTES: 0x8b89, ACTIVE_UNIFORMS: 0x8b86, ALPHA: 0x1906, ALWAYS: 0x207, ARRAY_BUFFER: 0x8892, BACK: 0x405, BLEND: 0xbe2, BROWSER_DEFAULT_WEBGL: 0x9244, BYTE: 0x1400, CCW: 0x901, CLAMP_TO_EDGE: 0x812f, COLOR: 0x1800, COLOR_ATTACHMENT0: 0x8ce0, COLOR_BUFFER_BIT: 0x4000, COMPARE_REF_TO_TEXTURE: 0x884e, COMPILE_STATUS: 0x8b81, CONSTANT_ALPHA: 0x8003, CONSTANT_COLOR: 0x8001, CULL_FACE: 0xb44, CW: 0x900, DEPTH24_STENCIL8: 0x88f0, DEPTH32F_STENCIL8: 0x8cad, DEPTH_ATTACHMENT: 0x8d00, DEPTH_BUFFER_BIT: 0x100, DEPTH_COMPONENT: 0x1902, DEPTH_COMPONENT16: 0x81a5, DEPTH_COMPONENT24: 0x81a6, DEPTH_COMPONENT32F: 0x8cac, DEPTH_STENCIL: 0x84f9, DEPTH_STENCIL_ATTACHMENT: 0x821a, DEPTH_TEST: 0xb71, DRAW_FRAMEBUFFER: 0x8ca9, DST_ALPHA: 0x304, DST_COLOR: 0x306, ELEMENT_ARRAY_BUFFER: 0x8893, EQUAL: 0x202, FLOAT: 0x1406, FLOAT_MAT2: 0x8b5a, FLOAT_MAT3: 0x8b5b, FLOAT_MAT4: 0x8b5c, FRAGMENT_SHADER: 0x8b30, FRAMEBUFFER: 0x8d40, FRONT: 0x404, FRONT_AND_BACK: 0x408, FUNC_ADD: 0x8006, FUNC_REVERSE_SUBTRACT: 0x800b, FUNC_SUBTRACT: 0x800a, GEQUAL: 0x206, GREATER: 0x204, HALF_FLOAT: 0x140b, HIGH_FLOAT: 0x8df2, IMPLEMENTATION_COLOR_READ_FORMAT: 0x8b9b, IMPLEMENTATION_COLOR_READ_TYPE: 0x8b9a, INT: 0x1404, KEEP: 0x1e00, LEQUAL: 0x203, LESS: 0x201, LINEAR: 0x2601, LINEAR_MIPMAP_LINEAR: 0x2703, LINEAR_MIPMAP_NEAREST: 0x2701, LINES: 1, LINE_LOOP: 2, LINE_STRIP: 3, LINK_STATUS: 0x8b82, MAX: 0x8008, MAX_COMBINED_TEXTURE_IMAGE_UNITS: 0x8b4d, MAX_CUBE_MAP_TEXTURE_SIZE: 0x851c, MAX_FRAGMENT_UNIFORM_VECTORS: 0x8dfd, MAX_SAMPLES: 0x8d57, MAX_TEXTURE_IMAGE_UNITS: 0x8872, MAX_TEXTURE_SIZE: 0xd33, MAX_VARYING_VECTORS: 0x8dfc, MAX_VERTEX_ATTRIBS: 0x8869, MAX_VERTEX_TEXTURE_IMAGE_UNITS: 0x8b4c, MAX_VERTEX_UNIFORM_VECTORS: 0x8dfb, MEDIUM_FLOAT: 0x8df1, MIN: 0x8007, MIRRORED_REPEAT: 0x8370, NEAREST: 0x2600, NEAREST_MIPMAP_LINEAR: 0x2702, NEAREST_MIPMAP_NEAREST: 0x2700, NEVER: 0x200, NONE: 0, NOTEQUAL: 0x205, ONE: 1, ONE_MINUS_CONSTANT_ALPHA: 0x8004, ONE_MINUS_CONSTANT_COLOR: 0x8002, ONE_MINUS_DST_ALPHA: 0x305, ONE_MINUS_DST_COLOR: 0x307, ONE_MINUS_SRC_ALPHA: 0x303, ONE_MINUS_SRC_COLOR: 0x301, PACK_ALIGNMENT: 0xd05, PACK_ROW_LENGTH: 0xd02, PACK_SKIP_PIXELS: 0xd04, PACK_SKIP_ROWS: 0xd03, PIXEL_PACK_BUFFER: 0x88eb, POINTS: 0, POLYGON_OFFSET_FILL: 0x8037, R11F_G11F_B10F: 0x8c3a, R16F: 0x822d, R16I: 0x8233, R16UI: 0x8234, R32F: 0x822e, R32I: 0x8235, R32UI: 0x8236, R8: 0x8229, R8I: 0x8231, R8UI: 0x8232, READ_FRAMEBUFFER: 0x8ca8, RED: 0x1903, RED_INTEGER: 0x8d94, RENDERBUFFER: 0x8d41, REPEAT: 0x2901, RG: 0x8227, RG16F: 0x822f, RG16I: 0x8239, RG16UI: 0x823a, RG32F: 0x8230, RG32I: 0x823b, RG32UI: 0x823c, RG8: 0x822b, RG8I: 0x8237, RG8UI: 0x8238, RGB: 0x1907, RGB16I: 0x8d89, RGB16UI: 0x8d77, RGB32I: 0x8d83, RGB32UI: 0x8d71, RGB5_A1: 0x8057, RGB8I: 0x8d8f, RGB8UI: 0x8d7d, RGB9_E5: 0x8c3d, RGBA: 0x1908, RGBA16F: 0x881a, RGBA16I: 0x8d88, RGBA16UI: 0x8d76, RGBA32F: 0x8814, RGBA32I: 0x8d82, RGBA32UI: 0x8d70, RGBA4: 0x8056, RGBA8: 0x8058, RGBA8I: 0x8d8e, RGBA8UI: 0x8d7c, RGBA_INTEGER: 0x8d99, RGB_INTEGER: 0x8d98, RG_INTEGER: 0x8228, SAMPLER_2D_ARRAY_SHADOW: 0x8dc4, SAMPLER_2D_SHADOW: 0x8b62, SAMPLER_CUBE_SHADOW: 0x8dc5, SAMPLES: 0x80a9, SAMPLE_ALPHA_TO_COVERAGE: 0x809e, SCISSOR_BOX: 0xc10, SCISSOR_TEST: 0xc11, SHORT: 0x1402, SRC_ALPHA: 0x302, SRC_ALPHA_SATURATE: 0x308, SRC_COLOR: 0x300, SRGB8_ALPHA8: 0x8c43, STENCIL_BUFFER_BIT: 0x400, STENCIL_TEST: 0xb90, STREAM_READ: 0x88e1, STATIC_DRAW: 0x88e4, DYNAMIC_DRAW: 0x88e8, STREAM_DRAW: 0x88e0, SYNC_GPU_COMMANDS_COMPLETE: 0x9117, TEXTURE0: 0x84c0, TEXTURE_2D: 0xde1, TEXTURE_2D_ARRAY: 0x8c1a, TEXTURE_3D: 0x806f, TEXTURE_COMPARE_FUNC: 0x884d, TEXTURE_COMPARE_MODE: 0x884c, TEXTURE_CUBE_MAP: 0x8513, TEXTURE_CUBE_MAP_NEGATIVE_Z: 0x851a, TEXTURE_CUBE_MAP_POSITIVE_X: 0x8515, TEXTURE_MAG_FILTER: 0x2800, TEXTURE_MAX_LEVEL: 0x813d, TEXTURE_MIN_FILTER: 0x2801, TEXTURE_WRAP_R: 0x8072, TEXTURE_WRAP_S: 0x2802, TEXTURE_WRAP_T: 0x2803, TRIANGLES: 4, TRIANGLE_STRIP: 5, TRIANGLE_FAN: 6, UNIFORM_BUFFER: 0x8a11, UNPACK_ALIGNMENT: 0xcf5, UNPACK_COLORSPACE_CONVERSION_WEBGL: 0x9243, UNPACK_FLIP_Y_WEBGL: 0x9240, UNPACK_IMAGE_HEIGHT: 0x806e, UNPACK_PREMULTIPLY_ALPHA_WEBGL: 0x9241, UNPACK_ROW_LENGTH: 0xcf2, UNPACK_SKIP_IMAGES: 0x806d, UNPACK_SKIP_PIXELS: 0xcf4, UNPACK_SKIP_ROWS: 0xcf3, UNSIGNED_BYTE: 0x1401, UNSIGNED_INT: 0x1405, UNSIGNED_INT_10F_11F_11F_REV: 0x8c3b, UNSIGNED_INT_24_8: 0x84fa, FLOAT_32_UNSIGNED_INT_24_8_REV: 0x8dad, UNSIGNED_INT_5_9_9_9_REV: 0x8c3e, UNSIGNED_SHORT: 0x1403, UNSIGNED_SHORT_4_4_4_4: 0x8033, UNSIGNED_SHORT_5_5_5_1: 0x8034, VALIDATE_STATUS: 0x8b83, VERSION: 0x1f02, SHADING_LANGUAGE_VERSION: 0x8b8c, VENDOR: 0x1f00, RENDERER: 0x1f01, VERTEX_SHADER: 0x8b31, VIEWPORT: 0xba2, ZERO: 0 };

const MAXCMD = 1 << 20; // integers a frame
const f32 = new Float32Array(1), i32 = new Int32Array(f32.buffer), bits = (v) => { f32[0] = v; return i32[0]; };
let nid = 1;
const HEAP = N.heapBytes;
const known = new Map(); // shader pair -> translated program, so equal sources are compiled once

export class GL {
  constructor(canvas, attrs) {
    Object.assign(this, C);
    this.heaps = new Map(); this.canvas = canvas; this.attrs = { alpha: true, depth: true, stencil: true, antialias: true, premultipliedAlpha: true, preserveDrawingBuffer: false, ...attrs };
    this.cmd = new Int32Array(MAXCMD); this.n = 0;
    this.units = Array.from({ length: 32 }, () => ({})); this.unit = 0;
    this.bufs = {}; this.vao = this.vao0 = this._vao(); this.prog = null;
    this.fb = null; this.pass = undefined; this.pend = null; // pass: the framebuffer a pass is open for; pend: clears waiting for it
    this.en = {}; this.st = { cc: [0, 0, 0, 0], cd: 1, cs: 0, cull: C.BACK, ff: C.CCW, po: 0, pu: 0, vp: [0, 0, 1, 1] };
    this.b = { er: C.FUNC_ADD, ea: C.FUNC_ADD, sr: 1, dr: 0, sa: 1, da: 0, m: 15 }; this.bId = -1; this.bMap = new Map();
    this.d = { f: C.LESS, w: 1, sf: C.ALWAYS, sr: 0, sm: 255, wm: 255, a: C.KEEP, b: C.KEEP, c: C.KEEP }; this.dId = -1; this.dMap = new Map();
    this.unpack = { flip: false, pre: false, row: 0, sp: 0, sr: 0, si: 0, ih: 0, al: 4 };
    this.nf = [1, 40000]; this.frame = 0; this.dead = []; this.stats = { draws: 0, tris: 0, cmds: 0, uni: 0 };
    this._newFrame();
  }
  _newFrame() { this.n = 0; this.off = 0; const h = N.heap(); this.hu8 = this.heaps.get(h); if (!this.hu8) this.heaps.set(h, (this.hu8 = new Uint8Array(h))); this.pass = undefined; this.stats.draws = 0; this.stats.tris = 0; }
  // hand the frame to Metal
  flushFrame() {
    if (this.pend) this._begin();
    this.stats.cmds = this.n; this.stats.uni = this.off;
    N.submit(this.cmd, this.n, this.off);
    for (const f of this.dead) f(); this.dead.length = 0;
    this.frame++; this._newFrame();
  }
  getContextAttributes() { return this.attrs; }
  isContextLost() { return false; }
  getExtension(n) {
    switch (n) {
      case 'EXT_clip_control': return { LOWER_LEFT_EXT: 0x8ca1, ZERO_TO_ONE_EXT: 0x935f, NEGATIVE_ONE_TO_ONE_EXT: 0x935e, clipControlEXT() {} };
      case 'EXT_color_buffer_float': case 'EXT_color_buffer_half_float': case 'OES_texture_float_linear': return {};
      case 'EXT_texture_filter_anisotropic': return { TEXTURE_MAX_ANISOTROPY_EXT: 0x84fe, MAX_TEXTURE_MAX_ANISOTROPY_EXT: 0x84ff };
      case 'KHR_parallel_shader_compile': return { COMPLETION_STATUS_KHR: 0x91b1 };
      case 'WEBGL_lose_context': return { loseContext() {}, restoreContext() {} };
      default: return null;
    }
  }
  getSupportedExtensions() { return ['EXT_clip_control', 'EXT_color_buffer_float', 'EXT_texture_filter_anisotropic', 'KHR_parallel_shader_compile', 'OES_texture_float_linear']; }
  getParameter(p) {
    switch (p) {
      case C.VERSION: return 'WebGL 2.0 (Metal)'; case C.SHADING_LANGUAGE_VERSION: return 'WebGL GLSL ES 3.00'; case C.VENDOR: return 'Apple'; case C.RENDERER: return N.gpu;
      case C.MAX_TEXTURE_IMAGE_UNITS: case C.MAX_VERTEX_TEXTURE_IMAGE_UNITS: return 16; case C.MAX_COMBINED_TEXTURE_IMAGE_UNITS: return 32;
      case C.MAX_TEXTURE_SIZE: case C.MAX_CUBE_MAP_TEXTURE_SIZE: return 16384; case C.MAX_VERTEX_ATTRIBS: return 16;
      case C.MAX_VERTEX_UNIFORM_VECTORS: case C.MAX_FRAGMENT_UNIFORM_VECTORS: return 1024; case C.MAX_VARYING_VECTORS: return 30; case C.MAX_SAMPLES: return 4; case C.SAMPLES: return N.samples;
      case 0x84ff: return 16; case C.SCISSOR_BOX: case C.VIEWPORT: return new Int32Array([0, 0, this.canvas.width, this.canvas.height]);
      case C.IMPLEMENTATION_COLOR_READ_FORMAT: return C.RGBA; case C.IMPLEMENTATION_COLOR_READ_TYPE: return C.UNSIGNED_BYTE;
    }
    return null;
  }
  getShaderPrecisionFormat() { return { rangeMin: 127, rangeMax: 127, precision: 23 }; }
  getError() { return 0; }
  flush() {} finish() {} lineWidth() {} scissor() {} hint() {}
  fenceSync() { return {}; } deleteSync() {} clientWaitSync() { return 0x911a; }

  // ---------------------------------------------------------------- state
  enable(c) { this.en[c] = true; if (c === C.BLEND) this.bId = -1; if (c === C.DEPTH_TEST || c === C.STENCIL_TEST) this.dId = -1; }
  disable(c) { this.en[c] = false; if (c === C.BLEND) this.bId = -1; if (c === C.DEPTH_TEST || c === C.STENCIL_TEST) this.dId = -1; }
  blendEquation(a) { this.b.er = this.b.ea = a; this.bId = -1; }
  blendEquationSeparate(a, b) { this.b.er = a; this.b.ea = b; this.bId = -1; }
  blendFunc(s, d) { this.blendFuncSeparate(s, d, s, d); }
  blendFuncSeparate(a, b, c, d) { const q = this.b; q.sr = a; q.dr = b; q.sa = c; q.da = d; this.bId = -1; }
  blendColor() {}
  colorMask(r, g, b, a) { this.b.m = (r ? 1 : 0) | (g ? 2 : 0) | (b ? 4 : 0) | (a ? 8 : 0); this.bId = -1; }
  depthFunc(f) { this.d.f = f; this.dId = -1; } depthMask(w) { this.d.w = w ? 1 : 0; this.dId = -1; } depthRange() {}
  stencilFunc(f, r, m) { const d = this.d; d.sf = f; d.sr = r; d.sm = m & 255; this.dId = -1; }
  stencilOp(a, b, c) { const d = this.d; d.a = a; d.b = b; d.c = c; this.dId = -1; } stencilMask(m) { this.d.wm = m & 255; this.dId = -1; }
  cullFace(m) { this.st.cull = m; } frontFace(m) { this.st.ff = m; } polygonOffset(f, u) { this.st.po = f; this.st.pu = u; }
  clearColor(r, g, b, a) { this.st.cc = [r, g, b, a]; } clearDepth(d) { this.st.cd = d; } clearStencil(s) { this.st.cs = s; }
  viewport(x, y, w, h) { const v = this.st.vp; if (v[0] !== x || v[1] !== y || v[2] !== w || v[3] !== h) { this.st.vp = [x, y, w, h]; this.vpDirty = true; } }

  // ---------------------------------------------------------------- framebuffers: a pass opens at the first draw
  createFramebuffer() { return { id: nid++, col: [], dep: null }; } deleteFramebuffer() {}
  bindFramebuffer(t, f) { if (t === C.READ_FRAMEBUFFER) { this.rfb = f; return; } if (f === this.fb) return; if (this.pend) this._begin(); this.fb = f; this.pass = undefined; this.vpDirty = true; }
  framebufferTexture2D(t, at, tt, tex, level) { const f = this.fb; if (!f) return; if (at === C.DEPTH_ATTACHMENT || at === C.DEPTH_STENCIL_ATTACHMENT) f.dep = tex; else f.col[at - C.COLOR_ATTACHMENT0] = { tex, level }; this.pass = undefined; }
  framebufferTextureLayer() { throw new Error('framebufferTextureLayer'); }
  framebufferRenderbuffer(t, at, rt, rb) { if (this.fb) { this.fb.dep = rb; this.pass = undefined; } }
  createRenderbuffer() { return { id: nid++ }; } deleteRenderbuffer(r) { if (r) this.dead.push(() => N.texDel(r.id)); } bindRenderbuffer(t, r) { this.rb = r; }
  renderbufferStorage(t, f, w, h) { N.texStorage(this.rb.id, 0, f, w, h, 1, 1); } renderbufferStorageMultisample(t, s, f, w, h) { throw new Error('multisampled target'); }
  drawBuffers() {} readBuffer() {} invalidateFramebuffer() {} blitFramebuffer() { throw new Error('blitFramebuffer'); }
  checkFramebufferStatus() { return 0x8cd5; }
  clear(m) { if (this.pass !== undefined) this.pass = undefined; const p = this.pend || (this.pend = { m: 0, cc: null, cd: 0, cs: 0 }); p.m |= m; if (m & C.COLOR_BUFFER_BIT) p.cc = this.st.cc; if (m & C.DEPTH_BUFFER_BIT) p.cd = this.st.cd; if (m & C.STENCIL_BUFFER_BIT) p.cs = this.st.cs; }
  _begin() {
    const c = this.cmd, f = this.fb, p = this.pend; let n = this.n;
    c[n++] = 1; c[n++] = f ? f.col.length : 0;
    if (f) for (const a of f.col) { c[n++] = a.tex.id; c[n++] = a.level; }
    c[n++] = f ? (f.dep ? f.dep.id : 0) : -1;
    c[n++] = p ? p.m : 0; const cc = (p && p.cc) || this.st.cc; for (let i = 0; i < 4; i++) c[n++] = bits(cc[i]);
    c[n++] = bits(p ? p.cd : 0); c[n++] = p ? p.cs : 0;
    this.n = n; this.pend = null; this.pass = f; this.vpDirty = true;
  }

  // ---------------------------------------------------------------- buffers
  createBuffer() { return { id: nid++, size: 0 }; }
  deleteBuffer(b) { if (b) this.dead.push(() => N.bufDel(b.id)); }
  bindBuffer(t, b) { if (t === C.ELEMENT_ARRAY_BUFFER) { if (this.vao.idx !== b) this.vao.idx = b; } else this.bufs[t] = b; }
  _b(t) { return t === C.ELEMENT_ARRAY_BUFFER ? this.vao.idx : this.bufs[t]; }
  bufferData(t, data) { const b = this._b(t); b.size = typeof data === 'number' ? data : data.byteLength; N.bufData(b.id, data); }
  bufferSubData(t, off, data, so = 0, len = 0) { const B = data.BYTES_PER_ELEMENT || 1; N.bufSub(this._b(t).id, off, data, so * B, len ? len * B : data.byteLength - so * B); }
  _vao() { return { id: nid++, at: [], idx: null, dirty: true }; }
  createVertexArray() { return this._vao(); } bindVertexArray(v) { this.vao = v || this.vao0; } deleteVertexArray(v) { if (v) this.dead.push(() => N.vaoDel(v.id)); }
  _at(i) { return this.vao.at[i] || (this.vao.at[i] = { on: false, buf: null, size: 4, type: C.FLOAT, norm: 0, int: 0, stride: 0, off: 0, div: 0 }); }
  enableVertexAttribArray(i) { const a = this._at(i); if (!a.on) { a.on = true; this.vao.dirty = true; } }
  disableVertexAttribArray(i) { const a = this._at(i); if (a.on) { a.on = false; this.vao.dirty = true; } }
  vertexAttribPointer(i, size, type, norm, stride, off) { this._ptr(i, size, type, norm ? 1 : 0, 0, stride, off); }
  vertexAttribIPointer(i, size, type, stride, off) { this._ptr(i, size, type, 0, 1, stride, off); }
  _ptr(i, size, type, norm, int, stride, off) { const a = this._at(i); a.buf = this.bufs[C.ARRAY_BUFFER]; a.size = size; a.type = type; a.norm = norm; a.int = int; a.stride = stride; a.off = off; this.vao.dirty = true; }
  vertexAttribDivisor(i, d) { const a = this._at(i); if (a.div !== d) { a.div = d; this.vao.dirty = true; } }
  vertexAttrib1fv() {} vertexAttrib2fv() {} vertexAttrib3fv() {} vertexAttrib4fv() {}

  // ---------------------------------------------------------------- textures
  createTexture() { return { id: nid++, p: {}, sk: -1, t: 0 }; }
  deleteTexture(t) { if (t) this.dead.push(() => N.texDel(t.id)); }
  activeTexture(u) { this.unit = u - C.TEXTURE0; }
  bindTexture(t, x) { this.units[this.unit][t] = x; if (x) x.t = t; }
  _tx(t) { if (t >= C.TEXTURE_CUBE_MAP_POSITIVE_X && t <= C.TEXTURE_CUBE_MAP_NEGATIVE_Z) t = C.TEXTURE_CUBE_MAP; return this.units[this.unit][t]; }
  texParameteri(t, p, v) { const x = this._tx(t); if (x && x.p[p] !== v) { x.p[p] = v; x.sk = -1; } } texParameterf(t, p, v) { this.texParameteri(t, p, v); }
  pixelStorei(p, v) { const u = this.unpack; if (p === C.UNPACK_FLIP_Y_WEBGL) u.flip = !!v; else if (p === C.UNPACK_PREMULTIPLY_ALPHA_WEBGL) u.pre = !!v; else if (p === C.UNPACK_ROW_LENGTH) u.row = v; else if (p === C.UNPACK_SKIP_PIXELS) u.sp = v; else if (p === C.UNPACK_SKIP_ROWS) u.sr = v; else if (p === C.UNPACK_SKIP_IMAGES) u.si = v; else if (p === C.UNPACK_IMAGE_HEIGHT) u.ih = v; else if (p === C.UNPACK_ALIGNMENT) u.al = v; }
  _kind(t) { return t === C.TEXTURE_3D ? 1 : t === C.TEXTURE_2D_ARRAY ? 2 : t === C.TEXTURE_CUBE_MAP ? 3 : 0; }
  texStorage2D(t, levels, f, w, h) { const x = this._tx(t); x.f = f; x.w = w; x.h = h; x.lv = levels; N.texStorage(x.id, this._kind(t), f, w, h, 1, levels); }
  texStorage3D(t, levels, f, w, h, d) { const x = this._tx(t); x.f = f; x.w = w; x.h = h; x.lv = levels; N.texStorage(x.id, this._kind(t), f, w, h, d, levels); }
  texImage2D(t, l, f, ...a) {
    let w, h, src, fmt, type;
    if (a.length >= 5) { [w, h, , fmt, type, src] = a; } else { [fmt, type, src] = a; w = src.width; h = src.height; }
    const x = this._tx(t); if (f === fmt) f = { [C.RGBA]: C.RGBA8, [C.RGB]: 0x8051, [C.DEPTH_COMPONENT]: C.DEPTH_COMPONENT24, [C.DEPTH_STENCIL]: C.DEPTH24_STENCIL8 }[f] || f;
    if (l === 0) { const mf = x.p[C.TEXTURE_MIN_FILTER]; x.f = f; x.w = w; x.h = h; x.lv = mf >= 0x2700 ? 1 + Math.floor(Math.log2(Math.max(w, h))) : 1; N.texStorage(x.id, this._kind(x.t), f, w, h, 1, x.lv); }
    if (src) this._sub(x, l, 0, 0, t === C.TEXTURE_2D ? 0 : t - C.TEXTURE_CUBE_MAP_POSITIVE_X, w, h, 1, fmt, type, src, 0);
  }
  texImage3D(t, l, f, w, h, d, bo, fmt, type, src) { const x = this._tx(t); if (l === 0) { const mf = x.p[C.TEXTURE_MIN_FILTER]; x.f = f; x.w = w; x.h = h; x.lv = mf >= 0x2700 ? 1 + Math.floor(Math.log2(Math.max(w, h, t === C.TEXTURE_3D ? d : 1))) : 1; N.texStorage(x.id, this._kind(t), f, w, h, d, x.lv); } if (src) this._sub(x, l, 0, 0, 0, w, h, d, fmt, type, src, 0); }
  texSubImage2D(t, l, x, y, ...a) {
    let w, h, src, fmt, type, so = 0;
    if (a.length >= 5) { [w, h, fmt, type, src, so = 0] = a; } else { [fmt, type, src] = a; w = src.width; h = src.height; }
    this._sub(this._tx(t), l, x, y, t === C.TEXTURE_2D ? 0 : t - C.TEXTURE_CUBE_MAP_POSITIVE_X, w, h, 1, fmt, type, src, so);
  }
  texSubImage3D(t, l, x, y, z, w, h, d, fmt, type, src, so = 0) { this._sub(this._tx(t), l, x, y, z, w, h, d, fmt, type, src, so); }
  _sub(x, l, ox, oy, oz, w, h, d, fmt, type, src, so) {
    if (!src) return; const u = this.unpack;
    if (src.__cid !== undefined || src.__img) { const c = src.__img || src; if (c.__flush) c.__flush(); N.texCanvas(x.id, l, ox, oy, oz, w, h, c.__cid, u.flip ? 1 : 0, u.pre ? 1 : 0); return; }
    if (src.data && !ArrayBuffer.isView(src)) src = src.data;
    N.texSub(x.id, l, ox, oy, oz, w, h, d, fmt, type, src, so * (src.BYTES_PER_ELEMENT || 1), u.flip && d === 1 ? 1 : 0, u.pre ? 1 : 0, u.row, u.sp, u.sr, u.al);
  }
  compressedTexSubImage2D() { throw new Error('compressed texture'); }
  generateMipmap(t) { N.texMip(this._tx(t).id); }
  readPixels() { throw new Error('readPixels'); } copyTexSubImage2D() { throw new Error('copyTex'); }
  _samp(x) { // a sampler's settings in one number
    const p = x.p, W = (v) => (v === C.CLAMP_TO_EDGE ? 1 : v === C.MIRRORED_REPEAT ? 2 : 0), mf = p[C.TEXTURE_MIN_FILTER] ?? C.NEAREST_MIPMAP_LINEAR, an = Math.max(1, Math.min(16, p[0x84fe] || 1));
    const mip = mf < 0x2700 ? 0 : mf === 0x2700 || mf === 0x2701 ? 1 : 2, min = mf === C.NEAREST || mf === 0x2700 || mf === 0x2702 ? 0 : 1, mag = p[C.TEXTURE_MAG_FILTER] === C.NEAREST ? 0 : 1;
    const cmp = p[C.TEXTURE_COMPARE_MODE] === C.COMPARE_REF_TO_TEXTURE ? (p[C.TEXTURE_COMPARE_FUNC] || C.LEQUAL) - 0x1ff : 0;
    return (x.sk = W(p[C.TEXTURE_WRAP_S]) | (W(p[C.TEXTURE_WRAP_T]) << 2) | (W(p[C.TEXTURE_WRAP_R]) << 4) | (mip << 6) | (min << 8) | (mag << 9) | (an << 10) | (cmp << 15));
  }

  // ---------------------------------------------------------------- programs
  createShader(t) { return { t, src: '' }; } shaderSource(s, src) { s.src = src; } getShaderSource(s) { return s.src; } compileShader() {} deleteShader() {} getShaderParameter() { return true; } getShaderInfoLog() { return ''; }
  createProgram() { return { id: 0, bound: {}, tp: null }; }
  attachShader(p, s) { if (s.t === C.VERTEX_SHADER) p.vs = s; else p.fs = s; } detachShader() {} bindAttribLocation(p, i, n) { p.bound[n] = i; } validateProgram() {}
  linkProgram(p) {
    const key = p.vs.src + '\u0000' + p.fs.src + JSON.stringify(p.bound); let k = known.get(key);
    if (!k) {
      const name = (/#define SHADER_NAME (\S*)/.exec(p.fs.src) || [])[1] || ''; let tp;
      try { tp = translate(p.vs.src, p.fs.src, p.bound); } catch (e) { N.log('translate ' + name + ': ' + e.stack); N.dump('fail_' + name + '.glsl', p.vs.src + '\n//////////\n' + p.fs.src); throw e; }
      k = { id: nid++, tp }; known.set(key, k);
      N.program(k.id, name || 'shader', tp.msl, tp.usize, tp.tex.length, tp.attrs.flatMap((a) => Array.from({ length: a.n }, (_, i) => a.loc + i)).join(','));
    }
    const tp = k.tp; p.id = k.id; p.tp = tp; p.data = new Uint8Array(tp.usize); p.dv = p.data.buffer; p.F = new Float32Array(p.dv); p.I = new Int32Array(p.dv); p.U = new Uint32Array(p.dv); p.units = new Int32Array(tp.tex.length); p.dirty = true; p.at = -1; p.fr = -1;
    p.loc = new Map(); for (const a of tp.active) p.loc.set(a.name, { p, o: a.off >> 2, s: (a.stride || 0) >> 2, n: a.size, t: a.t, slot: a.slot });
  }
  getProgramParameter(p, q) { switch (q) { case C.LINK_STATUS: case C.VALIDATE_STATUS: return true; case 0x91b1: return N.progReady(p.id); case C.ACTIVE_ATTRIBUTES: return p.tp.attrs.length; case C.ACTIVE_UNIFORMS: return p.tp.active.length; } return null; }
  getProgramInfoLog() { return ''; } deleteProgram() {}
  getActiveAttrib(p, i) { const a = p.tp.attrs[i]; return { name: a.name, type: a.type, size: 1 }; } getAttribLocation(p, n) { const a = p.tp.attrs.find((q) => q.name === n); return a ? a.loc : -1; }
  getActiveUniform(p, i) { const a = p.tp.active[i]; return { name: a.name, type: a.type, size: a.size }; } getUniformLocation(p, n) { return p.loc.get(n) || null; }
  useProgram(p) { this.prog = p; }
  uniform1i(l, v) { if (!l) return; const p = l.p; if (l.slot !== undefined) { p.units[l.slot] = v; return; } p.I[l.o] = v; p.dirty = true; }
  uniform1iv(l, v) { if (!l) return; const p = l.p; if (l.slot !== undefined) { for (let i = 0; i < v.length; i++) p.units[l.slot + i] = v[i]; return; } for (let i = 0; i < v.length; i++) p.I[l.o + i * (l.s || 1)] = v[i]; p.dirty = true; }
  uniform1f(l, a) { if (!l) return; l.p.F[l.o] = a; l.p.dirty = true; }
  uniform2f(l, a, b) { if (!l) return; const F = l.p.F, o = l.o; F[o] = a; F[o + 1] = b; l.p.dirty = true; }
  uniform3f(l, a, b, c) { if (!l) return; const F = l.p.F, o = l.o; F[o] = a; F[o + 1] = b; F[o + 2] = c; l.p.dirty = true; }
  uniform4f(l, a, b, c, d) { if (!l) return; const F = l.p.F, o = l.o; F[o] = a; F[o + 1] = b; F[o + 2] = c; F[o + 3] = d; l.p.dirty = true; }
  uniform2i(l, a, b) { const F = l.p.I, o = l.o; F[o] = a; F[o + 1] = b; l.p.dirty = true; } uniform3i(l, a, b, c) { const F = l.p.I, o = l.o; F[o] = a; F[o + 1] = b; F[o + 2] = c; l.p.dirty = true; } uniform4i(l, a, b, c, d) { const F = l.p.I, o = l.o; F[o] = a; F[o + 1] = b; F[o + 2] = c; F[o + 3] = d; l.p.dirty = true; }
  uniform1ui(l, a) { l.p.U[l.o] = a; l.p.dirty = true; }
  _v(l, v, k, A) { if (!l) return; const o = l.o, s = l.s || k, n = Math.min(l.n, v.length / k); for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) A[o + i * s + j] = v[i * k + j]; l.p.dirty = true; }
  uniform1fv(l, v) { if (l) this._v(l, v, 1, l.p.F); } uniform2fv(l, v) { if (l) this._v(l, v, 2, l.p.F); } uniform3fv(l, v) { if (l) this._v(l, v, 3, l.p.F); } uniform4fv(l, v) { if (l) this._v(l, v, 4, l.p.F); }
  uniform2iv(l, v) { if (l) this._v(l, v, 2, l.p.I); } uniform3iv(l, v) { if (l) this._v(l, v, 3, l.p.I); } uniform4iv(l, v) { if (l) this._v(l, v, 4, l.p.I); } uniform1uiv(l, v) { if (l) this._v(l, v, 1, l.p.U); } uniform2uiv(l, v) { if (l) this._v(l, v, 2, l.p.U); } uniform3uiv(l, v) { if (l) this._v(l, v, 3, l.p.U); } uniform4uiv(l, v) { if (l) this._v(l, v, 4, l.p.U); }
  uniformMatrix2fv(l, t, v) { if (l) this._v(l, v, 4, l.p.F); }
  uniformMatrix3fv(l, t, v) { if (!l) return; const F = l.p.F, n = Math.min(l.n, v.length / 9); for (let i = 0; i < n; i++) { const o = l.o + i * 12, q = i * 9; F[o] = v[q]; F[o + 1] = v[q + 1]; F[o + 2] = v[q + 2]; F[o + 4] = v[q + 3]; F[o + 5] = v[q + 4]; F[o + 6] = v[q + 5]; F[o + 8] = v[q + 6]; F[o + 9] = v[q + 7]; F[o + 10] = v[q + 8]; } l.p.dirty = true; }
  uniformMatrix4fv(l, t, v) { if (!l) return; if (v.length === 16) l.p.F.set(v, l.o); else this._v(l, v, 16, l.p.F); l.p.dirty = true; }

  // ---------------------------------------------------------------- draws
  drawArrays(m, f, n) { this._draw(m, n, 0, f, 1); } drawElements(m, n, t, o) { this._draw(m, n, t, o, 1); } drawArraysInstanced(m, f, n, k) { this._draw(m, n, 0, f, k); } drawElementsInstanced(m, n, t, o, k) { this._draw(m, n, t, o, k); }
  _draw(mode, count, itype, first, inst) {
    if (!count || !inst) return;
    if (this.pend || this.pass !== this.fb) this._begin();
    const c = this.cmd, p = this.prog, v = this.vao, tp = p.tp, s = this.st; let n = this.n;
    if (n > MAXCMD - 400) return;
    if (v.dirty) {
      c[n++] = 3; c[n++] = v.id; const k = n++; let q = 0;
      for (let i = 0; i < v.at.length; i++) { const a = v.at[i]; if (!a || !a.on || !a.buf) continue; q++; c[n++] = i; c[n++] = a.buf.id; c[n++] = a.size; c[n++] = a.type; c[n++] = a.norm | (a.int << 1); c[n++] = a.stride; c[n++] = a.off; c[n++] = a.div; }
      c[k] = q; v.dirty = false;
    }
    if (this.vpDirty) { const q = s.vp; c[n++] = 6; c[n++] = q[0]; c[n++] = q[1]; c[n++] = q[2]; c[n++] = q[3]; this.vpDirty = false; }
    if (this.bId < 0) {
      const b = this.b, on = this.en[C.BLEND] ? 1 : 0, key = on ? `${b.er},${b.ea},${b.sr},${b.dr},${b.sa},${b.da},${b.m}` : '0' + b.m; let id = this.bMap.get(key);
      if (id === undefined) { id = this.bMap.size; this.bMap.set(key, id); c[n++] = 4; c[n++] = id; c[n++] = on; c[n++] = b.er; c[n++] = b.ea; c[n++] = b.sr; c[n++] = b.dr; c[n++] = b.sa; c[n++] = b.da; c[n++] = b.m; }
      this.bId = id;
    }
    if (this.dId < 0) {
      const d = this.d, dt = this.en[C.DEPTH_TEST] ? 1 : 0, se = this.en[C.STENCIL_TEST] ? 1 : 0, key = `${dt},${dt && d.f},${dt && d.w},${se && `${d.sf},${d.sr},${d.sm},${d.wm},${d.a},${d.b},${d.c}`}`; let id = this.dMap.get(key);
      if (id === undefined) { id = this.dMap.size; this.dMap.set(key, id); c[n++] = 5; c[n++] = id; c[n++] = dt; c[n++] = d.f; c[n++] = dt ? d.w : 0; c[n++] = se; c[n++] = d.sf; c[n++] = d.sr; c[n++] = d.sm; c[n++] = d.wm; c[n++] = d.a; c[n++] = d.b; c[n++] = d.c; }
      this.dId = id;
    }
    if (tp.nfOff >= 0) { const o = tp.nfOff >> 2; if (p.F[o] !== this.nf[0] || p.F[o + 1] !== this.nf[1]) { p.F[o] = this.nf[0]; p.F[o + 1] = this.nf[1]; p.dirty = true; } }
    if (p.dirty || p.fr !== this.frame) { if (this.off + tp.usize > HEAP) return; this.hu8.set(p.data, this.off); p.at = this.off; this.off += (tp.usize + 255) & ~255; p.dirty = false; p.fr = this.frame; }
    c[n++] = 2; c[n++] = p.id; c[n++] = v.id; c[n++] = this.bId; c[n++] = this.dId;
    c[n++] = (this.en[C.CULL_FACE] ? (s.cull === C.FRONT ? 1 : 2) : 0) | (s.ff === C.CW ? 4 : 0);
    const po = this.en[C.POLYGON_OFFSET_FILL]; c[n++] = po ? bits(s.po) : 0; c[n++] = po ? bits(s.pu) : 0;
    c[n++] = p.at; c[n++] = mode; c[n++] = count; c[n++] = itype; c[n++] = itype ? v.idx.id : 0; c[n++] = first; c[n++] = inst;
    const T = tp.tex; c[n++] = T.length;
    for (let i = 0; i < T.length; i++) {
      const ty = T[i].type, x = this.units[p.units[i]][ty === 'sampler3D' ? C.TEXTURE_3D : ty === 'samplerCube' ? C.TEXTURE_CUBE_MAP : ty === 'sampler2DArray' ? C.TEXTURE_2D_ARRAY : C.TEXTURE_2D];
      c[n++] = x ? x.id : 0; c[n++] = x ? (x.sk < 0 ? this._samp(x) : x.sk) : 0;
    }
    this.n = n; this.stats.draws++; if (mode === 4) this.stats.tris += (count / 3) * inst;
  }
}
