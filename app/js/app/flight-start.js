// Starting a flight: clean-up before every start, and fly() for the tests.
import { game, native } from './game.js';
import { app } from './state.js';
import { connectMenus } from '../menu/index.js';
import { updateSaver } from './saver.js';

const DEPARTURES = { dawn: 310, sunrise: 345, morning: 540, noon: 720, afternoon: 930, sunset: 1090, night: 1230 };

export function prepareMenus() {
  if (app.ready) return;
  app.ready = true;
  connectMenus(game, app, updateSaver);
}

const startStage = game.startStage.bind(game);
game.startStage = async (stage) => {
  game.input.stick = null; // an autopilot flight leaves its stick held, and the keys would do nothing
  globalThis.__jlAutopilot = app.auto;
  native.gc();
  await startStage(stage);
  native.gc();
};

async function fly(options = {}) {
  prepareMenus();
  if (native.audio) game.initAudio();
  Object.assign(app, options);
  game.weather = app.weather;
  const route = game.routes.find((r) => r.id === app.route);
  const stage = game.pilotStage({
    route: (route.variants || [route])[options.variant || 0],
    slot: app.slot,
    flightNo: 'JL 990',
    aircraft: app.aircraft,
    dep: DEPARTURES[app.slot],
    open: true,
    free: true
  });
  await game.startStage({ ...stage, free: true });
}

app.DEP = DEPARTURES;
app.fly = fly;
