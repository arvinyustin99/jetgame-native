// The game's own music (assets/music_*.m4a): the web game says which piece belongs to each part of the flight.
import { game, native } from './game.js';
import { app } from './state.js';

const SOUND = { ALL: 0, NO_MUSIC: 1, SILENT: 2 };
let playing = '';

function pieceNow() {
  if (!app.music || game.audio.muted || game.paused) return '';
  return game.soundSettings.musicTrack() || '';
}

export function updateMusic() {
  const piece = pieceNow();
  if (piece === playing) return;
  playing = app.track = piece;
  native.music(piece);
}

function nextSoundMode() {
  if (app.music) return SOUND.NO_MUSIC;
  return game.audio.muted ? SOUND.ALL : SOUND.SILENT;
}

addEventListener('keydown', (e) => {
  if (e.code !== 'KeyN') return;
  const mode = nextSoundMode();
  app.music = mode === SOUND.ALL;
  game.audio.setMuted(mode === SOUND.SILENT);
  if (game.soundOpts) {
    game.soundOpts.music = app.music ? 'on' : 'off';
    document.querySelector('#opt-music').value = game.soundOpts.music;
  }
  document.querySelector('#opt-sound').checked = mode !== SOUND.SILENT;
  if (game.state === 'playing') game.toast(['Sound and music on', 'Music off', 'Sound off'][mode]);
});

app.tick = updateMusic;
