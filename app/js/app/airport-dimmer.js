// Seen from the air, airports are half as bright; the change takes 2.5 s after lift-off and touch-down.
// The buildings and lights follow globalThis.__air (js/patches/airport-mesh.mjs), the parked aircraft are dimmed here.
import { game } from './game.js';

const FADE_MS = 2500, STEPS = 25;
globalThis.__air = 0;
let lastT = 0, shownLevel = -1, shownFleet = null, parkedPaint = [];

const eachMaterial = (root, visit) =>
  root.traverse((o) => {
    if (o.material) [].concat(o.material).forEach(visit);
  });

// parked aircraft share materials with the player's own aircraft, which keeps its brightness
function collectPaint(fleet) {
  const skip = new Set(), paint = [];
  eachMaterial(game.model.root, (m) => skip.add(m));
  for (const { root } of fleet || [])
    eachMaterial(root, (m) => {
      if (skip.has(m) || !m.color) return;
      skip.add(m);
      m.userData.jl ||= [m.color.clone(), m.emissive && m.emissive.clone()];
      paint.push([m, ...m.userData.jl]);
    });
  return paint;
}

export function dimAirports(t) {
  if (!game.model || !game.ac) return;
  const dt = Math.min(100, t - lastT);
  lastT = t;
  if (game.state === 'playing' && !game.paused) {
    const change = (game.ac.onGround ? -dt : dt) / FADE_MS;
    globalThis.__air = Math.max(0, Math.min(1, globalThis.__air + change));
  }
  const level = Math.round(globalThis.__air * STEPS) / STEPS;
  if (level === shownLevel && shownFleet === game.parkedTpl) return;
  shownLevel = level;
  if (shownFleet !== game.parkedTpl) {
    shownFleet = game.parkedTpl;
    parkedPaint = collectPaint(shownFleet);
  }
  const brightness = 1 - 0.5 * level;
  for (const [material, color, emissive] of parkedPaint) {
    material.color.copy(color).multiplyScalar(brightness);
    if (emissive) material.emissive.copy(emissive).multiplyScalar(brightness);
  }
}
