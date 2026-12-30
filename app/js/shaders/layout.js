// Where uniforms, textures and attributes live, and the list of active uniforms WebGL reports.
import { isPrecision, splitAtCommas } from './tokens.js';
import { parseVariable } from './parse.js';
import { SAMPLERS, TYPES, columnsOf, roundUp } from './types.js';

const evaluate = (0, eval);
const MIN_BYTES = 16;

// array sizes, which may name const ints
export class Constants {
  constructor(declarations) {
    this.values = {};
    for (const { type, name, init } of declarations)
      if (type === 'int' && init) {
        try {
          this.values[name] = this.number(init);
        } catch {} // not a plain number
      }
  }

  number(tokens) {
    return evaluate(tokens.map((t) => (t in this.values ? String(this.values[t]) : t)).join(' ')) | 0;
  }

  // 0: not an array
  length(sizeTokens) {
    return sizeTokens ? this.number(sizeTokens) : 0;
  }
}

function fieldsOf(struct) {
  const fields = [];
  let statement = [];
  for (const token of struct.body) {
    if (token !== ';') {
      statement.push(token);
      continue;
    }
    const [type, ...names] = statement.filter((t) => !isPrecision(t));
    for (const part of splitAtCommas(names)) fields.push({ type, ...parseVariable(part) });
    statement = [];
  }
  return fields;
}

export class UniformLayout {
  constructor(structs, constants) {
    this.structs = structs;
    this.constants = constants;
    this.members = []; // of the uniform struct, with n (array length) and off (place in bytes)
    this.tex = [];
    this.active = [];
    this.bytes = 0;
  }

  struct(type) {
    const struct = this.structs.get(type);
    if (!struct) throw new Error('unknown type ' + type);
    return struct;
  }

  size(type) {
    if (TYPES[type]) return TYPES[type];
    let bytes = 0, align = 4;
    for (const field of fieldsOf(this.struct(type))) {
      align = Math.max(align, this.size(field.type).align);
      bytes = this.place(field, bytes).end;
    }
    return { bytes: roundUp(bytes, align), align };
  }

  place({ type, arr }, from) {
    const { bytes, align } = this.size(type), n = this.constants.length(arr);
    const off = roundUp(from, align), stride = roundUp(bytes, align);
    return { off, n, stride, end: off + (n ? stride * n : bytes) };
  }

  add(uniform) {
    if (SAMPLERS[uniform.type]) {
      this.addTexture(uniform);
      return;
    }
    const { off, n, stride, end } = this.place(uniform, this.bytes);
    this.members.push({ ...uniform, n, off });
    this.addActive(uniform.type, off, uniform.name, n, stride);
    this.bytes = end;
  }

  addTexture({ name, type, arr }) {
    const n = this.constants.length(arr), slot = this.tex.length, size = n || 1;
    for (let i = 0; i < size; i++) this.tex.push({ name, type, i, n });
    this.active.push({ name: name + (n ? '[0]' : ''), type: SAMPLERS[type].gl, size, slot, t: type });
  }

  addActive(type, off, name, n, stride) {
    if (TYPES[type]) {
      this.active.push({ name: name + (n ? '[0]' : ''), type: TYPES[type].gl, size: n || 1, off, t: type, stride });
      return;
    }
    for (let i = 0; i < (n || 1); i++) {
      let from = off + i * stride;
      for (const field of fieldsOf(this.struct(type))) {
        const at = this.place(field, from);
        this.addActive(field.type, at.off, `${name}${n ? `[${i}]` : ''}.${field.name}`, at.n, at.stride);
        from = at.end;
      }
    }
  }

  // a member the game does not know about; returns its place
  addHidden(name, type) {
    const { off, end } = this.place({ type }, this.bytes);
    this.members.push({ type, name, n: 0, off });
    this.bytes = end;
    return off;
  }

  get usize() {
    return roundUp(Math.max(this.bytes, MIN_BYTES), MIN_BYTES);
  }
}

const range = (n) => [...Array(n).keys()];

// the attributes with a wish (bound by name, or layout in the shader) first, the others in the free places
export function attributeLayout(ins, places) {
  const taken = new Set(), locations = new Map();
  const take = (attribute, loc) => {
    locations.set(attribute, loc);
    for (const i of range(columnsOf(attribute.type) || 1)) taken.add(loc + i);
  };
  const wish = (attribute) => places[attribute.name] ?? attribute.loc;
  for (const attribute of ins) if (wish(attribute) != null) take(attribute, wish(attribute));
  for (const attribute of ins) {
    if (locations.has(attribute)) continue;
    let loc = 0;
    while (range(columnsOf(attribute.type) || 1).some((i) => taken.has(loc + i))) loc++;
    take(attribute, loc);
  }
  return ins.map((attribute) => {
    const { name, type } = attribute;
    return { name, type: TYPES[type].gl, loc: locations.get(attribute), n: columnsOf(type) || 1, t: type };
  });
}
