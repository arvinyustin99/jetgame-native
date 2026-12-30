// Objects the patched game code looks up by name (js/patches).
import { Camera } from 'three';
import { app } from './state.js';

// full-screen passes use a bare Camera
Camera.prototype.updateProjectionMatrix ||= function () {};

globalThis.__noCareer = { minutes: 0, day: 1, miles: 0 };

globalThis.__macMusic = {
  files: {},
  status: {},
  current: null,
  play() {},
  stop() {},
  pause() {},
  dispose() {},
  setEnabled(on) {
    app.music = on;
  },
  setVolume(volume) {
    globalThis.__native.musicVol(volume / 0.35);
  }
};
