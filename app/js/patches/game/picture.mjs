export const screen = [
  {
    name: '720p cap',
    find: "const lines = game.quality === 'high' ? 720 : 540;",
    replace: 'const lines = 100000;'
  }
];

export const worldView = [
  {
    name: 'altitude pixelation',
    find: 'return agl < 1500 ? 1 : agl < 3000 ? 0.6 : agl < 6000 ? 0.42 : agl < 9000 ? 0.32 : 0.25;',
    replace: 'return 1;'
  }
];
