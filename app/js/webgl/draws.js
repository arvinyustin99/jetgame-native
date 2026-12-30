// Draw calls: what changed since the last one, then the draw itself. This runs hundreds of times a frame.
import { C } from './constants.js';
import { COMMAND, MAX_NUMBERS, ROOM_FOR_A_DRAW, bits } from './commands.js';
import { samplerKey } from './textures.js';

const { heapBytes } = globalThis.__native;
const UNIFORM_ALIGNMENT = 256;
const SAMPLER_TARGETS = {
  sampler3D: C.TEXTURE_3D,
  samplerCube: C.TEXTURE_CUBE_MAP,
  sampler2DArray: C.TEXTURE_2D_ARRAY
};
const targetOf = (samplerType) => SAMPLER_TARGETS[samplerType] || C.TEXTURE_2D;

export const drawMethods = {
  drawArrays(mode, first, count) {
    this.draw(mode, count, 0, first, 1);
  },

  drawElements(mode, count, indexType, offset) {
    this.draw(mode, count, indexType, offset, 1);
  },

  drawArraysInstanced(mode, first, count, instances) {
    this.draw(mode, count, 0, first, instances);
  },

  drawElementsInstanced(mode, count, indexType, offset, instances) {
    this.draw(mode, count, indexType, offset, instances);
  },

  put(...numbers) {
    for (let i = 0; i < numbers.length; i++) this.list[this.length++] = numbers[i];
  },

  putVertexArray() {
    const { vertexArray } = this;
    this.put(COMMAND.vertexArray, vertexArray.id);
    const countAt = this.length++;
    let count = 0;
    vertexArray.attributes.forEach((a, index) => {
      if (!a.on || !a.buffer) return;
      count++;
      const flags = a.normalized | (a.integer << 1);
      this.put(index, a.buffer.id, a.size, a.type, flags, a.stride, a.offset, a.divisor);
    });
    this.list[countAt] = count;
    vertexArray.changed = false;
  },

  // the number of a state; put(id) is called when it is new
  idOf(ids, key, put) {
    let id = ids.get(key);
    if (id === undefined) {
      id = ids.size;
      ids.set(key, id);
      put(id);
    }
    return id;
  },

  updateBlendId() {
    const on = this.enabled[C.BLEND] ? 1 : 0, b = this.blend;
    const numbers = [
      on, b.colorEquation, b.alphaEquation, b.colorSource, b.colorTarget, b.alphaSource, b.alphaTarget, b.mask
    ];
    const key = on ? numbers.join() : '0' + b.mask;
    this.blendId = this.idOf(this.blendIds, key, (id) => this.put(COMMAND.blend, id, ...numbers));
  },

  updateDepthStencilId() {
    const depthOn = this.enabled[C.DEPTH_TEST] ? 1 : 0, stencilOn = this.enabled[C.STENCIL_TEST] ? 1 : 0;
    const { depth, stencil: s } = this;
    const depthNumbers = [depthOn, depth.test, depthOn ? depth.write : 0];
    const stencilNumbers = [s.test, s.reference, s.readMask, s.writeMask, s.fail, s.depthFail, s.pass];
    const key = `${depthOn ? depthNumbers : 0};${stencilOn ? stencilNumbers : 0}`;
    this.depthStencilId = this.idOf(this.depthStencilIds, key, (id) =>
      this.put(COMMAND.depthStencil, id, ...depthNumbers, stencilOn, ...stencilNumbers));
  },

  // false: this frame has no room left
  copyUniforms(program) {
    const { nfOff: depthsAt, usize: size } = program.shader, [near, far] = this.cameraDepths;
    if (depthsAt >= 0) {
      const at = depthsAt >> 2;
      if (program.F[at] !== near || program.F[at + 1] !== far) {
        program.F[at] = near;
        program.F[at + 1] = far;
        program.dirty = true;
      }
    }
    if (!program.dirty && program.copiedInFrame === this.frame) return true;
    if (this.uniformBytes + size > heapBytes) return false;
    this.uniformMemory.set(program.data, this.uniformBytes);
    program.uniformsAt = this.uniformBytes;
    this.uniformBytes += (size + UNIFORM_ALIGNMENT - 1) & -UNIFORM_ALIGNMENT;
    program.dirty = false;
    program.copiedInFrame = this.frame;
    return true;
  },

  faceFlags() {
    const { cull, front } = this.faces;
    const culled = this.enabled[C.CULL_FACE] ? (cull === C.FRONT ? 1 : 2) : 0;
    return culled | (front === C.CW ? 4 : 0);
  },

  draw(mode, count, indexType, first, instances) {
    if (!count || !instances) return;
    if (this.waitingClear || this.passFor !== this.framebuffer) this.beginPass();
    if (this.length > MAX_NUMBERS - ROOM_FOR_A_DRAW) return;
    const { program, vertexArray, list } = this;
    if (vertexArray.changed) this.putVertexArray();
    if (this.viewportChanged) {
      this.put(COMMAND.viewport, ...this.viewportRect);
      this.viewportChanged = false;
    }
    if (this.blendId < 0) this.updateBlendId();
    if (this.depthStencilId < 0) this.updateDepthStencilId();
    if (!this.copyUniforms(program)) return;

    const offset = this.enabled[C.POLYGON_OFFSET_FILL] ? this.offset : null, textures = program.shader.tex;
    let n = this.length;
    list[n++] = COMMAND.draw;
    list[n++] = program.id;
    list[n++] = vertexArray.id;
    list[n++] = this.blendId;
    list[n++] = this.depthStencilId;
    list[n++] = this.faceFlags();
    list[n++] = offset ? bits(offset.factor) : 0;
    list[n++] = offset ? bits(offset.units) : 0;
    list[n++] = program.uniformsAt;
    list[n++] = mode;
    list[n++] = count;
    list[n++] = indexType;
    list[n++] = indexType ? vertexArray.indices.id : 0;
    list[n++] = first;
    list[n++] = instances;
    list[n++] = textures.length;
    for (let i = 0; i < textures.length; i++) {
      const tex = this.units[program.units[i]][targetOf(textures[i].type)];
      list[n++] = tex ? tex.id : 0;
      list[n++] = tex ? (tex.samplerKey < 0 ? samplerKey(tex) : tex.samplerKey) : 0;
    }
    this.length = n;
    this.stats.draws++;
    if (mode === C.TRIANGLES) this.stats.tris += (count / 3) * instances;
  }
};
