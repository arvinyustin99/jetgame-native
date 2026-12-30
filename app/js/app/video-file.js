// The landing replay's video (web/src/video-file.js asks for it), written by Sources/Video/VideoFile.swift: the picture as drawn,
// up to 1920 wide, one a screen refresh.
import { native } from './game.js';

const MAX_WIDTH = 1920, WRITING = 0, FAILED = 2;
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

globalThis.__videoFile = async (canvas, w, h, fps, name, sound) => {
  const shrink = Math.min(1, MAX_WIDTH / native.w / native.scale);
  const even = (points) => 2 * Math.round((points * native.scale * shrink) / 2);
  const samples = sound ? sound.pcm : new Float32Array(0);
  if (!native.vidStart(even(native.w), even(native.h), fps, name, samples, sound ? sound.rate : 0))
    throw new Error('the video could not be started');
  const check = () => {
    if (native.vidState() === FAILED) throw new Error('the Mac could not write the video');
  };
  return {
    oneAFrame: true,
    full: () => {
      check();
      return native.vidFull();
    },
    add: (i) => native.vidGrab(i),
    abort: () => native.vidEnd(0),
    finish: async () => {
      await sleep(60);
      native.vidEnd(1);
      while (native.vidState() === WRITING) await sleep(30);
      check();
      native.vidEnd(0);
      return 'Movies/JETLINE';
    }
  };
};
