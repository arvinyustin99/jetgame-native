// Cloud detail follows the load of the graphics chip, checked every half second. In Cloudy the clouds are 60 to 80 % of the
// chip's work, so they get coarser well before it is full, to keep the Mac cool. The lowest step is what the web version
// draws at most. Saver goes below it.
import { native } from './game.js';
import { app } from './state.js';

const LINES = [540, 450, 400, 360], SAVER_LINES = 270;
const BUSY_MS = 9, CALM_MS = 6, CALM_CHECKS = 5;
let samples = [], step = 0, nextCheck = 0, calmChecks = 0;

const useLines = () => {
  native.cloudLines = Math.min(native.cloudMax, app.saver ? SAVER_LINES : LINES[step]);
};

export function updateCloudDetail(t) {
  samples.push(native.gpuMs());
  if (t < nextCheck || samples.length < 12) return useLines();
  nextCheck = t + 500;
  samples.sort((a, b) => a - b);
  const median = samples[samples.length >> 1];
  samples = [];
  if (app.saver) return useLines(); // the times say nothing about the full picture
  calmChecks = median < CALM_MS ? calmChecks + 1 : 0;
  if (median > BUSY_MS && step < LINES.length - 1) step++;
  else if (calmChecks > CALM_CHECKS && step > 0) {
    step--;
    calmChecks = 0;
  }
  useLines();
}
