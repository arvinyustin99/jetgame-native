// Loads the stand-in browser, then the menu additions, then the web game, in that order, and hands out the running game.
import '../browser/index.js';
import '../sound/index.js';
import '../pages/page-messages.js';
import '../menu/index.js';
import './game-hooks.js';
import '../../../web/src/main.js';

export const native = globalThis.__native;
export const game = globalThis.__jl.game;
export const gl = globalThis.__gl;
