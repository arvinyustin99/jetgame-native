// GLSL ES 3.00 (as three.js hands it to WebGL) -> Metal Shading Language.
// 1. a small C preprocessor, 2. split into top-level declarations, 3. each stage becomes a C++ struct whose members are the
// uniforms, varyings and globals and whose member functions are the GLSL functions, so bodies are taken over almost word for word.
const TOK = /\d+\.\d*(?:[eE][+-]?\d+)?[fF]?|\.\d+(?:[eE][+-]?\d+)?[fF]?|\d+[eE][+-]?\d+[fF]?|0[xX][0-9a-fA-F]+[uU]?|\d+[uUfF]?|[A-Za-z_]\w*|<<=|>>=|\+\+|--|<<|>>|<=|>=|==|!=|&&|\|\||\^\^|[-+*\/%&|^]=|[^\s]/g;
const ID = /^[A-Za-z_]/;
const tok = (s) => s.match(TOK) || [];

function expand(t, M, hide) {
  const out = [];
  for (let i = 0; i < t.length; i++) {
    const w = t[i], m = ID.test(w) && !(hide && hide.has(w)) ? M.get(w) : undefined;
    if (!m) { out.push(w); continue; }
    const h = new Set(hide); h.add(w);
    if (!m.args) { for (const q of expand(m.body, M, h)) out.push(q); continue; }
    if (t[i + 1] !== '(') { out.push(w); continue; }
    const args = [[]]; let d = 0, j = i + 1;
    for (; j < t.length; j++) {
      const c = t[j];
      if (c === '(' || c === '[' || c === '{') { if (d++) args[args.length - 1].push(c); } else if (c === ')' || c === ']' || c === '}') { if (--d === 0) break; args[args.length - 1].push(c); } else if (c === ',' && d === 1) args.push([]); else args[args.length - 1].push(c);
    }
    const ex = args.map((a) => expand(a, M, hide)), b = [];
    for (const q of m.body) { const k = m.args.indexOf(q); if (k >= 0) b.push(...(ex[k] || [])); else b.push(q); }
    for (const q of expand(b, M, h)) out.push(q);
    i = j;
  }
  return out;
}
function cond(s, M) {
  s = s.replace(/defined\s*\(\s*(\w+)\s*\)|defined\s+(\w+)/g, (_, a, b) => (M.has(a || b) ? ' 1 ' : ' 0 '));
  const t = expand(tok(s), M).map((w) => (ID.test(w) ? '0' : w.replace(/[uU]$/, '')));
  try { return !!(0, eval)('(' + (t.join(' ') || '0') + ')'); } catch (e) { throw new Error('#if ' + s + ': ' + e.message); }
}
export function preprocess(src) {
  src = src.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/\\\r?\n/g, ' ');
  const M = new Map([['GL_ES', { body: ['1'] }], ['__VERSION__', { body: ['300'] }], ['GL_FRAGMENT_PRECISION_HIGH', { body: ['1'] }]]);
  const st = [], out = []; let buf = [], on = true;
  const flush = () => { if (buf.length) { for (const q of expand(tok(buf.join('\n')), M)) out.push(q); buf = []; } };
  const upd = () => { on = st.every((s) => s.on); };
  for (let l of src.split('\n')) {
    const c = l.indexOf('//'); if (c >= 0) l = l.slice(0, c);
    const m = /^\s*#\s*(\w+)\s*(.*)$/.exec(l);
    if (!m) { if (on && l.trim()) buf.push(l); continue; }
    const [, k, r] = m;
    if (k === 'if' || k === 'ifdef' || k === 'ifndef') {
      let v = false; if (on) { flush(); v = k === 'if' ? cond(r, M) : M.has(r.trim().split(/\s/)[0]) === (k === 'ifdef'); }
      st.push({ on: v, done: v, live: on }); upd();
    } else if (k === 'elif') { const s = st[st.length - 1]; if (on) flush(); s.on = false; if (s.live && !s.done) { s.on = cond(r, M); s.done = s.on; } upd(); } else if (k === 'else') { const s = st[st.length - 1]; if (on) flush(); s.on = !s.done; s.done = true; upd(); } else if (k === 'endif') { if (on) flush(); st.pop(); upd(); } else if (on && k === 'define') {
      flush(); const d = /^(\w+)(\(([^)]*)\))?\s*(.*)$/.exec(r); if (d) M.set(d[1], { args: d[2] ? d[3].split(',').map((x) => x.trim()) : null, body: tok(d[4]) });
    } else if (on && k === 'undef') { flush(); M.delete(r.trim()); }
  }
  flush();
  return out;
}

const PREC = new Set(['highp', 'mediump', 'lowp', 'invariant', 'precise', 'smooth', 'centroid']);
const TYPES = { vec2: 'float2', vec3: 'float3', vec4: 'float4', ivec2: 'int2', ivec3: 'int3', ivec4: 'int4', uvec2: 'uint2', uvec3: 'uint3', uvec4: 'uint4', bvec2: 'bool2', bvec3: 'bool3', bvec4: 'bool4',
  mat2: 'float2x2', mat3: 'float3x3', mat4: 'float4x4', mat2x2: 'float2x2', mat3x3: 'float3x3', mat4x4: 'float4x4', sampler2D: 'tex2D', sampler3D: 'tex3D', samplerCube: 'texCube', sampler2DArray: 'tex2DA', sampler2DShadow: 'tex2DS' };
const MAKE = { vec2: 'mk2', vec3: 'mk3', vec4: 'mk4', ivec2: 'mki2', ivec3: 'mki3', ivec4: 'mki4', uvec2: 'mku2', uvec3: 'mku3', uvec4: 'mku4', bvec2: 'mkb2', bvec3: 'mkb3', bvec4: 'mkb4', mat2: 'mkm2', mat3: 'mkm3', mat4: 'mkm4' };
const FN = { mod: 'mod_', atan: 'atan_', inversesqrt: 'rsqrt', dFdx: 'dfdx', dFdy: 'dfdy', texture: 'tex_', textureLod: 'texLod_', texelFetch: 'texFetch_', textureSize: 'texSize_', textureGrad: 'texGrad_', not: 'not_', mix: 'mix_',
  lessThan: 'lt_', lessThanEqual: 'le_', greaterThan: 'gt_', greaterThanEqual: 'ge_', equal: 'eq_', notEqual: 'ne_', inverse: 'inverse_', radians: 'radians_', degrees: 'degrees_', floatBitsToInt: 'as_type<int>', floatBitsToUint: 'as_type<uint>', uintBitsToFloat: 'as_type<float>', intBitsToFloat: 'as_type<float>',
  min: 'min_', max: 'max_', clamp: 'clamp_', step: 'step_', smoothstep: 'smoothstep_', pow: 'pow_' };
const RES = new Set('half sample fragment vertex kernel constant device thread threadgroup sampler texture char short long ushort uchar ulong double signed unsigned auto new delete class this operator template typename namespace using public private protected virtual register static goto and or not xor half2 half3 half4 depth2d array visible metal as_type ray_data object_data asm union enum extern inline friend sizeof try catch throw explicit export mutable volatile bitand bitor compl'.split(' '));

function rewrite(t, vs) {
  const o = [];
  for (let i = 0; i < t.length; i++) {
    let w = t[i];
    if ((w === '!=' || w === '==') && /^[biu]?vec[234]$/.test(t[i + 1]) && t[i + 2] === '(') { let k = o.length - 1; while (k >= 0 && (ID.test(o[k]) || o[k] === '.')) k--; o.splice(k + 1, 0, w === '!=' ? 'any' : 'all', '('); const e = until(t, i + 2, '(', ')'); o.push(w, ...rewrite(t.slice(i + 1, e + 1), vs), ')'); i = e; continue; }
    if (!ID.test(w)) { o.push(w); continue; }
    if (PREC.has(w)) continue;
    const n = t[i + 1], dot = t[i - 1] === '.';
    if (n === '(' && !dot) {
      if (MAKE[w]) { o.push(MAKE[w]); continue; }
      if (w === 'texture' && vs) { o.push('texV_'); continue; }
      if (FN[w]) { o.push(FN[w]); continue; }
      if (SN.has(w)) { const e = until(t, i + 1, '(', ')'); o.push(w, '{', ...rewrite(t.slice(i + 2, e), vs), '}'); i = e; continue; } // struct constructor
    }
    if (n === '[' && (TYPES[w] || w === 'float' || w === 'int') && !dot) { // array constructor T[n](a, b) -> { a, b }
      let j = i + 1; while (t[j] !== ']') j++;
      if (t[j + 1] === '(') {
        let d = 0, k = j + 1; for (; k < t.length; k++) { if (t[k] === '(') d++; else if (t[k] === ')' && --d === 0) break; }
        o.push('{', ...rewrite(t.slice(j + 2, k), vs), '}'); i = k; continue;
      }
    }
    if (w === 'discard') { o.push('discard_fragment', '(', ')'); continue; }
    if (!dot && TYPES[w]) w = TYPES[w]; else if (RES.has(w)) w += '_';
    o.push(w);
  }
  return o;
}
let SN = new Set();
const until = (t, i, a, b) => { let d = 0; for (; i < t.length; i++) { if (t[i] === a) d++; else if (t[i] === b && --d === 0) return i; } throw new Error('unbalanced ' + a); };
const splitc = (t) => { const r = [[]]; let d = 0; for (const w of t) { if ('([{'.includes(w)) d++; if (')]}'.includes(w)) d--; if (w === ',' && !d) r.push([]); else r[r.length - 1].push(w); } return r; };

function parse(t) {
  const P = { structs: [], uniforms: [], ins: [], outs: [], globals: [], consts: [], funcs: [] };
  for (let i = 0; i < t.length;) {
    if (t[i] === ';') { i++; continue; }
    if (t[i] === 'precision') { while (t[i] !== ';') i++; i++; continue; }
    if (t[i] === 'struct') { const a = t.indexOf('{', i), b = until(t, a, '{', '}'); P.structs.push({ name: t[i + 1], body: t.slice(a + 1, b) }); i = b + 1; continue; }
    let loc = null, q = [];
    if (t[i] === 'layout') { const b = until(t, i + 1, '(', ')'); const k = t.indexOf('location', i); if (k >= 0 && k < b) loc = +t[k + 2]; i = b + 1; }
    while (PREC.has(t[i]) || ['uniform', 'in', 'out', 'flat', 'const', 'varying', 'attribute'].includes(t[i])) { if (!PREC.has(t[i])) q.push(t[i]); i++; }
    if (t[i] === 'precision') continue;
    const type = t[i]; i++;
    while (PREC.has(t[i])) i++;
    if (t[i + 1] === '(' && !q.includes('uniform')) { // function
      const name = t[i], pe = until(t, i + 1, '(', ')'), params = t.slice(i + 2, pe);
      if (t[pe + 1] === ';') { i = pe + 2; continue; }
      const be = until(t, pe + 1, '{', '}');
      P.funcs.push({ type, name, params, body: t.slice(pe + 1, be + 1) }); i = be + 1; continue;
    }
    let e = i, d = 0; for (; e < t.length; e++) { if ('([{'.includes(t[e])) d++; else if (')]}'.includes(t[e])) d--; else if (t[e] === ';' && !d) break; }
    for (const v of splitc(t.slice(i, e))) {
      const eq = v.indexOf('='), decl = eq < 0 ? v : v.slice(0, eq), init = eq < 0 ? null : v.slice(eq + 1), name = decl[0], arr = decl[1] === '[' ? decl.slice(2, decl.lastIndexOf(']')) : null;
      const r = { type, name, arr, init, loc, flat: q.includes('flat') };
      if (q.includes('uniform')) P.uniforms.push(r); else if (q.includes('in') || q.includes('attribute')) P.ins.push(r); else if (q.includes('out') || q.includes('varying')) P.outs.push(r); else if (q.includes('const')) P.consts.push(r); else P.globals.push(r);
    }
    i = e + 1;
  }
  return P;
}
// keep only what main() reaches
function prune(P) {
  const by = new Map(); for (const f of P.funcs) { if (!by.has(f.name)) by.set(f.name, []); by.get(f.name).push(f); }
  const vars = new Map([...P.consts, ...P.globals].map((g) => [g.name, g])), used = new Set(), q = ['main'];
  const see = (t) => { for (const w of t) if (ID.test(w) && !used.has(w)) { used.add(w); q.push(w); } };
  used.add('main');
  while (q.length) { const w = q.pop(); for (const f of by.get(w) || []) { see(f.params); see(f.body); } const g = vars.get(w); if (g) { if (g.init) see(g.init); if (g.arr) see(g.arr); } }
  for (const u of [...P.uniforms, ...P.ins]) if (u.arr) see(u.arr);
  while (q.length) q.pop();
  P.funcs = P.funcs.filter((f) => used.has(f.name)); P.consts = P.consts.filter((f) => used.has(f.name)); P.globals = P.globals.filter((f) => used.has(f.name));
  P.uniforms = P.uniforms.filter((f) => used.has(f.name)); P.used = used;
  return P;
}
const SZ = { float: [4, 4], int: [4, 4], uint: [4, 4], bool: [4, 4], vec2: [8, 8], vec3: [16, 16], vec4: [16, 16], ivec2: [8, 8], ivec3: [16, 16], ivec4: [16, 16], uvec2: [8, 8], uvec3: [16, 16], uvec4: [16, 16], bvec2: [8, 8], bvec3: [16, 16], bvec4: [16, 16], mat2: [16, 8], mat3: [48, 16], mat4: [64, 16] };
const GLT = { float: 0x1406, int: 0x1404, uint: 0x1405, bool: 0x8b56, vec2: 0x8b50, vec3: 0x8b51, vec4: 0x8b52, ivec2: 0x8b53, ivec3: 0x8b54, ivec4: 0x8b55, uvec2: 0x8dc6, uvec3: 0x8dc7, uvec4: 0x8dc8, bvec2: 0x8b57, bvec3: 0x8b58, bvec4: 0x8b59, mat2: 0x8b5a, mat3: 0x8b5b, mat4: 0x8b5c, sampler2D: 0x8b5e, sampler3D: 0x8b5f, samplerCube: 0x8b60, sampler2DArray: 0x8dc1, sampler2DShadow: 0x8b62 };
const up = (x, a) => Math.ceil(x / a) * a;
const TEXARG = { sampler2D: 'texture2d<float>', sampler3D: 'texture3d<float>', samplerCube: 'texturecube<float>', sampler2DArray: 'texture2d_array<float>', sampler2DShadow: 'depth2d<float>' };

export const PRELUDE = `#include <metal_stdlib>
using namespace metal;
struct tex2D { texture2d<float> t; sampler s; }; struct tex3D { texture3d<float> t; sampler s; }; struct texCube { texturecube<float> t; sampler s; }; struct tex2DA { texture2d_array<float> t; sampler s; }; struct tex2DS { depth2d<float> t; sampler s; };
#define I static inline __attribute__((always_inline))
I float4 tex_(tex2D x, float2 p) { return x.t.sample(x.s, p); } I float4 tex_(tex2D x, float2 p, float b) { return x.t.sample(x.s, p, bias(b)); }
I float4 tex_(tex3D x, float3 p) { return x.t.sample(x.s, p); } I float4 tex_(texCube x, float3 p) { return x.t.sample(x.s, p); } I float4 tex_(tex2DA x, float3 p) { return x.t.sample(x.s, p.xy, uint(p.z + 0.5)); }
I float tex_(tex2DS x, float3 p) { return x.t.sample_compare(x.s, p.xy, p.z); }
I float4 texLod_(tex2D x, float2 p, float l) { return x.t.sample(x.s, p, level(l)); } I float4 texLod_(tex3D x, float3 p, float l) { return x.t.sample(x.s, p, level(l)); } I float4 texLod_(texCube x, float3 p, float l) { return x.t.sample(x.s, p, level(l)); } I float4 texLod_(tex2DA x, float3 p, float l) { return x.t.sample(x.s, p.xy, uint(p.z + 0.5), level(l)); }
I float4 texV_(tex2D x, float2 p) { return texLod_(x, p, 0.0); } I float4 texV_(tex3D x, float3 p) { return texLod_(x, p, 0.0); } I float4 texV_(tex2DA x, float3 p) { return texLod_(x, p, 0.0); }
I float4 texFetch_(tex2D x, int2 p, int l) { return x.t.read(uint2(p), uint(l)); } I float4 texFetch_(tex2DA x, int3 p, int l) { return x.t.read(uint2(p.xy), uint(p.z), uint(l)); } I float4 texFetch_(tex3D x, int3 p, int l) { return x.t.read(uint3(p), uint(l)); }
I int2 texSize_(tex2D x, int l) { return int2(x.t.get_width(l), x.t.get_height(l)); } I int3 texSize_(tex2DA x, int l) { return int3(x.t.get_width(l), x.t.get_height(l), x.t.get_array_size()); }
I float4 texGrad_(tex2D x, float2 p, float2 a, float2 b) { return x.t.sample(x.s, p, gradient2d(a, b)); }
template<typename... A> I float2 mk2(A... a) { return float2(a...); } I float2 mk2(float3 a) { return a.xy; } I float2 mk2(float4 a) { return a.xy; } I float2 mk2(float2 a) { return a; }
template<typename... A> I float3 mk3(A... a) { return float3(a...); } I float3 mk3(float4 a) { return a.xyz; } I float3 mk3(float3 a) { return a; }
template<typename... A> I float4 mk4(A... a) { return float4(a...); } I float4 mk4(float4 a) { return a; }
template<typename... A> I int2 mki2(A... a) { return int2(a...); } I int2 mki2(float3 a) { return int2(a.xy); } I int2 mki2(float4 a) { return int2(a.xy); } I int2 mki2(int3 a) { return a.xy; }
template<typename... A> I int3 mki3(A... a) { return int3(a...); } template<typename... A> I int4 mki4(A... a) { return int4(a...); }
template<typename... A> I uint2 mku2(A... a) { return uint2(a...); } template<typename... A> I uint3 mku3(A... a) { return uint3(a...); } template<typename... A> I uint4 mku4(A... a) { return uint4(a...); }
template<typename... A> I bool2 mkb2(A... a) { return bool2(a...); } template<typename... A> I bool3 mkb3(A... a) { return bool3(a...); } template<typename... A> I bool4 mkb4(A... a) { return bool4(a...); }
template<typename... A> I float2x2 mkm2(A... a) { return float2x2(a...); } I float2x2 mkm2(float a) { return float2x2(float2(a, 0), float2(0, a)); }
template<typename... A> I float3x3 mkm3(A... a) { return float3x3(a...); } I float3x3 mkm3(float a) { return float3x3(float3(a, 0, 0), float3(0, a, 0), float3(0, 0, a)); } I float3x3 mkm3(float4x4 m) { return float3x3(m[0].xyz, m[1].xyz, m[2].xyz); }
template<typename... A> I float4x4 mkm4(A... a) { return float4x4(a...); } I float4x4 mkm4(float a) { return float4x4(float4(a, 0, 0, 0), float4(0, a, 0, 0), float4(0, 0, a, 0), float4(0, 0, 0, a)); } I float4x4 mkm4(float3x3 m) { return float4x4(float4(m[0], 0), float4(m[1], 0), float4(m[2], 0), float4(0, 0, 0, 1)); }
template<typename T> I T mod_(T a, T b) { return a - b * floor(a / b); } I float2 mod_(float2 a, float b) { return a - b * floor(a / b); } I float3 mod_(float3 a, float b) { return a - b * floor(a / b); } I float4 mod_(float4 a, float b) { return a - b * floor(a / b); }
template<typename T> I T atan_(T a) { return atan(a); } template<typename T> I T atan_(T a, T b) { return atan2(a, b); }
#define V1(F) I float F##_(float a, float b) { return F(a, b); } I float2 F##_(float2 a, float2 b) { return F(a, b); } I float3 F##_(float3 a, float3 b) { return F(a, b); } I float4 F##_(float4 a, float4 b) { return F(a, b); }
#define V2(F) I float2 F##_(float2 a, float b) { return F(a, float2(b)); } I float3 F##_(float3 a, float b) { return F(a, float3(b)); } I float4 F##_(float4 a, float b) { return F(a, float4(b)); }
#define VI(F) I int F##_(int a, int b) { return F(a, b); } I uint F##_(uint a, uint b) { return F(a, b); } I int2 F##_(int2 a, int2 b) { return F(a, b); }
V1(min) V2(min) VI(min) V1(max) V2(max) VI(max) V1(pow) V1(step)
I float2 step_(float a, float2 b) { return step(float2(a), b); } I float3 step_(float a, float3 b) { return step(float3(a), b); } I float4 step_(float a, float4 b) { return step(float4(a), b); }
#define C1(T) I T clamp_(T x, T a, T b) { return clamp(x, a, b); } 
#define C2(T) I T clamp_(T x, float a, float b) { return clamp(x, T(a), T(b)); } I T smoothstep_(T a, T b, T x) { return smoothstep(a, b, x); } I T smoothstep_(float a, float b, T x) { return smoothstep(T(a), T(b), x); } I T mix_(T a, T b, T k) { return mix(a, b, k); } I T mix_(T a, T b, float k) { return mix(a, b, T(k)); }
C1(float) C1(float2) C1(float3) C1(float4) C1(int) C1(uint) C1(int2) C2(float2) C2(float3) C2(float4)
I int2 clamp_(int2 x, int a, int b) { return clamp(x, int2(a), int2(b)); }
I float smoothstep_(float a, float b, float x) { return smoothstep(a, b, x); } I float mix_(float a, float b, float k) { return mix(a, b, k); }
I float mix_(float a, float b, bool k) { return k ? b : a; } I float2 mix_(float2 a, float2 b, bool2 k) { return select(a, b, k); } I float3 mix_(float3 a, float3 b, bool3 k) { return select(a, b, k); } I float4 mix_(float4 a, float4 b, bool4 k) { return select(a, b, k); }
template<typename T> I auto lt_(T a, T b) { return a < b; } template<typename T> I auto le_(T a, T b) { return a <= b; } template<typename T> I auto gt_(T a, T b) { return a > b; } template<typename T> I auto ge_(T a, T b) { return a >= b; } template<typename T> I auto eq_(T a, T b) { return a == b; } template<typename T> I auto ne_(T a, T b) { return a != b; } template<typename T> I T not_(T a) { return !a; }
template<typename T> I T radians_(T a) { return a * 0.017453292519943295; } template<typename T> I T degrees_(T a) { return a * 57.29577951308232; }
I float3x3 inverse_(float3x3 m) { float3 a = m[0], b = m[1], c = m[2], r0 = cross(b, c), r1 = cross(c, a), r2 = cross(a, b); float d = 1.0 / dot(r2, c); return transpose(float3x3(r0 * d, r1 * d, r2 * d)); }
I float4x4 inverse_(float4x4 m) { float3 a = m[0].xyz, b = m[1].xyz, c = m[2].xyz, d = m[3].xyz; float x = m[0].w, y = m[1].w, z = m[2].w, w = m[3].w; float3 s = cross(a, b), t = cross(c, d), u = a * y - b * x, v = c * w - d * z; float i = 1.0 / (dot(s, v) + dot(t, u)); s *= i; t *= i; u *= i; v *= i; float3 r0 = cross(b, v) + t * y, r1 = cross(v, a) - t * x, r2 = cross(d, u) + s * w, r3 = cross(u, c) - s * z; return float4x4(float4(r0.x, r1.x, r2.x, r3.x), float4(r0.y, r1.y, r2.y, r3.y), float4(r0.z, r1.z, r2.z, r3.z), float4(-dot(b, t), dot(a, t), -dot(d, s), dot(c, s))); }
I float jlRev(float v, float2 nf) { float w = max(exp2(v * log2(nf.y + 1.0)) - 1.0, nf.x); return clamp(nf.x * (nf.y - w) / (w * (nf.y - nf.x)), 0.0, 1.0); } // the game's logarithmic depth -> reversed depth
#undef I
`;

function params(t, vs) {
  if (!t.length || (t.length === 1 && t[0] === 'void')) return '';
  return splitc(t).map((p) => {
    let ref = false, c = false; p = p.filter((w) => { if (w === 'inout' || w === 'out') { ref = true; return false; } if (w === 'in' || PREC.has(w)) return false; if (w === 'const') { c = true; return false; } return true; });
    const r = rewrite(p, vs), ty = r[0], n = r[1] || '', a = p.indexOf('[');
    if (a >= 0) return `${c ? 'const ' : ''}thread ${ty} (&${n})${r.slice(2).join('')}`;
    return ref ? `thread ${ty}& ${n}` : `${c ? 'const ' : ''}${ty} ${n}`;
  }).join(', ');
}
const NF = (P) => P.used.has('gl_FragDepth');

export function translate(vsSrc, fsSrc, bound = {}) {
  const V = prune(parse(preprocess(vsSrc))), F = prune(parse(preprocess(fsSrc)));
  const S = new Map([...V.structs, ...F.structs].map((s) => [s.name, s])), num = (a) => { const v = (0, eval)(a.join(' ')); return v | 0; };
  // array sizes may name const ints
  const ints = {}; for (const c of [...V.consts, ...F.consts]) if (c.type === 'int' && c.init) { try { ints[c.name] = num(c.init.map((w) => (w in ints ? String(ints[w]) : w))); } catch (e) { /* not a plain number */ } }
  const len = (a) => num(a.map((w) => (w in ints ? String(ints[w]) : w)));
  const sfields = (s) => { const r = []; let cur = []; for (const w of s.body) { if (w === ';') { const c = cur.filter((x) => !PREC.has(x)); for (const v of splitc(c.slice(1))) r.push({ type: c[0], name: v[0], arr: v[1] === '[' ? v.slice(2, v.lastIndexOf(']')) : null }); cur = []; } else cur.push(w); } return r; };
  const size = (t) => { if (SZ[t]) return SZ[t]; const s = S.get(t); if (!s) throw new Error('unknown type ' + t); let o = 0, al = 4; for (const f of sfields(s)) { const [z, a] = size(f.type); al = Math.max(al, a); o = up(o, a) + (f.arr ? up(z, a) * len(f.arr) : z); } return [up(o, al), al]; };
  SN = new Set(S.keys());
  // uniforms
  const uni = [], tex = [], active = []; let off = 0;
  const seen = new Set();
  const flat = (t, o, name, n, stride) => { // active uniforms as WebGL lists them
    if (SZ[t]) { active.push({ name: name + (n ? '[0]' : ''), type: GLT[t], size: n || 1, off: o, t, stride }); return; }
    const s = S.get(t);
    for (let i = 0; i < (n || 1); i++) { let q = o + i * stride; for (const f of sfields(s)) { const [z, a] = size(f.type); q = up(q, a); const m = f.arr ? len(f.arr) : 0; flat(f.type, q, `${name}${n ? `[${i}]` : ''}.${f.name}`, m, up(z, a)); q += m ? up(z, a) * m : z; } }
  };
  for (const u of [...V.uniforms, ...F.uniforms]) {
    if (seen.has(u.name)) continue; seen.add(u.name);
    const n = u.arr ? len(u.arr) : 0;
    if (TEXARG[u.type]) { const slot = tex.length; for (let i = 0; i < (n || 1); i++) tex.push({ name: u.name, type: u.type, i, n }); active.push({ name: u.name + (n ? '[0]' : ''), type: GLT[u.type], size: n || 1, slot, t: u.type }); continue; }
    const [z, a] = size(u.type); off = up(off, a); uni.push({ ...u, n, off }); flat(u.type, off, u.name, n, up(z, a)); off += n ? up(z, a) * n : z;
  }
  const fd = NF(F), hasNF = fd; let nfOff = -1; if (hasNF) { off = up(off, 8); nfOff = off; uni.push({ type: 'vec2', name: 'jlNF', n: 0, off }); off += 8; }
  const usize = up(Math.max(off, 16), 16);
  // attributes
  const at = [], taken = new Set(), LS = { mat2: 2, mat3: 3, mat4: 4 }; V.ins = V.ins.filter((a) => V.used.has(a.name));
  for (const a of V.ins) if (bound[a.name] !== undefined || a.loc != null) { a.l = bound[a.name] ?? a.loc; for (let i = 0; i < (LS[a.type] || 1); i++) taken.add(a.l + i); }
  for (const a of V.ins) { if (a.l === undefined) { const n = LS[a.type] || 1; let l = 0; while ([...Array(n).keys()].some((i) => taken.has(l + i))) l++; a.l = l; for (let i = 0; i < n; i++) taken.add(l + i); } at.push({ name: a.name, type: GLT[a.type], loc: a.l, n: LS[a.type] || 1, t: a.type }); }
  const T = (t) => TYPES[t] || t, A = (n) => (n ? `[${n}]` : ''), arr = (a) => (a ? `[${len(a)}]` : '');
  const isB = (t) => t === 'bool' || /^bvec/.test(t), BT = (t) => (t === 'bool' ? 'int' : 'int' + t.slice(4));
  const vary = new Map(); for (const v of [...V.outs, ...F.ins]) if (!vary.has(v.name)) vary.set(v.name, v); else if (v.flat) vary.get(v.name).flat = true;
  const intT = (t) => /^(int|uint|ivec|uvec)/.test(t);
  // stage body
  const RN = (n) => (RES.has(n) ? n + '_' : n);
  const texOf = (P) => { const s = new Set(P.uniforms.map((u) => u.name)); return tex.map((t, i) => ({ ...t, slot: i })).filter((t) => s.has(t.name)); };
  const stage = (P, name, vs) => {
    const us = uni.filter((u) => P.uniforms.some((q) => q.name === u.name) || (!vs && u.name === 'jlNF')), o = [], ini = [];
    for (const u of us) { const n = RN(u.name); if (isB(u.type) && !u.n) { o.push(`${T(u.type)} ${n};`); ini.push(`${n}(u.${n} != 0)`); } else { o.push(u.n ? `constant ${T(u.type)} (&${n})[${u.n}];` : `constant ${T(u.type)}& ${n};`); ini.push(`${n}(u.${n})`); } }
    const done = new Set(); for (const t of texOf(P)) if (!done.has(t.name)) { done.add(t.name); o.push(`${T(t.type)} ${RN(t.name)}${A(t.n)};`); }
    for (const v of P.ins) o.push(`${T(v.type)} ${RN(v.name)}${arr(v.arr)};`);
    for (const v of P.outs) o.push(`${T(v.type)} ${RN(v.name)}${arr(v.arr)};`);
    o.push(vs ? 'float4 gl_Position; float gl_PointSize; int gl_VertexID; int gl_InstanceID;' : 'float4 gl_FragCoord; bool gl_FrontFacing; float2 gl_PointCoord; float gl_FragDepth;');
    for (const c of P.consts) if (!c.global) o.push(`const ${T(c.type)} ${RN(c.name)}${arr(c.arr)} = ${rewrite(c.init, vs).join(' ')};`);
    for (const g of P.globals) o.push(`${T(g.type)} ${RN(g.name)}${arr(g.arr)}${g.init ? ' = ' + rewrite(g.init, vs).join(' ') : ''};`);
    for (const f of P.funcs) o.push(`${T(f.type)} ${f.name === 'main' ? 'main_' : RN(f.name)}(${params(f.params, vs)}) ${rewrite(f.body, vs).join(' ').replace(/ ?; ?/g, ';\n').replace(/ \. /g, '.')}`);
    return `struct ${name} {\n${o.join('\n')}\n${name}(constant U& u)${ini.length ? ' : ' + ini.join(', ') : ''} {}\n};\n`;
  };
  // plain numeric constants go to program scope (they size arrays); the rest stay members
  let glob = ''; const gs = new Map();
  for (const P of [V, F]) for (const c of P.consts) if (/^(int|uint|float|bool)$/.test(c.type) && !c.arr && !c.init.includes('(')) { const s = `constant ${T(c.type)} ${RN(c.name)} = ${rewrite(c.init, false).join(' ')};\n`; if (!gs.has(c.name)) { gs.set(c.name, s); glob += s; c.global = true; } else if (gs.get(c.name) === s) c.global = true; }
  const structs = [...S.values()].map((s) => `struct ${s.name} { ${rewrite(s.body, false).join(' ')} };\n`).join('');
  const texArgs = (P) => texOf(P).map((t) => `, ${TEXARG[t.type]} t${t.slot} [[texture(${t.slot})]], sampler s${t.slot} [[sampler(${t.slot})]]`).join('');
  const texSet = (P) => texOf(P).map((t) => `s.${RN(t.name)}${t.n ? `[${t.i}]` : ''} = {t${t.slot}, s${t.slot}}; `).join('');
  let m = PRELUDE + (fd ? 'constant bool jlHD [[function_constant(0)]];\n' : '') + glob + structs;
  m += `struct U { ${uni.map((u) => `${isB(u.type) ? BT(u.type) : T(u.type)} ${RN(u.name)}${A(u.n)};`).join(' ')}${uni.length ? '' : ' float4 none;'} };\n`;
  const usePt = V.used.has('gl_PointSize');
  const vlist = [...vary.values()];
  m += `struct V2F { float4 jlPos [[position]]; ${usePt ? 'float jlPt [[point_size]]; ' : ''}${vlist.map((v) => { const L = LS[v.type]; const q = v.flat || intT(v.type) ? ', flat' : ''; return L ? [...Array(L).keys()].map((i) => `float${L} ${v.name}_${i} [[user(${v.name}_${i})]];`).join(' ') : `${T(v.type)} ${RN(v.name)} [[user(${v.name})${q}]];`; }).join(' ')} };\n`;
  const attrDecl = at.map((a) => (a.n > 1 ? [...Array(a.n).keys()].map((i) => `float${a.n} ${a.name}_${i} [[attribute(${a.loc + i})]];`).join(' ') : `${T(a.t)} ${RN(a.name)} [[attribute(${a.loc})]];`)).join(' ');
  if (at.length) m += `struct VIn { ${attrDecl} };\n`;
  m += stage(V, 'VSh', true) + stage(F, 'FSh', false);
  m += `vertex V2F vmain(${at.length ? 'VIn in [[stage_in]], ' : ''}constant U& u [[buffer(30)]], uint vid [[vertex_id]], uint iid [[instance_id]], uint bid [[base_instance]]${texArgs(V)}) {\n VSh s(u); ${texSet(V)}\n s.gl_VertexID = int(vid); s.gl_InstanceID = int(iid - bid); s.gl_PointSize = 1.0;\n`;
  for (const a of at) m += a.n > 1 ? ` s.${a.name} = float${a.n}x${a.n}(${[...Array(a.n).keys()].map((i) => `in.${a.name}_${i}`).join(', ')});` : ` s.${RN(a.name)} = in.${RN(a.name)};`;
  m += '\n s.main_();\n V2F o; o.jlPos = float4(s.gl_Position.x, -s.gl_Position.y, s.gl_Position.zw);' + (usePt ? ' o.jlPt = s.gl_PointSize;' : '');
  const vo = new Set(V.outs.map((v) => v.name));
  for (const v of vlist) { const L = LS[v.type]; for (let i = 0; i < (L || 1); i++) m += L ? ` o.${v.name}_${i} = ${vo.has(v.name) ? `s.${v.name}[${i}]` : `float${L}(0)`};` : ` o.${RN(v.name)} = ${vo.has(v.name) ? `s.${RN(v.name)}` : `${T(v.type)}(0)`};`; }
  m += '\n return o;\n}\n';
  const outs = F.outs.map((o, i) => ({ ...o, l: o.loc ?? i }));
  m += `struct FOut { ${outs.map((o) => `float4 ${o.name} [[color(${o.l})]];`).join(' ')} ${fd ? 'float jlDepth [[depth(any), function_constant(jlHD)]];' : ''} };\n`;
  m += `fragment FOut fmain(V2F in [[stage_in]], constant U& u [[buffer(30)]], bool ff [[front_facing]], float2 pc [[point_coord]]${texArgs(F)}) {\n FSh s(u); ${texSet(F)}\n s.gl_FragCoord = in.jlPos; s.gl_FrontFacing = ff; s.gl_PointCoord = float2(pc.x, 1.0 - pc.y); s.gl_FragDepth = in.jlPos.z;\n`;
  for (const v of F.ins) { const L = LS[v.type]; m += L ? ` s.${v.name} = float${L}x${L}(${[...Array(L).keys()].map((i) => `in.${v.name}_${i}`).join(', ')});` : ` s.${RN(v.name)} = in.${RN(v.name)};`; }
  m += `\n s.main_();\n FOut o;${outs.map((o) => (o.type === 'vec4' ? ` o.${o.name} = s.${o.name};` : ` o.${o.name} = float4(s.${o.name});`)).join('')}${fd ? ' if (jlHD) o.jlDepth = jlRev(s.gl_FragDepth, s.jlNF);' : ''}\n return o;\n}\n`;
  return { msl: m, usize, active, tex, attrs: at, nfOff, points: usePt };
}
