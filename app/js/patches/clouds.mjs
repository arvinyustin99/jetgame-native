// How fine the clouds are drawn follows the load of the graphics chip (app/cloud-detail.js).
export const cloudPatches = (settings) => [
  {
    name: `cloud detail limit ${settings}`,
    find: `Math.min(k, ${settings}.scale)`,
    replace: `Math.min(k, ${settings}.scale, globalThis.__native.cloudLines / this.sz.y)`
  }
];
