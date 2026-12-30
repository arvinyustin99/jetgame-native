// Commands for Sources/Sound/SoundCommands.swift: an operation, a node, up to four numbers. Sent together once a frame.
const native = globalThis.__native;
const NUMBERS_EACH = 6, MAX_COMMANDS = 4000;

export const OP = {
  create: 0,
  type: 1,
  connect: 2,
  value: 3,
  setAt: 4,
  exponentialRamp: 5,
  linearRamp: 6,
  approach: 7,
  start: 8,
  stop: 9,
  recording: 10
};

const list = new Float64Array(NUMBERS_EACH * MAX_COMMANDS);
let length = 0, isRunning = false;

export function flush() {
  if (!isRunning) return;
  native.audRun(list, length);
  length = 0;
}

export function send(op, node, a = 0, b = 0, c = 0, d = 0) {
  if (length + NUMBERS_EACH > list.length) flush();
  list.set([op, node, a, b, c, d], length);
  length += NUMBERS_EACH;
}

// returns the sample rate
export function startOutput() {
  isRunning = true;
  return native.audStart();
}

globalThis.__soundFlush = flush;
