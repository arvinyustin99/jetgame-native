// Flying yourself, the O key hands over to the autopilot from the first waypoint after take-off until 20 seconds before
// the ILS final (web/src/game/controls.js, autopilotLeft). There it hands back.
import { Autopilot } from '../../../web/src/autopilot.js';
import { game } from './game.js';
import { app } from './state.js';

let currentMission = null;

const secondsLeft = () => (app.auto || game.state !== 'playing' ? 0 : game.controls.autopilotLeft());

function switchOn() {
  game.autopilot = new Autopilot(game);
  app.ap = true;
  game.mission.offByHand = false;
}

function switchOff() {
  game.audio.autopilotOff();
  game.autopilot = null;
  app.ap = false;
  Object.assign(game.input, { stick: null, pitch: 0, roll: 0, yaw: 0, airbrake: 0, brake: 0 });
  if (game.timeScale > 1) game.timeScale = 1;
}

export function updateHandover() {
  const { mission } = game;
  if (mission !== currentMission) {
    currentMission = mission;
    app.ap = app.apReady = false;
  }
  if (app.auto || !mission) {
    app.apReady = false;
    return;
  }
  const left = secondsLeft(), allowed = left > 0;
  if (app.ap && !allowed && game.state === 'playing') {
    switchOff();
    // normal time and the message come from the game (web/src/game/controls.js, checkArrival)
    if (!mission.handedBack) game.toast('Autopilot off: you have control', 'warn');
  }
  if (allowed && !app.apReady && !mission.jlTold) {
    mission.jlTold = true;
    game.toast('Autopilot ready: press O', 'good');
  }
  app.apReady = allowed;
  app.apLeft = left;
}

addEventListener('keydown', (e) => {
  if (e.code !== 'KeyO' || game.state !== 'playing' || game.paused || game.boardingActive || app.auto) return;
  if (app.ap) {
    switchOff();
    game.mission.offByHand = true; // its sound is not played again before the ILS (web/src/game/controls.js, checkArrival)
    game.toast('Autopilot off: you have control', 'warn');
  } else if (secondsLeft() > 0) {
    switchOn();
    game.toast('Autopilot on', 'good');
  } else game.toast('Autopilot: from the first waypoint after take-off until 20 seconds before the ILS', 'warn');
});

app.pilotTick = updateHandover;
