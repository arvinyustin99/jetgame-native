// GLSL types: Metal name, WebGL number, bytes and alignment in the uniform memory.
const vectors = (glsl, metal, numbers) =>
  [2, 3, 4].map((n, i) => [glsl + n, { metal: metal + n, gl: numbers[i], bytes: n === 2 ? 8 : 16, align: n === 2 ? 8 : 16 }]);
const scalar = (metal, gl) => ({ metal, gl, bytes: 4, align: 4 });

export const TYPES = {
  float: scalar('float', 0x1406),
  int: scalar('int', 0x1404),
  uint: scalar('uint', 0x1405),
  bool: scalar('bool', 0x8b56),
  ...Object.fromEntries([
    ...vectors('vec', 'float', [0x8b50, 0x8b51, 0x8b52]),
    ...vectors('ivec', 'int', [0x8b53, 0x8b54, 0x8b55]),
    ...vectors('uvec', 'uint', [0x8dc6, 0x8dc7, 0x8dc8]),
    ...vectors('bvec', 'bool', [0x8b57, 0x8b58, 0x8b59])
  ]),
  mat2: { metal: 'float2x2', gl: 0x8b5a, bytes: 16, align: 8, columns: 2 },
  mat3: { metal: 'float3x3', gl: 0x8b5b, bytes: 48, align: 16, columns: 3 },
  mat4: { metal: 'float4x4', gl: 0x8b5c, bytes: 64, align: 16, columns: 4 }
};

// metal: the struct of a texture and its sampler (prelude.js); argument: how Metal hands the texture over
export const SAMPLERS = {
  sampler2D: { metal: 'tex2D', gl: 0x8b5e, argument: 'texture2d<float>' },
  sampler3D: { metal: 'tex3D', gl: 0x8b5f, argument: 'texture3d<float>' },
  samplerCube: { metal: 'texCube', gl: 0x8b60, argument: 'texturecube<float>' },
  sampler2DArray: { metal: 'tex2DA', gl: 0x8dc1, argument: 'texture2d_array<float>' },
  sampler2DShadow: { metal: 'tex2DS', gl: 0x8b62, argument: 'depth2d<float>' }
};

const SYNONYMS = { mat2x2: 'float2x2', mat3x3: 'float3x3', mat4x4: 'float4x4' };

export const metalType = (type) => TYPES[type]?.metal || SAMPLERS[type]?.metal || SYNONYMS[type] || type;
export const columnsOf = (type) => TYPES[type]?.columns;
export const isBool = (type) => /^(bool|bvec\d)$/.test(type);
export const isInteger = (type) => /^(int|uint|ivec|uvec)/.test(type);
export const roundUp = (value, step) => Math.ceil(value / step) * step;
