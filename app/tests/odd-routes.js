// every variant of every route: total against straight distance, and points far off the line (a waypoint with the name of another one)
let n = 0; const D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z) / 1852, bad = {};
for (const r of g.routes) for (const [i, v] of (r.variants || [r]).entries()) { n++; const A = v.fromAp, B = v.toAp, d = D(A, B); if (n === 1) log('box keys', Object.keys(v.boxes[0]).join(','), 'boxes', v.boxes.length); for (const b of v.boxes) { const off = D(A, b) + D(b, B) - d; if (off > 200) (bad[b.name || b.id] ||= []).push(`${r.id}#${i} (+${Math.round(off)} NM, route ${v.distNm} for ${Math.round(d)})`); } }
for (const k of Object.keys(bad)) log('OFF', k, bad[k].join('; ')); log('variants', n);
