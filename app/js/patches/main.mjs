export default [
  {
    name: 'frame rate',
    find: 'const FRAME_MS = 1000 / 30;',
    replace: 'const FRAME_MS = 1000 / (globalThis.__native.fps + 4);'
  },
  {
    name: 'renderer',
    find: /antialias: false,\s+logarithmicDepthBuffer: true/,
    replace: 'antialias: true, reversedDepthBuffer: true'
  },
  {
    name: 'autopilot: faster time in normal steps',
    find: '!this.boardingActive) this.simStep(dt);',
    replace: `!this.boardingActive) {
      const n = this.autopilot ? this.timeScale : 1;
      if (n > 1) {
        this.timeScale = 1;
        for (let i = 0; i < n && this.state === 'playing'; i++) this.simStep(dt);
        if (this.state === 'playing') this.timeScale = n;
      } else this.simStep(dt);
    }`
  },
  {
    name: 'map 30 times a second',
    find: 'this.minimap.draw();',
    replace: 'if (Math.abs(this.clock - (this.mapT ?? -1)) > 0.03) { this.mapT = this.clock; this.minimap.draw(); }'
  },
  {
    name: 'PAPI 15 times a second',
    find: /for \(const am of this\.world\.airportMeshes\)(\s+if \(am\.group\.visible\) am\.updatePapi\()/,
    replace: 'if (this.framesDrawn % 4 === 0) for (const am of this.world.airportMeshes)$1'
  },
  {
    name: 'airport lights 30 times a second',
    find: /for \(const am of this\.world\.airportMeshes\)(\s+if \(am\.group\.visible\)\s+am\.updateLights\()/,
    replace: 'if (this.framesDrawn % 2 === 0) for (const am of this.world.airportMeshes)$1'
  },
  {
    name: 'parked aircraft 15 times a second',
    find: '    this.cullParked();\n    this.updateBoxes',
    replace: '    if (this.framesDrawn % 4 === 0) this.cullParked();\n    this.updateBoxes'
  },
  {
    name: 'panels: at once when the thrust moves, else 30 times a second',
    find: '    this.panels.updatePanels();\n    this.audio.update',
    replace: `    if (this.framesDrawn % 2 === 0 || this.ac.throttle !== this._thr || this.input.keys.size || globalThis.__app?.saver) {
      this._thr = this.ac.throttle;
      this.panels.updatePanels();
    }
    this.audio.update`
  }
];
