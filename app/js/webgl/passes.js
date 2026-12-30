// Framebuffers. A Metal pass opens at the first draw into a framebuffer; clears wait for it.
import { C } from './constants.js';
import { COMMAND, bits, newId } from './commands.js';

const native = globalThis.__native;
const SCREEN = -1, NO_DEPTH = 0;

const unsupported = (name) => () => {
  throw new Error(name);
};

export const passMethods = {
  createFramebuffer() {
    return { id: newId(), colors: [], depth: null };
  },

  bindFramebuffer(target, framebuffer) {
    if (target === C.READ_FRAMEBUFFER || framebuffer === this.framebuffer) return;
    if (this.waitingClear) this.beginPass();
    this.framebuffer = framebuffer;
    this.passFor = undefined;
    this.viewportChanged = true;
  },

  framebufferTexture2D(target, attachment, textureTarget, tex, level) {
    const { framebuffer } = this;
    if (!framebuffer) return;
    if (attachment === C.DEPTH_ATTACHMENT || attachment === C.DEPTH_STENCIL_ATTACHMENT) framebuffer.depth = tex;
    else framebuffer.colors[attachment - C.COLOR_ATTACHMENT0] = { tex, level };
    this.passFor = undefined;
  },

  framebufferRenderbuffer(target, attachment, renderbufferTarget, renderbuffer) {
    if (!this.framebuffer) return;
    this.framebuffer.depth = renderbuffer;
    this.passFor = undefined;
  },

  createRenderbuffer() {
    return { id: newId() };
  },

  deleteRenderbuffer(renderbuffer) {
    if (renderbuffer) this.afterFrame(() => native.texDel(renderbuffer.id));
  },

  bindRenderbuffer(target, renderbuffer) {
    this.renderbuffer = renderbuffer;
  },

  renderbufferStorage(target, format, w, h) {
    native.texStorage(this.renderbuffer.id, 0, format, w, h, 1, 1);
  },

  checkFramebufferStatus() {
    return C.FRAMEBUFFER_COMPLETE;
  },

  clear(mask) {
    this.passFor = undefined;
    const waiting = (this.waitingClear ||= { mask: 0, color: null, depth: 0, stencil: 0 });
    waiting.mask |= mask;
    if (mask & C.COLOR_BUFFER_BIT) waiting.color = this.clearValues.color;
    if (mask & C.DEPTH_BUFFER_BIT) waiting.depth = this.clearValues.depth;
    if (mask & C.STENCIL_BUFFER_BIT) waiting.stencil = this.clearValues.stencil;
  },

  beginPass() {
    const { list, framebuffer, waitingClear } = this;
    let n = this.length;
    list[n++] = COMMAND.beginPass;
    list[n++] = framebuffer ? framebuffer.colors.length : 0;
    if (framebuffer)
      for (const { tex, level } of framebuffer.colors) {
        list[n++] = tex.id;
        list[n++] = level;
      }
    list[n++] = framebuffer ? framebuffer.depth?.id ?? NO_DEPTH : SCREEN;
    list[n++] = waitingClear ? waitingClear.mask : 0;
    for (const channel of waitingClear?.color || this.clearValues.color) list[n++] = bits(channel);
    list[n++] = bits(waitingClear ? waitingClear.depth : 0);
    list[n++] = waitingClear ? waitingClear.stencil : 0;
    this.length = n;
    this.waitingClear = null;
    this.passFor = framebuffer;
    this.viewportChanged = true;
  },

  framebufferTextureLayer: unsupported('framebufferTextureLayer'),
  renderbufferStorageMultisample: unsupported('multisampled target'),
  blitFramebuffer: unsupported('blitFramebuffer'),
  readPixels: unsupported('readPixels')
};
