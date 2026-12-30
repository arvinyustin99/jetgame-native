// Changes to the web game's source for the Mac app: file in web/src -> list of { name, find, replace }.
// A text or pattern that is no longer found stops the build.
import main from './main.mjs';
import world from './world.mjs';
import audio from './audio.mjs';
import input from './input.mjs';
import airportMesh from './airport-mesh.mjs';
import aircraft from './glb-aircraft.mjs';
import hud from './hud.mjs';
import base64 from './base64.mjs';
import { cloudPatches } from './clouds.mjs';
import { screen, worldView } from './game/picture.mjs';
import { controls, stageStarter, daylight, noCareer } from './game/flight.mjs';
import { exitWording, savesPanelWording, savesWording } from './wording.mjs';

const PATCHES = {
  'main.js': main,
  'game/screen.js': screen,
  'game/world-view.js': worldView,
  'game/controls.js': controls,
  'game/stage-starter.js': stageStarter,
  'game/daylight.js': daylight,
  'game/flight-end.js': noCareer,
  'game/pilot-board.js': noCareer,
  'game/exit-screen.js': exitWording,
  'game/saves-panel.js': savesPanelWording,
  'world.js': world,
  'audio.js': audio,
  'input.js': input,
  'airport-mesh.js': airportMesh,
  'glb-aircraft.js': aircraft,
  'hud.js': hud,
  'landcover.js': base64,
  'houses.js': base64,
  'saves.js': savesWording,
  'cufields.js': cloudPatches('CU'),
  'cumulonimbus.js': cloudPatches('CB')
};

export const patchedFiles = Object.keys(PATCHES);

export function patchSource(file, source) {
  return PATCHES[file].reduce((text, { name, find, replace }) => {
    const found = typeof find === 'string' ? text.includes(find) : text.search(find) >= 0;
    if (!found) throw new Error(`patch not found: ${name} (${file})`);
    return typeof find === 'string' ? text.split(find).join(replace) : text.replace(find, replace);
  }, source);
}
