// How long to wait between two pictures. Any key, button or stick brings the full rate back at once, so the thrust panel
// follows without delay.
import { game } from './game.js';

const FULL_RATE = 0, HALF_RATE = 28, PAUSED_RATE = 480; // ms
// m above the ground: 5,000 ft when flown by hand, 1,000 ft with the autopilot
const LOW_ALTITUDE = 1524, LOW_ALTITUDE_AUTOPILOT = 305;
let touched = false, lastInput = -1e9, lastTurn = -1e9, lastThrottle = 0;

export const noteInput = () => {
  touched = true;
};

const flyingByHand = (input) =>
  Math.abs(input.pitch) + Math.abs(input.roll) + Math.abs(input.yaw) > 0.03 || input.throttle !== lastThrottle;

const steadyFlight = () => {
  const { mission, ac } = game, low = game.autopilot ? LOW_ALTITUDE_AUTOPILOT : LOW_ALTITUDE;
  return !game.boardingActive && mission && mission.phase === 'ENROUTE' && !ac.onGround && ac.agl >= low;
};

export function frameGap(t) {
  const { state, input } = game;
  if (touched || input.keys.size) {
    touched = false;
    lastInput = t;
  }
  if (state === 'results' || state === 'crashed') return HALF_RATE;
  if (state !== 'playing') return FULL_RATE;
  if (!game.autopilot && !game.paused && flyingByHand(input)) {
    lastThrottle = input.throttle;
    lastInput = t;
  }
  if (t - lastInput < 300) return FULL_RATE;
  if (game.paused) return PAUSED_RATE;
  if (t - lastInput < 1500 || !steadyFlight()) return FULL_RATE;
  if (Math.abs(game.ac.phi) > 0.12) lastTurn = t;
  return t - lastTurn < 1000 ? FULL_RATE : HALF_RATE;
}
