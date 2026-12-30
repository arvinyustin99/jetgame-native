// What the Mac app adds to the game's menu. The pages must be changed before the game starts, the rest needs the game.
import './saved-files.js';
import { FreeFlight } from './free-flight.js';
import { connectOptions } from './options.js';
import './wording.js';

export function connectMenus(game, app, updateSaver) {
  const freeFlight = new FreeFlight(game, app);
  connectOptions(app, updateSaver);
  game.finishExit = () => {
    globalThis.__native.quit();
  };
  freeFlight.openLastMode();
}
