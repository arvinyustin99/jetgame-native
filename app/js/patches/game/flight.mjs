export const controls = [
  {
    name: 'autopilot: faster time in every phase',
    find: "return m && m.phase === 'ENROUTE'",
    replace: "if (m && game.autopilot && game.state === 'playing') return true;\n    return m && m.phase === 'ENROUTE'"
  }
];

export const stageStarter = [
  {
    name: 'clean start',
    find: 'game.mission = new Mission(game, stage);',
    replace: `game.warnings = [];
    game.trendIas = 0;
    game.lastIas = game.ac.ias / KT;
    game.lensFov = null;
    game.wingTips = null;
    game.wheelThuds._wl = null;
    game.mission = new Mission(game, stage);`
  }
];

export const daylight = [
  {
    name: 'same weather on Try again',
    find: 'game.world.setWeather(game.weather, anchors);',
    replace: `if (this.seedFor !== stage) {
      this.seedFor = stage;
      this.seed = Math.floor(Math.random() * 1e6);
    }
    game.world.setWeather(game.weather, anchors, this.seed);`
  }
];

export const noCareer = [
  {
    name: 'flights without a career',
    find: 'game.records.career.',
    replace: '(game.records.career || globalThis.__noCareer).'
  }
];
