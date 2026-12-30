// GLSL ES 3.00, as three.js hands it to WebGL, to Metal's shading language. Each stage becomes a C++ struct: uniforms, varyings
// and globals are its members and GLSL functions its member functions, so bodies are taken over almost word for word.
import { preprocess } from './preprocess.js';
import { parse } from './parse.js';
import { Constants, UniformLayout, attributeLayout } from './layout.js';
import { Rewriter, isPlainNumber, safeName } from './rewrite.js';
import { SAMPLERS, columnsOf, isBool, isInteger, metalType } from './types.js';
import { PRELUDE } from './prelude.js';

const CAMERA_DEPTHS = 'jlNF'; // near and far, for shaders that write their own depth
const BUILT_IN = {
  vertex: 'float4 gl_Position; float gl_PointSize; int gl_VertexID; int gl_InstanceID;',
  fragment: 'float4 gl_FragCoord; bool gl_FrontFacing; float2 gl_PointCoord; float gl_FragDepth;'
};

const brackets = (n) => (n ? `[${n}]` : '');
const columns = (type) => [...Array(columnsOf(type)).keys()];
const fromColumns = (type, name) =>
  `float${columnsOf(type)}x${columnsOf(type)}(${columns(type).map((i) => `in.${name}_${i}`).join(', ')})`;
const boolAsInt = (type) => (type === 'bool' ? 'int' : 'int' + type.slice(4));
const byName = (list) => new Map(list.map((item) => [item.name, item]));

// outputs of the vertex shader and inputs of the fragment shader
function varyingsOf(vertex, fragment) {
  const varyings = new Map();
  for (const v of [...vertex.outs, ...fragment.ins])
    if (!varyings.has(v.name)) varyings.set(v.name, { ...v });
    else if (v.flat) varyings.get(v.name).flat = true;
  return [...varyings.values()];
}

class Stage {
  constructor(shader, layout, constants, structNames, kind) {
    this.shader = shader;
    this.constants = constants;
    this.kind = kind;
    this.rewriter = new Rewriter(structNames, kind === 'vertex');
    const names = new Set(shader.uniforms.map((u) => u.name));
    if (kind === 'fragment') names.add(CAMERA_DEPTHS);
    this.members = layout.members.filter((u) => names.has(u.name));
    this.textures = layout.tex.map((t, slot) => ({ ...t, slot })).filter((t) => names.has(t.name));
  }

  uniform({ type, name: glslName, n }) {
    const name = safeName(glslName), metal = metalType(type);
    if (isBool(type) && !n) return { member: `${metal} ${name};`, start: `${name}(u.${name} != 0)` };
    const member = n ? `constant ${metal} (&${name})[${n}];` : `constant ${metal}& ${name};`;
    return { member, start: `${name}(u.${name})` };
  }

  variable({ type, name, arr, init }) {
    const size = arr ? `[${this.constants.length(arr)}]` : '';
    return `${metalType(type)} ${safeName(name)}${size}${init ? ' = ' + this.rewriter.text(init) : ''};`;
  }

  function({ type, name, params, body }) {
    const text = this.rewriter.text(body).replace(/ ?; ?/g, ';\n').replace(/ \. /g, '.');
    const metalName = name === 'main' ? 'main_' : safeName(name);
    return `${metalType(type)} ${metalName}(${this.rewriter.parameters(params)}) ${text}`;
  }

  struct(name, programConstants) {
    const { ins, outs, consts, globals, funcs } = this.shader, uniforms = this.members.map((u) => this.uniform(u));
    const lines = [
      ...uniforms.map((u) => u.member),
      ...[...byName(this.textures).values()].map((t) => `${metalType(t.type)} ${safeName(t.name)}${brackets(t.n)};`),
      ...[...ins, ...outs].map(({ type, name: varying, arr }) => this.variable({ type, name: varying, arr })),
      BUILT_IN[this.kind],
      ...consts.filter((c) => !programConstants.has(c)).map((c) => 'const ' + this.variable(c)),
      ...globals.map((g) => this.variable(g)),
      ...funcs.map((f) => this.function(f))
    ];
    const starts = uniforms.length ? ' : ' + uniforms.map((u) => u.start).join(', ') : '';
    return `struct ${name} {\n${lines.join('\n')}\n${name}(constant U& u)${starts} {}\n};\n`;
  }

  textureArguments() {
    return this.textures.map(({ type, slot }) =>
      `, ${SAMPLERS[type].argument} t${slot} [[texture(${slot})]], sampler s${slot} [[sampler(${slot})]]`).join('');
  }

  setTextures() {
    return this.textures.map(({ name, n, i, slot }) =>
      `s.${safeName(name)}${n ? `[${i}]` : ''} = {t${slot}, s${slot}}; `).join('');
  }
}

// plain numbers go to program scope, since they size arrays; the rest stay members
function programConstants(shaders, rewriter) {
  const lines = new Map(), moved = new Set();
  for (const constant of shaders.flatMap((s) => s.consts).filter(isPlainNumber)) {
    const { type, name, init } = constant;
    const line = `constant ${metalType(type)} ${safeName(name)} = ${rewriter.text(init)};\n`;
    if (!lines.has(name)) lines.set(name, line);
    if (lines.get(name) === line) moved.add(constant);
  }
  return { text: [...lines.values()].join(''), moved };
}

function uniformStruct(members) {
  const fields = members.map(({ type, name, n }) =>
    `${isBool(type) ? boolAsInt(type) : metalType(type)} ${safeName(name)}${brackets(n)};`);
  return `struct U { ${fields.join(' ') || ' float4 none;'} };\n`;
}

function varyingStruct(varyings, usesPointSize) {
  const field = ({ type, name, flat }) =>
    columnsOf(type)
      ? columns(type).map((i) => `float${columnsOf(type)} ${name}_${i} [[user(${name}_${i})]];`).join(' ')
      : `${metalType(type)} ${safeName(name)} [[user(${name})${flat || isInteger(type) ? ', flat' : ''}]];`;
  const pointSize = usesPointSize ? 'float jlPt [[point_size]]; ' : '';
  return `struct V2F { float4 jlPos [[position]]; ${pointSize}${varyings.map(field).join(' ')} };\n`;
}

function attributeStruct(attrs) {
  if (!attrs.length) return '';
  const field = ({ name, n, loc, t }) =>
    n > 1
      ? columns(t).map((i) => `float${n} ${name}_${i} [[attribute(${loc + i})]];`).join(' ')
      : `${metalType(t)} ${safeName(name)} [[attribute(${loc})]];`;
  return `struct VIn { ${attrs.map(field).join(' ')} };\n`;
}

const readIn = ({ type, name }) =>
  columnsOf(type)
    ? ` s.${name} = ${fromColumns(type, name)};`
    : ` s.${safeName(name)} = in.${safeName(name)};`;

function writeVarying({ type, name }, isWritten) {
  if (columnsOf(type))
    return columns(type).map((i) =>
      ` o.${name}_${i} = ${isWritten ? `s.${name}[${i}]` : `float${columnsOf(type)}(0)`};`).join('');
  return ` o.${safeName(name)} = ${isWritten ? `s.${safeName(name)}` : `${metalType(type)}(0)`};`;
}

function vertexMain(stage, attrs, varyings, usesPointSize) {
  const written = byName(stage.shader.outs), input = attrs.length ? 'VIn in [[stage_in]], ' : '';
  return `vertex V2F vmain(${input}constant U& u [[buffer(30)]], uint vid [[vertex_id]], `
    + `uint iid [[instance_id]], uint bid [[base_instance]]${stage.textureArguments()}) {\n`
    + ` VSh s(u); ${stage.setTextures()}\n`
    + ' s.gl_VertexID = int(vid); s.gl_InstanceID = int(iid - bid); s.gl_PointSize = 1.0;\n'
    + attrs.map(({ t, name }) => readIn({ type: t, name })).join('')
    + '\n s.main_();\n V2F o; o.jlPos = float4(s.gl_Position.x, -s.gl_Position.y, s.gl_Position.zw);'
    + (usesPointSize ? ' o.jlPt = s.gl_PointSize;' : '')
    + varyings.map((v) => writeVarying(v, written.has(v.name))).join('')
    + '\n return o;\n}\n';
}

function fragmentMain(stage, writesDepth) {
  const { ins, outs } = stage.shader;
  const depth = writesDepth ? 'float jlDepth [[depth(any), function_constant(jlHD)]];' : '';
  const colors = outs.map(({ name, loc }, i) => `float4 ${name} [[color(${loc ?? i})]];`).join(' ');
  const setColor = ({ type, name }) => ` o.${name} = ${type === 'vec4' ? `s.${name}` : `float4(s.${name})`};`;
  return `struct FOut { ${colors} ${depth} };\n`
    + 'fragment FOut fmain(V2F in [[stage_in]], constant U& u [[buffer(30)]], bool ff [[front_facing]], '
    + `float2 pc [[point_coord]]${stage.textureArguments()}) {\n FSh s(u); ${stage.setTextures()}\n`
    + ' s.gl_FragCoord = in.jlPos; s.gl_FrontFacing = ff; s.gl_PointCoord = float2(pc.x, 1.0 - pc.y);'
    + ' s.gl_FragDepth = in.jlPos.z;\n'
    + ins.map(readIn).join('')
    + `\n s.main_();\n FOut o;${outs.map(setColor).join('')}`
    + (writesDepth ? ` if (jlHD) o.jlDepth = jlRev(s.gl_FragDepth, s.${CAMERA_DEPTHS});` : '')
    + '\n return o;\n}\n';
}

export function translate(vertexSource, fragmentSource, attributePlaces = {}) {
  const vertex = parse(preprocess(vertexSource)), fragment = parse(preprocess(fragmentSource));
  vertex.ins = vertex.ins.filter((a) => vertex.used.has(a.name));
  const structs = byName([...vertex.structs, ...fragment.structs]), structNames = new Set(structs.keys());
  const constants = new Constants([...vertex.consts, ...fragment.consts]);
  const usesPointSize = vertex.used.has('gl_PointSize'), writesDepth = fragment.used.has('gl_FragDepth');

  const layout = new UniformLayout(structs, constants);
  const uniforms = [...vertex.uniforms, ...fragment.uniforms], seen = new Set();
  for (const uniform of uniforms)
    if (!seen.has(uniform.name)) {
      seen.add(uniform.name);
      layout.add(uniform);
    }
  const nfOff = writesDepth ? layout.addHidden(CAMERA_DEPTHS, 'vec2') : -1;
  const attrs = attributeLayout(vertex.ins, attributePlaces), varyings = varyingsOf(vertex, fragment);

  const rewriter = new Rewriter(structNames, false), shared = programConstants([vertex, fragment], rewriter);
  const vertexStage = new Stage(vertex, layout, constants, structNames, 'vertex');
  const fragmentStage = new Stage(fragment, layout, constants, structNames, 'fragment');
  const msl = [
    PRELUDE,
    writesDepth ? 'constant bool jlHD [[function_constant(0)]];\n' : '',
    shared.text,
    ...[...structs.values()].map(({ name, body }) => `struct ${name} { ${rewriter.text(body)} };\n`),
    uniformStruct(layout.members),
    varyingStruct(varyings, usesPointSize),
    attributeStruct(attrs),
    vertexStage.struct('VSh', shared.moved),
    fragmentStage.struct('FSh', shared.moved),
    vertexMain(vertexStage, attrs, varyings, usesPointSize),
    fragmentMain(fragmentStage, writesDepth)
  ].join('');
  return { msl, usize: layout.usize, active: layout.active, tex: layout.tex, attrs, nfOff };
}
