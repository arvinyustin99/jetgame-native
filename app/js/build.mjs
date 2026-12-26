// bundles the game's source (web/src) with the native layer into build/game.js; run from anywhere
import path from 'node:path'; import fs from 'node:fs'; import { createRequire } from 'node:module';
const here = path.dirname(new URL(import.meta.url).pathname), web = path.join(here, '../../web'), require = createRequire(web + '/package.json');
const esbuild = require('esbuild');
const patch = { name: 'patch', setup(b) {
  const hits = {}, rep = (s, a, z, what) => { if (!s.includes(a)) throw new Error('patch not found: ' + what); hits[what] = 1; return s.split(a).join(z); };
  b.onLoad({ filter: /web\/src\/main\.js$/ }, (a) => {
    let s = fs.readFileSync(a.path, 'utf8');
    s = rep(s, 'const FRAME_MS = 1000 / 30;', 'const FRAME_MS = 1000 / (globalThis.__native.fps + 4);', '30 fps cap');
    s = rep(s, 'antialias: false, logarithmicDepthBuffer: true, stencil: true', 'antialias: true, reversedDepthBuffer: true, stencil: true', 'renderer');
    s = rep(s, "const lines = this.quality === 'high' ? 720 : 540;", 'const lines = 100000;', '720p cap');
    s = rep(s, 'return agl < 1500 ? 1 : agl < 3000 ? 0.6 : agl < 6000 ? 0.42 : agl < 9000 ? 0.32 : 0.25;', 'return 1;', 'altitude pixelation');
    s = rep(s, "return m && m.phase === 'ENROUTE'", "if (m && this.autopilot && this.state === 'playing') return true;\n    return m && m.phase === 'ENROUTE'", 'autopilot: faster time in every phase');
    s = rep(s, '!this.boardingActive) this.simStep(dt);', '!this.boardingActive) { const n = this.autopilot ? this.timeScale : 1; if (n > 1) { this.timeScale = 1; for (let i = 0; i < n && this.state === \'playing\'; i++) this.simStep(dt); if (this.state === \'playing\') this.timeScale = n; } else this.simStep(dt); }', 'autopilot: faster time in normal steps');
    // a flight starts clean: nothing left of the one before, and Try again has the weather of the first try
    s = rep(s, 'this.mission = new Mission(this, stage);', 'this.warnings = []; this.trendIas = 0; this.lastIas = this.ac.ias / KT; this.lensFov = null; this._wl = null; this.wingTips = null;\n    this.mission = new Mission(this, stage);', 'clean start');
    s = rep(s, 'this.world.setWeather(this.weather, anchors);', 'if (this._wxFor !== stage) { this._wxFor = stage; this._wxSeed = Math.floor(Math.random() * 1e6); }\n    this.world.setWeather(this.weather, anchors, this._wxSeed);', 'same weather on Try again');
    s = rep(s, 'this.records.career.', '(this.records.career || globalThis.__noCareer).', 'flights without a career');
    s = s.replace(/this browser's private <b>saves<\/b> folder \(writing[^)]*\)/g, 'the <b>saves</b> folder of the Mac app').replace(/(this|the) browser's saves folder/g, 'the saves folder of the Mac app').replace(/'game folder' : 'browser'/g, "'game folder' : 'saves folder'");
    s = rep(s, 'this.minimap.draw();', 'if (Math.abs(this.clock - (this.mapT ?? -1)) > 0.03) { this.mapT = this.clock; this.minimap.draw(); }', 'map 30 times a second');
    // work that need not be done for every picture
    s = rep(s, 'for (const am of this.world.airportMeshes) if (am.group.visible) am.updatePapi(', 'if (this.framesDrawn % 4 === 0) for (const am of this.world.airportMeshes) if (am.group.visible) am.updatePapi(', 'PAPI 15 times a second');
    s = rep(s, 'for (const am of this.world.airportMeshes) if (am.group.visible) am.updateLights(', 'if (this.framesDrawn % 2 === 0) for (const am of this.world.airportMeshes) if (am.group.visible) am.updateLights(', 'airport lights 30 times a second');
    s = rep(s, '    this.cullParked();\n    this.updateBoxes', '    if (this.framesDrawn % 4 === 0) this.cullParked();\n    this.updateBoxes', 'parked aircraft 15 times a second');
    s = rep(s, '    this.updatePanels();\n    this.audio.update', '    if (this.framesDrawn % 2 === 0 || this.ac.throttle !== this._thr || this.input.keys.size || globalThis.__app?.saver) { this._thr = this.ac.throttle; this.updatePanels(); }\n    this.audio.update', 'panels: at once when the thrust moves, else 30 times a second');
    // parked aircraft are in the scene only while they show: the walk over all objects for every picture is much shorter
    s = rep(s, 'for (const m of this.parked) this.scene.remove(m.root);', 'for (const m of this.parked) m.root.removeFromParent();', 'parked aircraft removed');
    s = rep(s, '        root.visible = false;\n        this.scene.add(root);', '        root.visible = false; root.matrixWorldAutoUpdate = false;', 'parked aircraft out of the scene');
    s = rep(s, "&& !this.reserved.has(p.ap + ':' + p.gate);", "&& !this.reserved.has(p.ap + ':' + p.gate);\n      if (p.root.visible !== !!p.root.parent) { if (p.root.visible) this.scene.add(p.root); else p.root.removeFromParent(); }", 'parked aircraft into the scene when near');
    return { contents: s, loader: 'js' };
  });
  b.onLoad({ filter: /web\/src\/world\.js$/ }, (a) => ({ contents: rep(rep(rep(fs.readFileSync(a.path, 'utf8'), 'setWeather(id, anchors = []) {', 'setWeather(id, anchors = [], seed) {', 'weather seed'), 'this.cloudy.setAnchors(anchors);', 'this.cloudy.setAnchors(anchors, seed);', 'weather seed to the clouds'), 'fr.setFromProjectionMatrix(this._m4.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse))', 'fr.setFromProjectionMatrix(this._m4.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse), c.coordinateSystem, c.reversedDepth)', 'view culling with reversed depth'), loader: 'js' }));
  // the clouds are drawn into a small picture; it is put over the view with a smooth blend instead of blocks. Colours are
  // weighted by how solid each point is (or the empty points would give the clouds a dark outline)
  const BLEND = `vec2 jlQ; ivec2 jlI(vec2 v, int i){ ivec2 s = textureSize(tCol, 0); vec2 p = v * vec2(s) - 0.5; return clamp(ivec2(floor(p)) + ivec2(i & 1, i >> 1), ivec2(0), s - 1); }
    float jlW(vec2 v, int i){ vec2 f = fract(v * vec2(textureSize(tCol, 0)) - 0.5); return ((i & 1) == 1 ? f.x : 1.0 - f.x) * ((i >> 1) == 1 ? f.y : 1.0 - f.y); }
    vec4 jlC(vec2 v){ vec3 c = vec3(0.0); float a = 0.0; for (int i = 0; i < 4; i++) { vec4 q = texelFetch(tCol, jlI(v, i), 0); float w = jlW(v, i) * q.a; c += q.rgb * w; a += w; } return a > 0.0 ? vec4(c / a, a) : vec4(0.0); }
    vec4 jlD(vec2 v){ int b = 0; float m = -1.0; for (int i = 0; i < 4; i++) { float w = (jlW(v, i) + 0.001) * texelFetch(tCol, jlI(v, i), 0).a; if (w > m) { m = w; b = i; } } return texelFetch(tDep, jlI(v, b), 0); }
  `.replace('vec2 jlQ; ', '');
  const cloud = (f, o) => b.onLoad({ filter: new RegExp('web/src/' + f + '\\.js$') }, (a) => { let s = fs.readFileSync(a.path, 'utf8'); s = rep(s, `Math.min(k, ${o}.scale)`, `Math.min(k, ${o}.scale, globalThis.__native.cloudLines / this.sz.y)`, 'cloud detail limit ' + o);
    s = s.replace(/void main\(\)\{(?=[^`]*texture\(tDep, vUv\))/g, (m, at) => (hits['smooth clouds ' + o] = 1, BLEND + m)).replace(/texture\(tCol, vUv\)/g, 'jlC(vUv)').replace(/texture\(tDep, vUv\)/g, 'jlD(vUv)'); return { contents: s, loader: 'js' }; });
  cloud('cufields', 'CU'); cloud('cumulonimbus', 'CB');
  // the Mac app has its own music; the game's sounds run on Sources/Sound.swift. N is handled in app.js (all / no music / silent)
  b.onLoad({ filter: /web\/src\/audio\.js$/ }, (a) => ({ contents: rep(fs.readFileSync(a.path, 'utf8'), 'new Music(ctx, this.master)', "globalThis.__macMusic", 'own music'), loader: 'js' }));
  b.onLoad({ filter: /web\/src\/input\.js$/ }, (a) => ({ contents: rep(fs.readFileSync(a.path, 'utf8'), "  KeyN: 'mute',\n", '', 'sound key'), loader: 'js' }));
  // airports half as bright from the air, taxiway lights a quarter (globalThis.__air: 0 on the ground, 1 in the air)
  b.onLoad({ filter: /web\/src\/airport-mesh\.js$/ }, (a) => { let s = fs.readFileSync(a.path, 'utf8');
    s = rep(s, '  let distK = 0, nightK = 0, finalK = 0;', `  let airK = 0; const restMats = [], signMats = [], PTS = [lights, papiPts, rwyNightPts, ...rglSets, rabbits[0].p].map((o) => [o.material, o.material.color.clone()]), taxiC = taxiPts.material.color.clone();
  { const seen = new Set(hazeMats.map((q) => q[0])); grp.traverse((o) => { if (o.isMesh) for (const m of [].concat(o.material)) if (m && m.color && !seen.has(m)) { seen.add(m); restMats.push([m, m.color.clone()]); } }); }
  const airTint = () => { const k = 1 - 0.5 * airK; for (const [m, c] of hazeMats) m.color.copy(c).multiplyScalar(k).lerp(hazeCol, 0.7 * distK); for (const L of [restMats, signMats, PTS]) for (const [m, c] of L) m.color.copy(c).multiplyScalar(k); taxiPts.material.color.copy(taxiC).multiplyScalar(1 - 0.75 * airK); };
  let distK = 0, nightK = 0, finalK = 0;`, 'airport tint');
    s = rep(s, 'm.emissive.copy(c).multiplyScalar(nightK * (rwy ? 1 : far));', 'm.emissive.copy(c).multiplyScalar(nightK * (rwy ? 1 : far) * (1 - 0.5 * airK));', 'airport glow');
    s = rep(s, 'm.color.copy(c).lerp(hazeCol, h);', 'm.color.copy(c).multiplyScalar(1 - 0.5 * airK).lerp(hazeCol, h);', 'airport haze');
    s = rep(s, '    setDistance(cam, fogColor, t);\n    if (rgl', '    setDistance(cam, fogColor, t); const ak = Math.round((globalThis.__air || 0) * 25) / 25; if (ak !== airK) { airK = ak; airTint(); applyNight(); }\n    if (rgl', 'airport brightness in the air');
    s = rep(s, 'grp.add(PL.group); ap.placards', 'grp.add(PL.group); PL.group.traverse((o) => { if (o.isMesh) for (const m of [].concat(o.material)) signMats.push([m, m.color.clone()]); }); ap.placards', 'signs in the air');
    s = rep(s, '        for (let i = 0; i < 4; i++) { const w = info.papi[i]; colAttr.setXYZ((k * 2 + dir) * 4 + i, 1, w ? 1 : 0.12, w ? 1 : 0.1); }', '        for (let i = 0; i < 4; i++) { const w = info.papi[i], q = (k * 2 + dir) * 4 + i, y1 = w ? 1 : 0.12; if (Math.abs(colAttr.getY(q) - y1) > 0.01) { colAttr.setXYZ(q, 1, y1, w ? 1 : 0.1); papiNew = true; } }', 'PAPI colours');
    s = rep(s, '    colAttr.needsUpdate = true;', '    if (papiNew) { papiNew = false; colAttr.needsUpdate = true; }', 'PAPI upload');
    s = rep(s, '  const updatePapi = (eye) => {', '  let papiNew = true; const updatePapi = (eye) => {', 'PAPI flag'); return { contents: s, loader: 'js' }; });
  // see-through bands drawn from both sides at once instead of back and front apart
  b.onLoad({ filter: /web\/src\/glb-aircraft\.js$/ }, (a) => { let s = fs.readFileSync(a.path, 'utf8'); s = rep(s, 'const TRIM_BAND = new THREE.MeshBasicMaterial({', 'const TRIM_BAND = new THREE.MeshBasicMaterial({ forceSinglePass: true,', 'edge bands in one pass'); return { contents: s, loader: 'js' }; });
  b.onLoad({ filter: /web\/src\/hud\.js$/ }, (a) => ({ contents: rep(fs.readFileSync(a.path, 'utf8'), 'if (v.z > 1 || v.z < -1) return null;', 'if (v.z > 1 || v.z < 0) return null;', 'HUD behind-camera test for reversed depth'), loader: 'js' }));
  b.onLoad({ filter: /web\/src\/(landcover|houses)\.js$/ }, (a) => ({ contents: fs.readFileSync(a.path, 'utf8').replace(/const bin = atob\(s\), u = new Uint8Array\(bin\.length\);[^}]*?return u;/, 'return __unb64(s);').replace(/const b = atob\(s\), u = new Uint8Array\(b\.length\);[^}]*?return u;/, 'return __unb64(s);'), loader: 'js' }));
  const assets = path.join(here, '../build/assets'); b.onLoad({ filter: /web\/src\/saves\.js$/ }, (a) => ({ contents: fs.readFileSync(a.path, 'utf8').replace(/this browser's saves folder/g, 'the saves folder of the Mac app'), loader: 'js' })); fs.rmSync(assets, { recursive: true, force: true }); fs.mkdirSync(assets, { recursive: true });
  b.onLoad({ filter: /\.glb$/ }, (a) => { const n = path.basename(a.path); fs.copyFileSync(a.path, path.join(assets, n)); return { contents: `export default globalThis.__native.asset(${JSON.stringify(n)});`, loader: 'js' }; });
  b.onLoad({ filter: /web\/src\/gen\/(dem|landcover|aerodromes|houses|routemap-data)\.js$/ }, (a) => { const m = /export const (\w+) = ([\s\S]*?);\s*$/.exec(fs.readFileSync(a.path, 'utf8')), n = path.basename(a.path) + 'on'; JSON.parse(m[2]); fs.writeFileSync(path.join(assets, n), m[2]); return { contents: `export const ${m[1]} = JSON.parse(globalThis.__native.assetText(${JSON.stringify(n)}));`, loader: 'js' }; });
  b.onEnd(() => console.log('patches:', Object.keys(hits).join(', ')));
} };
const r = await esbuild.build({ entryPoints: [path.join(here, 'app.js')], bundle: true, format: 'iife', minify: false, target: 'es2022', outfile: path.join(here, '../build/game.js'), loader: { '.glb': 'binary', '.html': 'text' }, legalComments: 'none', plugins: [patch], nodePaths: [web + '/node_modules'], logLevel: 'error' });
// the page for the menu layer: the game's own styles, nothing of its code
const tpl = fs.readFileSync(web + '/template.html', 'utf8'), out = path.join(here, '../build/assets');
fs.writeFileSync(out + '/page.html', '<!DOCTYPE html><html><head><meta charset="utf-8">' + tpl.slice(tpl.indexOf('<style>'), tpl.indexOf('</style>')) + '\nhtml,body{background:transparent!important} #menu-bg .bg{transition:none!important} .modes{grid-template-columns:1fr 1fr 1fr} #fr-tods{display:flex;flex-wrap:wrap;gap:6px} #pane-free .btn{width:auto} #fr-back{width:100%!important;padding:4px}\n</style></head><body><script>' + fs.readFileSync(path.join(here, '../page/client.js'), 'utf8') + '</script></body></html>');
for (const f of fs.readdirSync(web + '/assets')) if (/^main_menu_background_\d+\.jpg$/.test(f)) fs.copyFileSync(web + '/assets/' + f, out + '/' + f);
console.log('build/game.js', (fs.statSync(path.join(here, '../build/game.js')).size / 1048576).toFixed(1), 'MB');
