// Airports half as bright from the air, taxiway lights a quarter (globalThis.__air: 0 on the ground, 1 in the air).
export default [
  {
    name: 'airport tint',
    find: '  let distK = 0, nightK = 0, finalK = 0;',
    replace: `  let airK = 0; const restMats = [], signMats = [], PTS = [lights, papiPts, rwyNightPts, ...rglSets, rabbits[0].p].map((o) => [o.material, o.material.color.clone()]), taxiC = taxiPts.material.color.clone();
  { const seen = new Set(hazeMats.map((q) => q[0])); grp.traverse((o) => { if (o.isMesh) for (const m of [].concat(o.material)) if (m && m.color && !seen.has(m)) { seen.add(m); restMats.push([m, m.color.clone()]); } }); }
  const airTint = () => { const k = 1 - 0.5 * airK; for (const [m, c] of hazeMats) m.color.copy(c).multiplyScalar(k).lerp(hazeCol, 0.7 * distK); for (const L of [restMats, signMats, PTS]) for (const [m, c] of L) m.color.copy(c).multiplyScalar(k); taxiPts.material.color.copy(taxiC).multiplyScalar(1 - 0.75 * airK); };
  let distK = 0, nightK = 0, finalK = 0;`
  },
  {
    name: 'airport glow',
    find: 'm.emissive.copy(c).multiplyScalar(nightK * (rwy ? 1 : far));',
    replace: 'm.emissive.copy(c).multiplyScalar(nightK * (rwy ? 1 : far) * (1 - 0.5 * airK));'
  },
  {
    name: 'airport haze',
    find: 'm.color.copy(c).lerp(hazeCol, h);',
    replace: 'm.color.copy(c).multiplyScalar(1 - 0.5 * airK).lerp(hazeCol, h);'
  },
  {
    name: 'airport brightness in the air',
    find: '    setDistance(cam, fogColor, t);\n    if (rgl',
    replace: '    setDistance(cam, fogColor, t); const ak = Math.round((globalThis.__air || 0) * 25) / 25; if (ak !== airK) { airK = ak; airTint(); applyNight(); }\n    if (rgl'
  },
  {
    name: 'signs in the air',
    find: /grp\.add\(PL\.group\);\s+ap\.placards/,
    replace: 'grp.add(PL.group); PL.group.traverse((o) => { if (o.isMesh) for (const m of [].concat(o.material)) signMats.push([m, m.color.clone()]); }); ap.placards'
  },
  {
    name: 'PAPI colours',
    find: 'colAttr.setXYZ((k * 2 + dir) * 4 + i, 1, w ? 1 : 0.12, w ? 1 : 0.1);',
    replace: `const q = (k * 2 + dir) * 4 + i, green = w ? 1 : 0.12;
          if (Math.abs(colAttr.getY(q) - green) > 0.01) {
            colAttr.setXYZ(q, 1, green, w ? 1 : 0.1);
            papiNew = true;
          }`
  },
  {
    name: 'PAPI upload',
    find: '    colAttr.needsUpdate = true;',
    replace: '    if (papiNew) { papiNew = false; colAttr.needsUpdate = true; }'
  },
  {
    name: 'PAPI flag',
    find: '  const updatePapi = (eye) => {',
    replace: '  let papiNew = true; const updatePapi = (eye) => {'
  }
];
