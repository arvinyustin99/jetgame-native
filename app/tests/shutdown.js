// the web game's own full stop (Exit): everything freed, no reference left
const r = await (g.exitScreen || g).shutdown(); log('REPORT', JSON.stringify(r));
log('left', Object.keys(g).filter((k) => ['scene', 'world', 'field', 'minimap', 'hud', 'routeMap', 'preview', 'replay', 'model', 'parked', 'routes', 'airports', 'autopilot', 'input', 'view', 'routeMarks', 'groundMarks', 'crashFire', 'renderer', 'lowRT', 'shadow', 'boxMeshes'].includes(k) && g[k]).join(' ') || 'nothing', 'errors', globalThis.__errors || 0);
