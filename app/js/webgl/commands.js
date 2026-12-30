// Commands of the list read by Sources/Graphics/FrameEncoder.swift (enum Command), each followed by its numbers.
export const COMMAND = { beginPass: 1, draw: 2, vertexArray: 3, blend: 4, depthStencil: 5, viewport: 6 };
export const MAX_NUMBERS = 1 << 20; // in one frame
export const ROOM_FOR_A_DRAW = 400;

const float = new Float32Array(1), integer = new Int32Array(float.buffer);

// a float's bits as an integer
export const bits = (v) => {
  float[0] = v;
  return integer[0];
};

let last = 0;
export const newId = () => ++last;
