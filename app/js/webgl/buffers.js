// Buffers and vertex arrays.
import { C } from './constants.js';
import { newId } from './commands.js';

const native = globalThis.__native;

export const newVertexArray = () => ({ id: newId(), attributes: [], indices: null, changed: true });

const newAttribute = () => ({
  on: false,
  buffer: null,
  size: 4,
  type: C.FLOAT,
  normalized: 0,
  integer: 0,
  stride: 0,
  offset: 0,
  divisor: 0
});

export const bufferMethods = {
  createBuffer() {
    return { id: newId() };
  },

  deleteBuffer(buffer) {
    if (buffer) this.afterFrame(() => native.bufDel(buffer.id));
  },

  bindBuffer(target, buffer) {
    if (target === C.ELEMENT_ARRAY_BUFFER) this.vertexArray.indices = buffer;
    else this.buffers[target] = buffer;
  },

  boundBuffer(target) {
    return target === C.ELEMENT_ARRAY_BUFFER ? this.vertexArray.indices : this.buffers[target];
  },

  bufferData(target, data) {
    native.bufData(this.boundBuffer(target).id, data);
  },

  bufferSubData(target, offset, data, sourceOffset = 0, length = 0) {
    const itemBytes = data.BYTES_PER_ELEMENT || 1, start = sourceOffset * itemBytes;
    const bytes = length ? length * itemBytes : data.byteLength - start;
    native.bufSub(this.boundBuffer(target).id, offset, data, start, bytes);
  },

  createVertexArray() {
    return newVertexArray();
  },

  bindVertexArray(vertexArray) {
    this.vertexArray = vertexArray || this.defaultVertexArray;
  },

  deleteVertexArray(vertexArray) {
    if (vertexArray) this.afterFrame(() => native.vaoDel(vertexArray.id));
  },

  changeAttribute(index, values) {
    const { vertexArray } = this;
    Object.assign(vertexArray.attributes[index] ||= newAttribute(), values);
    vertexArray.changed = true;
  },

  enableVertexAttribArray(index) {
    if (!this.vertexArray.attributes[index]?.on) this.changeAttribute(index, { on: true });
  },

  disableVertexAttribArray(index) {
    if (this.vertexArray.attributes[index]?.on) this.changeAttribute(index, { on: false });
  },

  vertexAttribPointer(index, size, type, normalized, stride, offset) {
    const buffer = this.buffers[C.ARRAY_BUFFER];
    this.changeAttribute(index, { buffer, size, type, normalized: normalized ? 1 : 0, integer: 0, stride, offset });
  },

  vertexAttribIPointer(index, size, type, stride, offset) {
    const buffer = this.buffers[C.ARRAY_BUFFER];
    this.changeAttribute(index, { buffer, size, type, normalized: 0, integer: 1, stride, offset });
  },

  vertexAttribDivisor(index, divisor) {
    if ((this.vertexArray.attributes[index]?.divisor ?? 0) !== divisor) this.changeAttribute(index, { divisor });
  }
};
