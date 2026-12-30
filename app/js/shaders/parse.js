// Tokens to top-level declarations, and which of them main() needs.
import { closingPlace, isClosing, isName, isOpening, isPrecision, splitAtCommas } from './tokens.js';

const QUALIFIERS = new Set(['uniform', 'in', 'out', 'flat', 'const', 'varying', 'attribute']);

// name[size] = value
export function parseVariable(tokens) {
  const equals = tokens.indexOf('='), declared = equals < 0 ? tokens : tokens.slice(0, equals);
  return {
    name: declared[0],
    arr: declared[1] === '[' ? declared.slice(2, declared.lastIndexOf(']')) : null,
    init: equals < 0 ? null : tokens.slice(equals + 1)
  };
}

function endOfStatement(tokens, from) {
  let depth = 0;
  for (let i = from; i < tokens.length; i++) {
    if (isOpening(tokens[i])) depth++;
    else if (isClosing(tokens[i])) depth--;
    else if (tokens[i] === ';' && !depth) return i;
  }
  return tokens.length;
}

class Parser {
  constructor(tokens) {
    this.tokens = tokens;
    this.i = 0;
    this.shader = { structs: [], uniforms: [], ins: [], outs: [], globals: [], consts: [], funcs: [] };
  }

  parse() {
    while (this.i < this.tokens.length) this.declaration();
    return this.shader;
  }

  declaration() {
    const { tokens } = this, token = tokens[this.i];
    if (token === ';') this.i++;
    else if (token === 'precision') this.i = tokens.indexOf(';', this.i) + 1;
    else if (token === 'struct') this.struct();
    else this.functionOrVariables();
  }

  struct() {
    const { tokens, i } = this, open = tokens.indexOf('{', i), close = closingPlace(tokens, open, '{', '}');
    this.shader.structs.push({ name: tokens[i + 1], body: tokens.slice(open + 1, close) });
    this.i = close + 1;
  }

  // layout(location = 2) -> 2
  location() {
    const { tokens, i } = this;
    if (tokens[i] !== 'layout') return null;
    const close = closingPlace(tokens, i + 1, '(', ')'), at = tokens.indexOf('location', i);
    this.i = close + 1;
    return at >= 0 && at < close ? +tokens[at + 2] : null;
  }

  qualifiers() {
    const found = new Set();
    for (; isPrecision(this.tokens[this.i]) || QUALIFIERS.has(this.tokens[this.i]); this.i++)
      found.add(this.tokens[this.i]);
    return found;
  }

  functionOrVariables() {
    const { tokens } = this, loc = this.location(), qualifiers = this.qualifiers();
    if (tokens[this.i] === 'precision') return;
    const type = tokens[this.i++];
    while (isPrecision(tokens[this.i])) this.i++;
    if (tokens[this.i + 1] === '(' && !qualifiers.has('uniform')) this.function(type);
    else this.variables(type, loc, qualifiers);
  }

  function(type) {
    const { tokens, i } = this, name = tokens[i], paramsEnd = closingPlace(tokens, i + 1, '(', ')');
    if (tokens[paramsEnd + 1] === ';') {
      this.i = paramsEnd + 2;
      return;
    }
    const bodyEnd = closingPlace(tokens, paramsEnd + 1, '{', '}');
    const params = tokens.slice(i + 2, paramsEnd), body = tokens.slice(paramsEnd + 1, bodyEnd + 1);
    this.shader.funcs.push({ type, name, params, body });
    this.i = bodyEnd + 1;
  }

  variables(type, loc, qualifiers) {
    const end = endOfStatement(this.tokens, this.i), list = this.listFor(qualifiers);
    for (const part of splitAtCommas(this.tokens.slice(this.i, end)))
      list.push({ type, ...parseVariable(part), loc, flat: qualifiers.has('flat') });
    this.i = end + 1;
  }

  listFor(qualifiers) {
    const { uniforms, ins, outs, consts, globals } = this.shader;
    if (qualifiers.has('uniform')) return uniforms;
    if (qualifiers.has('in') || qualifiers.has('attribute')) return ins;
    if (qualifiers.has('out') || qualifiers.has('varying')) return outs;
    return qualifiers.has('const') ? consts : globals;
  }
}

function namesUsedByMain(shader) {
  const used = new Set(['main']), queue = ['main'];
  const see = (tokens) => {
    for (const token of tokens || [])
      if (isName(token) && !used.has(token)) {
        used.add(token);
        queue.push(token);
      }
  };
  const variables = new Map([...shader.consts, ...shader.globals].map((v) => [v.name, v]));
  while (queue.length) {
    const name = queue.pop(), variable = variables.get(name);
    for (const f of shader.funcs)
      if (f.name === name) {
        see(f.params);
        see(f.body);
      }
    see(variable?.init);
    see(variable?.arr);
  }
  for (const { arr } of [...shader.uniforms, ...shader.ins]) see(arr);
  return used;
}

export function parse(tokens) {
  const shader = new Parser(tokens).parse(), used = namesUsedByMain(shader);
  for (const list of ['funcs', 'consts', 'globals', 'uniforms'])
    shader[list] = shader[list].filter(({ name }) => used.has(name));
  return { ...shader, used };
}
