// The Mac app has its own music; the game's sounds run on Sources/Sound.
export default [
  {
    name: 'own music',
    find: 'new Music(ctx, this.master)',
    replace: "globalThis.__macMusic"
  }
];
