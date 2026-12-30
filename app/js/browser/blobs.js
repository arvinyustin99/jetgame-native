const native = globalThis.__native;
const urls = new Map();
let nextUrl = 1;

globalThis.TextDecoder = class {
  decode(bytes) {
    return bytes ? native.utf8(bytes instanceof ArrayBuffer ? new Uint8Array(bytes) : bytes) : '';
  }
};

globalThis.TextEncoder = class {
  encode(text) {
    return Uint8Array.from(unescape(encodeURIComponent(text)), (c) => c.charCodeAt(0));
  }
};

const toBytes = (part) => {
  if (typeof part === 'string') return new TextEncoder().encode(part);
  if (part instanceof ArrayBuffer) return new Uint8Array(part);
  return new Uint8Array(part.buffer, part.byteOffset, part.byteLength);
};

globalThis.Blob = class Blob {
  constructor(parts = [], options = {}) {
    this.parts = parts;
    this.type = options.type || '';
  }

  u8() {
    const chunks = this.parts.map(toBytes);
    if (chunks.length === 1) return chunks[0];
    const all = new Uint8Array(chunks.reduce((sum, chunk) => sum + chunk.length, 0));
    let at = 0;
    for (const chunk of chunks) {
      all.set(chunk, at);
      at += chunk.length;
    }
    return all;
  }

  get size() {
    return this.u8().length;
  }

  async text() {
    return native.utf8(this.u8());
  }

  async arrayBuffer() {
    const bytes = this.u8();
    return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
  }
};

globalThis.URL = class {
  constructor(href) {
    this.href = href;
  }

  static createObjectURL(blob) {
    const url = 'blob:' + nextUrl++;
    urls.set(url, blob);
    return url;
  }

  static revokeObjectURL(url) {
    urls.delete(url);
  }
};

export const blobAt = (url) => urls.get(url);

globalThis.__unb64 = (text) => native.unb64(text);

globalThis.atob = (text) => {
  const bytes = native.unb64(text);
  let out = '';
  for (let i = 0; i < bytes.length; i += 8192) out += String.fromCharCode.apply(null, bytes.subarray(i, i + 8192));
  return out;
};
