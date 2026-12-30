const native = globalThis.__native;

const asJson = (value) => {
  try {
    return JSON.stringify(value).slice(0, 600);
  } catch (e) {
    return String(value);
  }
};
const asText = (value) => {
  if (value instanceof Error) return value.message + '\n' + value.stack;
  return typeof value === 'object' && value ? asJson(value) : String(value);
};
const log = (prefix) => (...values) => native.log(prefix + values.map(asText).join(' '));
const ignore = () => {};

globalThis.console = {
  log: log(''),
  info: log(''),
  warn: log('warn: '),
  error: log('error: '),
  debug: ignore,
  time: ignore,
  timeEnd: ignore,
  trace: ignore,
  group: ignore,
  groupEnd: ignore,
  assert: ignore,
  table: ignore
};

// runs a callback of the game; an error is counted and does not stop the caller
export const guard = (callback, ...args) => {
  try {
    return callback(...args);
  } catch (e) {
    console.error(e);
    globalThis.__errors = (globalThis.__errors || 0) + 1;
  }
};
