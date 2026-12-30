// GLSL function bodies and expressions to Metal, token by token.
import { closingPlace, isName, isPrecision, splitAtCommas } from './tokens.js';
import { TYPES, metalType } from './types.js';

const CONSTRUCTORS = Object.fromEntries(
  Object.entries({ vec: 'mk', ivec: 'mki', uvec: 'mku', bvec: 'mkb', mat: 'mkm' })
    .flatMap(([glsl, metal]) => [2, 3, 4].map((n) => [glsl + n, metal + n]))
);
const FUNCTIONS = {
  inversesqrt: 'rsqrt',
  dFdx: 'dfdx',
  dFdy: 'dfdy',
  floatBitsToInt: 'as_type<int>',
  floatBitsToUint: 'as_type<uint>',
  uintBitsToFloat: 'as_type<float>',
  intBitsToFloat: 'as_type<float>',
  texture: 'tex_',
  textureLod: 'texLod_',
  texelFetch: 'texFetch_',
  textureSize: 'texSize_',
  textureGrad: 'texGrad_',
  lessThan: 'lt_',
  lessThanEqual: 'le_',
  greaterThan: 'gt_',
  greaterThanEqual: 'ge_',
  equal: 'eq_',
  notEqual: 'ne_',
  ...Object.fromEntries(
    ['mod', 'atan', 'not', 'mix', 'inverse', 'radians', 'degrees', 'min', 'max', 'clamp', 'step', 'smoothstep', 'pow']
      .map((name) => [name, name + '_'])
  )
};
const RESERVED = new Set(
  ('half sample fragment vertex kernel constant device thread threadgroup sampler texture char short long ushort uchar '
    + 'ulong double signed unsigned auto new delete class this operator template typename namespace using public private '
    + 'protected virtual register static goto and or not xor half2 half3 half4 depth2d array visible metal as_type '
    + 'ray_data object_data asm union enum extern inline friend sizeof try catch throw explicit export mutable volatile '
    + 'bitand bitor compl').split(' ')
);

export const safeName = (name) => (RESERVED.has(name) ? name + '_' : name);

const isVectorType = (token) => /^[biu]?vec[234]$/.test(token);
const isArrayItemType = (token) => token === 'float' || token === 'int' || metalType(token) !== token;

export class Rewriter {
  // structNames: a struct's constructor needs braces in Metal
  constructor(structNames, isVertexShader) {
    this.structNames = structNames;
    this.functions = isVertexShader ? { ...FUNCTIONS, texture: 'texV_' } : FUNCTIONS;
  }

  text(tokens) {
    return this.rewrite(tokens).join(' ');
  }

  rewrite(tokens) {
    const out = [];
    for (let i = 0; i < tokens.length; i++) i = this.token(tokens, i, out);
    return out;
  }

  // writes the token at i, or a whole construct that starts there; returns the last place it used
  token(tokens, i, out) {
    const token = tokens[i];
    if (!isName(token)) return this.symbol(tokens, i, out);
    if (isPrecision(token)) return i;
    if (tokens[i - 1] === '.') {
      out.push(safeName(token));
      return i;
    }
    if (tokens[i + 1] === '(') {
      const name = CONSTRUCTORS[token] || this.functions[token];
      if (name) {
        out.push(name);
        return i;
      }
      if (this.structNames.has(token)) {
        out.push(token);
        return this.braces(tokens, i + 1, out);
      }
    }
    if (tokens[i + 1] === '[' && isArrayItemType(token)) {
      const sizeEnd = tokens.indexOf(']', i);
      if (tokens[sizeEnd + 1] === '(') return this.braces(tokens, sizeEnd + 1, out);
    }
    if (token === 'discard') out.push('discard_fragment', '(', ')');
    else {
      const metal = metalType(token);
      out.push(metal === token ? safeName(token) : metal);
    }
    return i;
  }

  // (a, b) as { a, b }
  braces(tokens, open, out) {
    const close = closingPlace(tokens, open, '(', ')');
    out.push('{', ...this.rewrite(tokens.slice(open + 1, close)), '}');
    return close;
  }

  // v == vec3(…): Metal compares each part, GLSL the whole
  symbol(tokens, i, out) {
    const token = tokens[i];
    const comparesVectors = (token === '==' || token === '!=') && isVectorType(tokens[i + 1]) && tokens[i + 2] === '(';
    if (!comparesVectors) {
      out.push(token);
      return i;
    }
    let left = out.length;
    while (left > 0 && (isName(out[left - 1]) || out[left - 1] === '.')) left--;
    out.splice(left, 0, token === '!=' ? 'any' : 'all', '(');
    const end = closingPlace(tokens, i + 2, '(', ')');
    out.push(token, ...this.rewrite(tokens.slice(i + 1, end + 1)), ')');
    return end;
  }

  parameters(tokens) {
    if (!tokens.length || (tokens.length === 1 && tokens[0] === 'void')) return '';
    return splitAtCommas(tokens).map((parameter) => this.parameter(parameter)).join(', ');
  }

  parameter(tokens) {
    const isReference = tokens.includes('inout') || tokens.includes('out');
    const constant = tokens.includes('const') ? 'const ' : '';
    const bare = tokens.filter((t) => !['inout', 'out', 'in', 'const'].includes(t) && !isPrecision(t));
    const [type, name = '', ...size] = this.rewrite(bare);
    if (size.length) return `${constant}thread ${type} (&${name})${size.join('')}`;
    return isReference ? `thread ${type}& ${name}` : `${constant}${type} ${name}`;
  }
}

export const isPlainNumber = ({ type, arr, init }) =>
  TYPES[type]?.bytes === 4 && !arr && !init.includes('(');
