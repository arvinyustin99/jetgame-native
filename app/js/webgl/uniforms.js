// uniform…() calls: written into the program's own memory, copied to the GPU at the next draw.
// A location l has: p program, o place in 4-byte words, s words between array items, n items, slot texture slot.

export const uniformMethods = {
  uniform1i(l, v) {
    if (!l) return;
    const p = l.p;
    if (l.slot !== undefined) {
      p.units[l.slot] = v;
      return;
    }
    p.I[l.o] = v;
    p.dirty = true;
  },

  uniform1iv(l, v) {
    if (!l) return;
    const p = l.p;
    if (l.slot !== undefined) {
      for (let i = 0; i < v.length; i++) p.units[l.slot + i] = v[i];
      return;
    }
    for (let i = 0; i < v.length; i++) p.I[l.o + i * (l.s || 1)] = v[i];
    p.dirty = true;
  },

  uniform1f(l, a) {
    if (!l) return;
    l.p.F[l.o] = a;
    l.p.dirty = true;
  },

  uniform2f(l, a, b) {
    if (!l) return;
    const F = l.p.F, o = l.o;
    F[o] = a;
    F[o + 1] = b;
    l.p.dirty = true;
  },

  uniform3f(l, a, b, c) {
    if (!l) return;
    const F = l.p.F, o = l.o;
    F[o] = a;
    F[o + 1] = b;
    F[o + 2] = c;
    l.p.dirty = true;
  },

  uniform4f(l, a, b, c, d) {
    if (!l) return;
    const F = l.p.F, o = l.o;
    F[o] = a;
    F[o + 1] = b;
    F[o + 2] = c;
    F[o + 3] = d;
    l.p.dirty = true;
  },

  uniform2i(l, a, b) {
    const F = l.p.I, o = l.o;
    F[o] = a;
    F[o + 1] = b;
    l.p.dirty = true;
  },

  uniform3i(l, a, b, c) {
    const F = l.p.I, o = l.o;
    F[o] = a;
    F[o + 1] = b;
    F[o + 2] = c;
    l.p.dirty = true;
  },

  uniform4i(l, a, b, c, d) {
    const F = l.p.I, o = l.o;
    F[o] = a;
    F[o + 1] = b;
    F[o + 2] = c;
    F[o + 3] = d;
    l.p.dirty = true;
  },

  uniform1ui(l, a) {
    l.p.U[l.o] = a;
    l.p.dirty = true;
  },

  setMany(l, v, k, A) {
    if (!l) return;
    const o = l.o, s = l.s || k, n = Math.min(l.n, v.length / k);
    for (let i = 0; i < n; i++)
      for (let j = 0; j < k; j++) A[o + i * s + j] = v[i * k + j];
    l.p.dirty = true;
  },

  uniform1fv(l, v) {
    if (l) this.setMany(l, v, 1, l.p.F);
  },

  uniform2fv(l, v) {
    if (l) this.setMany(l, v, 2, l.p.F);
  },

  uniform3fv(l, v) {
    if (l) this.setMany(l, v, 3, l.p.F);
  },

  uniform4fv(l, v) {
    if (l) this.setMany(l, v, 4, l.p.F);
  },

  uniform2iv(l, v) {
    if (l) this.setMany(l, v, 2, l.p.I);
  },

  uniform3iv(l, v) {
    if (l) this.setMany(l, v, 3, l.p.I);
  },

  uniform4iv(l, v) {
    if (l) this.setMany(l, v, 4, l.p.I);
  },

  uniform1uiv(l, v) {
    if (l) this.setMany(l, v, 1, l.p.U);
  },

  uniform2uiv(l, v) {
    if (l) this.setMany(l, v, 2, l.p.U);
  },

  uniform3uiv(l, v) {
    if (l) this.setMany(l, v, 3, l.p.U);
  },

  uniform4uiv(l, v) {
    if (l) this.setMany(l, v, 4, l.p.U);
  },

  uniformMatrix2fv(l, t, v) {
    if (l) this.setMany(l, v, 4, l.p.F);
  },

  uniformMatrix3fv(l, t, v) {
    if (!l) return;
    const F = l.p.F, n = Math.min(l.n, v.length / 9);
    for (let i = 0; i < n; i++) {
      const o = l.o + i * 12, q = i * 9;
      F[o] = v[q];
      F[o + 1] = v[q + 1];
      F[o + 2] = v[q + 2];
      F[o + 4] = v[q + 3];
      F[o + 5] = v[q + 4];
      F[o + 6] = v[q + 5];
      F[o + 8] = v[q + 6];
      F[o + 9] = v[q + 7];
      F[o + 10] = v[q + 8];
    }
    l.p.dirty = true;
  },

  uniformMatrix4fv(l, t, v) {
    if (!l) return;
    if (v.length === 16) l.p.F.set(v, l.o);
    else this.setMany(l, v, 16, l.p.F);
    l.p.dirty = true;
  }
};
