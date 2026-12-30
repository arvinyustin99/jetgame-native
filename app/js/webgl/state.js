// Drawing state. Each different blend state and depth/stencil state gets a number the first time it is used (draws.js);
// -1 means the number has to be looked up again.
import { C } from './constants.js';

const byte = (v) => v & 255;

export const newState = () => ({
  enabled: {},
  clearValues: { color: [0, 0, 0, 0], depth: 1, stencil: 0 },
  faces: { cull: C.BACK, front: C.CCW },
  offset: { factor: 0, units: 0 },
  viewportRect: [0, 0, 1, 1],
  viewportChanged: false,
  blend: {
    colorEquation: C.FUNC_ADD,
    alphaEquation: C.FUNC_ADD,
    colorSource: C.ONE,
    colorTarget: C.ZERO,
    alphaSource: C.ONE,
    alphaTarget: C.ZERO,
    mask: 15
  },
  blendId: -1,
  blendIds: new Map(),
  depth: { test: C.LESS, write: 1 },
  stencil: { test: C.ALWAYS, reference: 0, readMask: 255, writeMask: 255, fail: C.KEEP, depthFail: C.KEEP, pass: C.KEEP },
  depthStencilId: -1,
  depthStencilIds: new Map()
});

export const stateMethods = {
  setEnabled(what, on) {
    this.enabled[what] = on;
    if (what === C.BLEND) this.blendId = -1;
    if (what === C.DEPTH_TEST || what === C.STENCIL_TEST) this.depthStencilId = -1;
  },

  enable(what) {
    this.setEnabled(what, true);
  },

  disable(what) {
    this.setEnabled(what, false);
  },

  blendEquation(equation) {
    this.blendEquationSeparate(equation, equation);
  },

  blendEquationSeparate(color, alpha) {
    this.blend.colorEquation = color;
    this.blend.alphaEquation = alpha;
    this.blendId = -1;
  },

  blendFunc(source, target) {
    this.blendFuncSeparate(source, target, source, target);
  },

  blendFuncSeparate(colorSource, colorTarget, alphaSource, alphaTarget) {
    const { blend } = this;
    blend.colorSource = colorSource;
    blend.colorTarget = colorTarget;
    blend.alphaSource = alphaSource;
    blend.alphaTarget = alphaTarget;
    this.blendId = -1;
  },

  colorMask(r, g, b, a) {
    this.blend.mask = (r ? 1 : 0) | (g ? 2 : 0) | (b ? 4 : 0) | (a ? 8 : 0);
    this.blendId = -1;
  },

  depthFunc(test) {
    this.depth.test = test;
    this.depthStencilId = -1;
  },

  depthMask(write) {
    this.depth.write = write ? 1 : 0;
    this.depthStencilId = -1;
  },

  stencilFunc(test, reference, mask) {
    const { stencil } = this;
    stencil.test = test;
    stencil.reference = reference;
    stencil.readMask = byte(mask);
    this.depthStencilId = -1;
  },

  stencilOp(fail, depthFail, pass) {
    const { stencil } = this;
    stencil.fail = fail;
    stencil.depthFail = depthFail;
    stencil.pass = pass;
    this.depthStencilId = -1;
  },

  stencilMask(mask) {
    this.stencil.writeMask = byte(mask);
    this.depthStencilId = -1;
  },

  cullFace(face) {
    this.faces.cull = face;
  },

  frontFace(direction) {
    this.faces.front = direction;
  },

  polygonOffset(factor, units) {
    this.offset.factor = factor;
    this.offset.units = units;
  },

  clearColor(r, g, b, a) {
    this.clearValues.color = [r, g, b, a];
  },

  clearDepth(depth) {
    this.clearValues.depth = depth;
  },

  clearStencil(stencil) {
    this.clearValues.stencil = stencil;
  },

  viewport(x, y, w, h) {
    const rect = this.viewportRect;
    if (rect[0] === x && rect[1] === y && rect[2] === w && rect[3] === h) return;
    this.viewportRect = [x, y, w, h];
    this.viewportChanged = true;
  }
};
