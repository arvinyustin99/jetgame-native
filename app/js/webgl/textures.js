// Textures and their sampler settings.
import { C } from './constants.js';
import { newId } from './commands.js';

const native = globalThis.__native;
const KINDS = { [C.TEXTURE_3D]: 1, [C.TEXTURE_2D_ARRAY]: 2, [C.TEXTURE_CUBE_MAP]: 3 }; // else 0, a flat texture
const SIZED_FORMATS = {
  [C.RGBA]: C.RGBA8,
  [C.RGB]: C.RGB8,
  [C.DEPTH_COMPONENT]: C.DEPTH_COMPONENT24,
  [C.DEPTH_STENCIL]: C.DEPTH24_STENCIL8
};
const WRAPS = { [C.CLAMP_TO_EDGE]: 1, [C.MIRRORED_REPEAT]: 2 }; // else 0, repeat
const UNPACK_SETTINGS = {
  [C.UNPACK_FLIP_Y_WEBGL]: 'flip',
  [C.UNPACK_PREMULTIPLY_ALPHA_WEBGL]: 'premultiply',
  [C.UNPACK_ROW_LENGTH]: 'rowLength',
  [C.UNPACK_SKIP_PIXELS]: 'skipPixels',
  [C.UNPACK_SKIP_ROWS]: 'skipRows',
  [C.UNPACK_ALIGNMENT]: 'alignment'
};
const FIRST_MIPMAP_FILTER = C.NEAREST_MIPMAP_NEAREST;

export const newUnpackSettings = () => ({
  flip: false,
  premultiply: false,
  rowLength: 0,
  skipPixels: 0,
  skipRows: 0,
  alignment: 4
});

const isCubeFace = (target) => target >= C.TEXTURE_CUBE_MAP_POSITIVE_X && target <= C.TEXTURE_CUBE_MAP_NEGATIVE_Z;
const faceOf = (target) => (isCubeFace(target) ? target - C.TEXTURE_CUBE_MAP_POSITIVE_X : 0);
const usesMipmaps = (tex) => tex.parameters[C.TEXTURE_MIN_FILTER] >= FIRST_MIPMAP_FILTER;
const levelsFor = (tex, ...sizes) => (usesMipmaps(tex) ? 1 + Math.floor(Math.log2(Math.max(...sizes))) : 1);
const unsupported = (name) => () => {
  throw new Error(name);
};

// a sampler's settings packed into one number, unpacked by Sources/Graphics/PipelineStore.swift
export function samplerKey(tex) {
  const { parameters: p } = tex;
  const wrap = (name) => WRAPS[p[name]] || 0;
  const minFilter = p[C.TEXTURE_MIN_FILTER] ?? C.NEAREST_MIPMAP_LINEAR;
  const mipFilter = minFilter < FIRST_MIPMAP_FILTER
    ? 0
    : minFilter === C.NEAREST_MIPMAP_NEAREST || minFilter === C.LINEAR_MIPMAP_NEAREST ? 1 : 2;
  const isNearest = [C.NEAREST, C.NEAREST_MIPMAP_NEAREST, C.NEAREST_MIPMAP_LINEAR].includes(minFilter);
  const anisotropy = Math.max(1, Math.min(16, p[C.TEXTURE_MAX_ANISOTROPY_EXT] || 1));
  const compare = p[C.TEXTURE_COMPARE_MODE] === C.COMPARE_REF_TO_TEXTURE
    ? (p[C.TEXTURE_COMPARE_FUNC] || C.LEQUAL) - C.NEVER + 1
    : 0;
  tex.samplerKey = wrap(C.TEXTURE_WRAP_S)
    | (wrap(C.TEXTURE_WRAP_T) << 2)
    | (wrap(C.TEXTURE_WRAP_R) << 4)
    | (mipFilter << 6)
    | ((isNearest ? 0 : 1) << 8)
    | ((p[C.TEXTURE_MAG_FILTER] === C.NEAREST ? 0 : 1) << 9)
    | (anisotropy << 10)
    | (compare << 15);
  return tex.samplerKey;
}

export const textureMethods = {
  createTexture() {
    return { id: newId(), parameters: {}, samplerKey: -1, target: 0 };
  },

  deleteTexture(tex) {
    if (tex) this.afterFrame(() => native.texDel(tex.id));
  },

  activeTexture(unit) {
    this.unit = unit - C.TEXTURE0;
  },

  bindTexture(target, tex) {
    this.units[this.unit][target] = tex;
    if (tex) tex.target = target;
  },

  boundTexture(target) {
    return this.units[this.unit][isCubeFace(target) ? C.TEXTURE_CUBE_MAP : target];
  },

  texParameteri(target, name, value) {
    const tex = this.boundTexture(target);
    if (!tex || tex.parameters[name] === value) return;
    tex.parameters[name] = value;
    tex.samplerKey = -1;
  },

  texParameterf(target, name, value) {
    this.texParameteri(target, name, value);
  },

  pixelStorei(name, value) {
    const setting = UNPACK_SETTINGS[name];
    if (setting) this.unpack[setting] = value;
  },

  texStorage2D(target, levels, format, w, h) {
    this.texStorage3D(target, levels, format, w, h, 1);
  },

  texStorage3D(target, levels, format, w, h, depth) {
    native.texStorage(this.boundTexture(target).id, KINDS[target] || 0, format, w, h, depth, levels);
  },

  // (target, level, format, w, h, border, dataFormat, type, source) or (target, level, format, dataFormat, type, image)
  texImage2D(target, level, format, ...rest) {
    const [w, h, , dataFormat, type, source] = rest.length >= 5
      ? rest
      : [rest[2].width, rest[2].height, 0, ...rest];
    const tex = this.boundTexture(target);
    const sized = (format === dataFormat && SIZED_FORMATS[format]) || format;
    if (level === 0) native.texStorage(tex.id, KINDS[tex.target] || 0, sized, w, h, 1, levelsFor(tex, w, h));
    this.upload(tex, level, [0, 0, faceOf(target)], [w, h, 1], dataFormat, type, source);
  },

  texImage3D(target, level, format, w, h, depth, border, dataFormat, type, source) {
    const tex = this.boundTexture(target);
    if (level === 0) {
      const levels = levelsFor(tex, w, h, target === C.TEXTURE_3D ? depth : 1);
      native.texStorage(tex.id, KINDS[target] || 0, format, w, h, depth, levels);
    }
    this.upload(tex, level, [0, 0, 0], [w, h, depth], dataFormat, type, source);
  },

  // (…, w, h, dataFormat, type, source, sourceOffset) or (…, dataFormat, type, image)
  texSubImage2D(target, level, x, y, ...rest) {
    const [w, h, dataFormat, type, source, sourceOffset] = rest.length >= 5
      ? rest
      : [rest[2].width, rest[2].height, ...rest];
    const tex = this.boundTexture(target);
    this.upload(tex, level, [x, y, faceOf(target)], [w, h, 1], dataFormat, type, source, sourceOffset);
  },

  texSubImage3D(target, level, x, y, z, w, h, depth, dataFormat, type, source, sourceOffset) {
    this.upload(this.boundTexture(target), level, [x, y, z], [w, h, depth], dataFormat, type, source, sourceOffset);
  },

  upload(tex, level, origin, size, dataFormat, type, source, sourceOffset = 0) {
    if (!source) return;
    const { unpack } = this, premultiply = unpack.premultiply ? 1 : 0;
    const picture = source.__img || source;
    if (picture.__cid !== undefined) {
      picture.__flush?.();
      native.texCanvas(tex.id, level, ...origin, size[0], size[1], picture.__cid, unpack.flip ? 1 : 0, premultiply);
      return;
    }
    const data = ArrayBuffer.isView(source) ? source : source.data || source;
    const start = sourceOffset * (data.BYTES_PER_ELEMENT || 1), flip = unpack.flip && size[2] === 1 ? 1 : 0;
    const { rowLength, skipPixels, skipRows, alignment } = unpack;
    native.texSub(
      tex.id, level, ...origin, ...size, dataFormat, type, data, start,
      flip, premultiply, rowLength, skipPixels, skipRows, alignment
    );
  },

  generateMipmap(target) {
    native.texMip(this.boundTexture(target).id);
  },

  compressedTexSubImage2D: unsupported('compressed texture'),
  copyTexSubImage2D: unsupported('copyTex')
};
