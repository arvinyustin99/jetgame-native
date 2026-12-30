// The browser's file system calls on real files in Library/Application Support/JetlineNative.
import { Store } from '../../../web/src/store.js';

const native = globalThis.__native;
const list = (path) => JSON.parse(native.fsList(path));

const fileHandle = (folder, name) => {
  const path = folder + '/' + name;
  return {
    kind: 'file',
    name,
    getFile: async () => {
      const info = list(folder).find((entry) => entry.name === name);
      if (!info) throw new Error('no such file');
      return { name, size: info.size, lastModified: info.time, text: async () => native.utf8(native.fsRead(path)) };
    },
    createWritable: async () => {
      let content = '';
      return {
        write: async (text) => {
          content += text;
        },
        close: async () => {
          if (!native.fsWrite(path, content)) throw new Error('could not write');
        }
      };
    }
  };
};

const folderHandle = (path) => ({
  kind: 'directory',
  getDirectoryHandle: async (name) => folderHandle(path ? path + '/' + name : name),
  getFileHandle: async (name) => fileHandle(path, name),
  entries: async function* () {
    for (const { name } of list(path)) yield [name, fileHandle(path, name)];
  }
});

navigator.storage = { getDirectory: async () => folderHandle('') };
globalThis.FileSystemFileHandle = class {
  createWritable() {}
};

// the one recording a player may choose (engine sound)
const recording = (key) => ({ name: `files/${key}.name`, content: `files/${key}.bin` });

Store.putFile = async (key, file) => {
  const path = recording(key);
  return native.fsWrite(path.name, file.name) && native.fsWrite(path.content, file.u8());
};
Store.delFile = async (key) => {
  const path = recording(key);
  native.fsDel(path.name);
  native.fsDel(path.content);
};
Store.getFile = async (key) => {
  const path = recording(key), name = native.fsRead(path.name), content = name && native.fsRead(path.content);
  return content ? { name: native.utf8(name), blob: new Blob([content]) } : null;
};
