// Original music for JETLINE for Mac. Every note is written below and every sound is computed here: no samples, no
// imported files, no existing tunes. node compose.mjs [name] -> build/music/<name>.wav (then .m4a). Each piece loops without a gap.
import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process';
const SR = 44100, TAU = Math.PI * 2, out = path.join(path.dirname(new URL(import.meta.url).pathname), '../build/music'); fs.mkdirSync(out, { recursive: true });
const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const midi = (n) => { const m = /^([A-G])([#b]?)(-?\d)$/.exec(n); return 12 * (+m[3] + 1) + PC[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0); };
const hz = (m) => 440 * 2 ** ((m - 69) / 12);
const Q = { maj9: [4, 7, 11, 14], maj7: [4, 7, 11, 12], m9: [3, 7, 10, 14], m7: [3, 7, 10, 12], '9': [4, 10, 14, 19], '13': [4, 10, 14, 21], sus9: [5, 10, 14, 19], add9: [4, 7, 12, 14], '6': [4, 7, 9, 14], sus2: [2, 7, 12, 14], m11: [3, 10, 14, 17], '#11': [4, 11, 14, 18] };
const chord = (s) => { const m = /^([A-G][#b]?)([^/]*)(?:\/([A-G][#b]?))?$/.exec(s), r = midi(m[1] + '3'), lo = 55; let v = Q[m[2]].map((i) => r + i); v = v.map((n) => { while (n < lo) n += 12; while (n > lo + 16) n -= 12; return n; }).sort((a, b) => a - b); let b = midi((m[3] || m[1]) + '2'); if (b > 43) b -= 12; return { v: [...new Set(v)], b }; };

// ------------------------------------------------------------------ the pieces
// chords: one per bar. tune: bars of note.length (sixteenths), "_" rests. parts: which instruments play in each 8-bar section
const PIECES = {
  taxi_out: { title: 'Brakes Released', bpm: 98, swing: 0.1, sections: 4,
    chords: ['Dmaj9', 'B7:m9', 'Gmaj9', 'A7:sus9', 'Dmaj9', 'F#7:m7', 'Em9', 'A7:13', 'Gmaj9', 'F#7:m7', 'Em9', 'Dmaj9', 'Gmaj9', 'G#7:m7', 'Em9/A', 'A7:sus9'],
    tune: ['_.4 F#5.2 A5.2 _.2 E5.6', 'D5.3 C#5.3 A4.6 _.4', '_.4 B4.2 D5.2 F#5.4 E5.4', 'E5.6 D5.2 B4.8', '_.4 F#5.2 A5.2 _.2 C#6.6', 'B5.3 A5.3 E5.6 _.4', 'G5.4 F#5.2 E5.2 D5.4 B4.4', 'C#5.10 _.6', 'B5.6 A5.2 F#5.8', 'E5.3 F#5.3 A5.10', 'G5.6 F#5.2 D5.8', 'E5.3 D5.3 A4.10', 'B4.4 D5.4 F#5.4 A5.4', 'G#5.6 F#5.2 D#5.8', 'E5.4 G5.4 B5.8', 'A5.12 _.4'],
    bass: 'x..x..o...x.o...', kick: 'x.....x...x.....', snare: '....r.......r..r', hat: 'x.xxx.xxx.xxx.xx', comp: '..x...x....x....', lead: 'vibes', arp: null, pad: 0.55, parts: ['b h c', 'b h c k s m', 'b h c k s m p', 'b h c k s p'] },
  climb: { title: 'Positive Rate', bpm: 122, swing: 0, sections: 4,
    chords: ['Eadd9', 'Eadd9', 'Aadd9/E', 'Aadd9', 'C#7:m7', 'Badd9', 'Amaj9', 'Bsus2', 'Eadd9', 'G#7:m7', 'Amaj9', 'Badd9', 'C#7:m9', 'Amaj9', 'F#7:m9', 'Bsus2'],
    tune: ['B4.6 E5.6 F#5.4', 'G#5.12 _.4', 'A5.6 G#5.6 E5.4', 'F#5.8 E5.4 C#5.4', 'E5.6 G#5.6 B5.4', 'A#5.4 B5.4 F#5.8', 'G#5.6 E5.6 C#5.4', 'F#5.12 _.4', 'G#5.6 B5.6 E6.4', 'D#6.6 B5.6 G#5.4', 'C#6.6 B5.6 A5.4', 'B5.8 F#5.8', 'E5.4 G#5.4 B5.4 D#6.4', 'C#6.8 B5.4 G#5.4', 'A5.6 G#5.6 E5.4', 'F#5.16'],
    bass: 'x.x.x.x.x.x.x.o.', kick: 'x...x...x...x...', snare: '....x.......x...', hat: '..x...x...x...x.', comp: null, lead: 'lead', arp: [0, 2, 1, 3, 2, 4, 3, 1], pad: 0.8, parts: ['b a p', 'b a p k h m', 'b a p k h s m', 'b a p k h s m'] },
  cruise: { title: 'Three Four Zero', bpm: 74, swing: 0, sections: 3,
    chords: ['Fmaj9', 'Fmaj9', 'Ebmaj9', 'Ebmaj9', 'Dbmaj9', 'Dbmaj9', 'C7:sus9', 'C7:sus9', 'Abmaj9', 'Abmaj9', 'Bb7:m9', 'Bb7:m9', 'Dbmaj9', 'Eb6', 'Fsus2', 'Fmaj9'],
    tune: ['_.8 C5.8', 'E5.12 G5.4', '_.4 F5.12', 'D5.10 Bb4.6', '_.8 Ab4.8', 'C5.8 F5.8', 'G5.16', '_.16', '_.8 Eb5.8', 'G5.12 C6.4', 'Bb5.16', 'F5.8 Db5.8', 'Eb5.12 F5.4', 'G5.8 Bb5.8', 'C6.16', '_.16'],
    bass: 'x...............', kick: null, snare: null, hat: null, comp: null, lead: 'flute', arp: [0, 1, 2, 3, 4, 3, 2, 1], arpDiv: 2, pad: 1.25, parts: ['p a b', 'p a b m', 'p a b m'] },
  descent: { title: 'Top of Descent', bpm: 90, swing: 0.06, sections: 4,
    chords: ['G7:m9', 'Ebmaj9', 'Bbmaj9', 'F6', 'C7:m9', 'G7:m7', 'Abmaj9', 'D7:sus9', 'Ebmaj9', 'Dm7:x', 'C7:m9', 'Bbmaj9', 'Abmaj9', 'Ebmaj9/G', 'C7:m11', 'D7:sus9'],
    tune: ['D5.6 Bb4.2 A4.8', 'G4.4 Bb4.4 D5.8', '_.4 F5.4 D5.4 C5.4', 'A4.12 _.4', 'G5.6 Eb5.2 D5.8', 'Bb4.4 D5.4 F5.8', 'Eb5.6 C5.2 Bb4.8', 'A4.12 _.4', 'G5.4 Bb5.4 A5.4 F5.4', 'E5.6 F5.2 A5.8', 'G5.4 Eb5.4 D5.4 C5.4', 'D5.12 _.4', 'C5.4 Eb5.4 G5.4 Bb5.4', 'Bb5.6 G5.2 F5.8', 'Eb5.4 F5.4 G5.8', 'E5.4 D5.12'],
    bass: 'x.....x...o.....', kick: 'x.........x.....', snare: '........r.......', hat: 'x...x...x...x...', comp: 'x.....x.........', lead: 'vibes', arp: [3, 2, 1, 0], arpDiv: 2, pad: 0.9, parts: ['p c b', 'p c b h m', 'p c b h k s m a', 'p b h m a'] },
  landing: { title: 'Runway in Sight', bpm: 106, swing: 0, sections: 4,
    chords: ['Am9:x', 'Am9:x', 'Fmaj9', 'Fmaj9', 'Dm9:x', 'Dm9:x', 'Esus2', 'E7:sus9', 'Am9:x', 'Cmaj9', 'Gadd9', 'Dm9:x', 'Fmaj9', 'Gadd9', 'Asus2', 'Aadd9'],
    tune: ['E5.12 _.4', 'C5.4 D5.4 E5.8', 'A5.12 _.4', 'G5.4 E5.4 C5.8', 'D5.12 _.4', 'F5.4 E5.4 A4.8', 'B4.16', '_.16', 'E5.8 A5.8', 'G5.8 E5.8', 'D5.8 B5.8', 'A5.8 F5.8', 'C6.8 A5.8', 'B5.8 G5.8', 'B5.8 E5.8', 'C#5.16'],
    bass: 'x.xxx.xxx.xxx.xx', kick: 'x.......x.......', snare: null, hat: '..x...x...x...xx', comp: null, lead: 'glass', arp: [0, 2, 3, 2], pad: 0.9, parts: ['b p', 'b p a k', 'b p a k h m', 'b p a k h m'] },
  taxi_in: { title: 'Doors to Manual', bpm: 84, swing: 0.16, sections: 4,
    chords: ['Gmaj9', 'E7:m9', 'Cmaj9', 'D7:13', 'Gmaj9', 'B7:m7', 'A7:m9', 'D7:sus9', 'Cmaj9', 'B7:m7', 'A7:m9', 'Gmaj9', 'Cmaj9', 'C#7:m7', 'A7:m9', 'D7:13'],
    tune: ['_.2 B4.2 D5.2 G5.6 _.4', 'F#5.3 E5.3 B4.6 _.4', '_.2 G4.2 B4.2 E5.6 D5.4', 'B4.12 _.4', '_.2 D5.2 G5.2 B5.6 _.4', 'A5.3 F#5.3 D5.6 _.4', 'E5.4 G5.2 E5.2 C5.4 B4.4', 'A4.12 _.4', 'E5.6 G5.2 B5.8', 'A5.3 F#5.3 D5.10', 'C5.4 E5.4 G5.4 B5.4', 'A5.6 G5.2 D5.8', 'E5.6 D5.2 B4.8', 'E5.3 G#5.3 B5.10', 'A5.4 G5.4 E5.4 C5.4', 'B4.12 _.4'],
    bass: 'x.....x.x.....o.', kick: 'x......x..x.....', snare: '....r.......r...', hat: 'x.x.x.x.x.x.x.x.', comp: 'x......x..x.....', lead: 'soft', arp: null, pad: 0.6, parts: ['c b', 'c b h k s m', 'c b h k s m p', 'c b h k s p'] },
};
const fix = (c) => { const m = /^([A-G][#b]?)(7)?:?(.*)$/.exec(c); if (c.includes(':x')) return c.replace(':x', ''); if (c.includes(':')) { const [a, b] = c.split(':'); return a.replace(/7$/, '') + b; } return c; };

// ------------------------------------------------------------------ sound
let seed = 7; const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff) * 2 - 1;
function render(name, P) {
  const st = 60 / P.bpm / 4, bars = P.sections * 8, n = Math.round(bars * 16 * st * SR), D = [new Float32Array(n), new Float32Array(n)], W = [new Float32Array(n), new Float32Array(n)]; seed = 7; // dry and reverb send, both circular
  const put = (t, dur, pan, send, f) => { const i0 = Math.round(t * SR), m = Math.round(dur * SR), l = Math.cos((pan + 1) * Math.PI / 4), r = Math.sin((pan + 1) * Math.PI / 4); for (let i = 0; i < m; i++) { const v = f(i / SR, i), j = (((i0 + i) % n) + n) % n; D[0][j] += v * l; D[1][j] += v * r; W[0][j] += v * l * send; W[1][j] += v * r * send; } };
  const env = (t, a, d, end, r) => (t < a ? t / a : Math.exp(-(t - a) / d)) * (t > end ? Math.max(0, 1 - (t - end) / r) : 1);
  const I = {
    ep(t, m, len, v, pan) { const f = hz(m); put(t, len + 1.2, pan, 0.35, (x) => { const e = env(x, 0.004, 0.9, len, 1.2); return v * e * Math.sin(TAU * f * x + (0.9 * Math.exp(-x * 5) + 0.25) * Math.sin(TAU * f * x) + 0.35 * Math.exp(-x * 14) * Math.sin(TAU * f * 7 * x)) * (1 + 0.12 * Math.sin(TAU * 4.3 * x)); }); },
    pad(t, m, len, v, pan) { const f = hz(m), ph = [0, 1, 2].map(() => Math.abs(rnd())), df = [0.9965, 1, 1.0038].map((k) => (f * k) / SR); let a = 0, b = 0; put(t, len + 1.6, pan, 0.6, (x) => { let s = 0; for (let k = 0; k < 3; k++) { ph[k] = (ph[k] + df[k]) % 1; s += 2 * ph[k] - 1; } const g = 1 - Math.exp(-TAU * (650 + 350 * Math.sin(TAU * 0.11 * (t + x))) / SR); a += g * (s - a); b += g * (a - b); const e = Math.min(1, x / 1.1) * (x > len ? Math.max(0, 1 - (x - len) / 1.6) : 1); return v * b * e; }); },
    bass(t, m, len, v) { const f = hz(m); let a = 0, ph = 0; put(t, len + 0.08, 0, 0.03, (x) => { ph = (ph + f / SR) % 1; const g = 1 - Math.exp(-TAU * (180 + 900 * Math.exp(-x * 9)) / SR); a += g * (4 * Math.abs(ph - 0.5) - 1 + 0.4 * (2 * ph - 1) - a); return v * (a * 0.7 + 0.75 * Math.sin(TAU * f * x)) * env(x, 0.006, 1.4, len, 0.08); }); },
    arp(t, m, len, v, pan) { const f = hz(m); let a = 0, ph = 0; put(t, 0.7, pan, 0.45, (x) => { ph = (ph + f / SR) % 1; const g = 1 - Math.exp(-TAU * (500 + 2600 * Math.exp(-x * 14)) / SR); a += g * (4 * Math.abs(ph - 0.5) - 1 + 0.35 * (2 * ph - 1) - a); return v * a * env(x, 0.003, 0.16, 0.6, 0.1); }); },
    vibes(t, m, len, v) { const f = hz(m); put(t, len + 1.4, 0.12, 0.5, (x) => v * env(x, 0.003, 0.8, len + 0.2, 1.2) * (Math.sin(TAU * f * x) + 0.28 * Math.exp(-x * 6) * Math.sin(TAU * f * 3.98 * x) + 0.1 * Math.exp(-x * 20) * Math.sin(TAU * f * 9.2 * x)) * (1 + 0.16 * Math.sin(TAU * 5 * x))); },
    glass(t, m, len, v) { const f = hz(m); put(t, len + 2, -0.1, 0.7, (x) => v * env(x, 0.02, 1.6, len, 2) * (Math.sin(TAU * f * x + 0.7 * Math.exp(-x * 2) * Math.sin(TAU * f * 2.003 * x)) + 0.25 * Math.sin(TAU * f * 2 * x) * Math.exp(-x * 1.5))); },
    flute(t, m, len, v) { const f = hz(m); let ph = 0, nz = 0; put(t, len + 0.6, 0, 0.75, (x) => { ph += (TAU * f * (1 + 0.0045 * Math.min(1, x / 0.7) * Math.sin(TAU * 4.7 * x))) / SR; nz += 0.12 * (rnd() - nz); const e = Math.min(1, x / 0.16) * (x > len ? Math.max(0, 1 - (x - len) / 0.6) : 1); return v * e * (Math.sin(ph) + 0.22 * Math.sin(2 * ph) + 0.07 * Math.sin(3 * ph) + 0.18 * nz); }); },
    soft(t, m, len, v) { const f = hz(m); let a = 0, ph = 0; put(t, len + 0.35, 0.08, 0.45, (x) => { ph = (ph + (f * (1 + 0.004 * Math.min(1, x / 0.5) * Math.sin(TAU * 5.1 * x))) / SR) % 1; const g = 1 - Math.exp(-TAU * (900 + 900 * Math.exp(-x * 4)) / SR); a += g * (4 * Math.abs(ph - 0.5) - 1 + 0.5 * (2 * ph - 1) - a); return v * a * Math.min(1, x / 0.03) * (x > len ? Math.max(0, 1 - (x - len) / 0.35) : 1) * (0.75 + 0.25 * Math.exp(-x * 3)); }); },
    lead(t, m, len, v) { const f = hz(m); let a = 0, b = 0, p = 0, q = 0.3; put(t, len + 0.3, 0, 0.5, (x) => { const k = f * (1 + 0.005 * Math.min(1, x / 0.4) * Math.sin(TAU * 5.4 * x)); p = (p + k * 0.998 / SR) % 1; q = (q + k * 1.003 / SR) % 1; const g = 1 - Math.exp(-TAU * 2100 / SR); a += g * (p + q - 1 + 0.5 * (p < 0.5 ? 0.5 : -0.5) - a); b += g * (a - b); return v * 1.3 * b * Math.min(1, x / 0.02) * (x > len ? Math.max(0, 1 - (x - len) / 0.3) : 1); }); },
    kick(t, v) { put(t, 0.35, 0, 0.02, (x) => v * Math.sin(TAU * (46 * x + 3.1 * (1 - Math.exp(-x * 34)))) * Math.exp(-x * 11) * Math.min(1, x * 900)); },
    snare(t, v) { let a = 0; put(t, 0.25, -0.05, 0.3, (x) => { const w = rnd(); a += 0.35 * (w - a); return v * ((w - a) * 0.6 * Math.exp(-x * 20) + 0.5 * Math.sin(TAU * 185 * x) * Math.exp(-x * 26)); }); },
    rim(t, v) { put(t, 0.09, -0.2, 0.35, (x) => v * (Math.sin(TAU * 1650 * x) + 0.6 * Math.sin(TAU * 2410 * x)) * Math.exp(-x * 75)); },
    hat(t, v) { let a = 0, b = 0; put(t, 0.09, 0.3, 0.08, (x) => { const w = rnd(); a += 0.6 * (w - a); const h = w - a; b += 0.6 * (h - b); return v * (h - b) * Math.exp(-x * 55) * Math.min(1, x * 1500); }); },
  };
  const ch = P.chords.map((c) => chord(fix(c)));
  for (let bar = 0; bar < bars; bar++) {
    const sec = Math.floor(bar / 8), on = new Set(P.parts[sec].split(' ')), c = ch[bar % 16], T = bar * 16, at = (s) => (T + s + (s % 2 ? P.swing * 2 : 0)) * st, hit = (pat, f) => { if (pat) [...pat].forEach((q, s) => q !== '.' && f(s, q)); };
    if (on.has('p')) c.v.forEach((m, i) => I.pad(at(0), m, 15 * st, 0.034 * P.pad, (i / (c.v.length - 1)) * 1.2 - 0.6));
    if (on.has('b')) { const S = [...P.bass].map((q, s) => [q, s]).filter((q) => q[0] !== '.'); S.forEach(([q, s], i) => { const e = i + 1 < S.length ? S[i + 1][1] : 16; I.bass(at(s), c.b + (q === 'o' ? 7 : 0), Math.min(e - s, 12) * st * 0.88, 0.17); }); }
    if (on.has('c')) hit(P.comp, (s) => c.v.forEach((m, i) => I.ep(at(s) + i * 0.006, m, 2.6 * st, 0.052, i * 0.25 - 0.4)));
    if (on.has('a')) { const d = P.arpDiv || 1; for (let s = 0; s < 16; s += d) { const k = P.arp[(s / d) % P.arp.length], m = c.v[k % c.v.length] + 12 * (1 + Math.floor(k / c.v.length)); I.arp(at(s), m, st, 0.05 * (s % 4 ? 0.75 : 1), Math.sin(s * 1.3) * 0.6); } }
    if (on.has('k')) hit(P.kick, (s) => I.kick(at(s), 0.3)); if (on.has('s')) hit(P.snare, (s, q) => (q === 'r' ? I.rim(at(s), 0.05) : I.snare(at(s), 0.13))); if (on.has('h')) hit(P.hat, (s) => I.hat(at(s) + rnd() * 0.002, s % 4 ? 0.055 : 0.08));
    if (on.has('m')) { let s = 0; for (const w of P.tune[bar % 16].split(' ')) { const [a, l] = w.split('.'); if (a !== '_') I[P.lead](at(s), midi(a), +l * st * 0.93, { vibes: 0.115, lead: 0.085, flute: 0.085, glass: 0.085, soft: 0.1 }[P.lead]); s += +l; } if (s !== 16) throw new Error(`${name} bar ${bar % 16}: ${s}`); }
  }
  // reverb: 8 damped feedback delays; run twice round the loop so its tail joins the start
  const L = [1557, 1617, 1491, 1422, 1277, 1356, 1188, 1116].map((k) => Math.round(k * 1.55)), B = L.map((k) => new Float32Array(k)), lp = new Float32Array(8), pos = new Int32Array(8), R = [new Float32Array(n), new Float32Array(n)];
  for (let pass = 0; pass < 2; pass++) for (let i = 0; i < n; i++) { let l = 0, r = 0, sum = 0; const o = []; for (let k = 0; k < 8; k++) { const v = B[k][pos[k]]; lp[k] += 0.55 * (v - lp[k]); o[k] = lp[k]; sum += lp[k]; if (k & 1) r += lp[k]; else l += lp[k]; } for (let k = 0; k < 8; k++) { B[k][pos[k]] = W[k & 1][i] * 0.35 + (o[k] - sum * 0.25) * 0.86; if (++pos[k] === L[k]) pos[k] = 0; } R[0][i] = l * 0.5; R[1][i] = r * 0.5; }
  // level: same loudness for every piece, soft peaks
  let e = 0; for (const c of [0, 1]) for (let i = 0; i < n; i++) { D[c][i] += R[c][i]; e += D[c][i] ** 2; } const g = 0.13 / Math.sqrt(e / n / 2); let pk = 0; const pcm = Buffer.alloc(44 + n * 4);
  pcm.write('RIFF', 0); pcm.writeUInt32LE(36 + n * 4, 4); pcm.write('WAVEfmt ', 8); pcm.writeUInt32LE(16, 16); pcm.writeUInt16LE(1, 20); pcm.writeUInt16LE(2, 22); pcm.writeUInt32LE(SR, 24); pcm.writeUInt32LE(SR * 4, 28); pcm.writeUInt16LE(4, 32); pcm.writeUInt16LE(16, 34); pcm.write('data', 36); pcm.writeUInt32LE(n * 4, 40);
  let clip = 0; for (let i = 0; i < n; i++) for (const c of [0, 1]) { const x = D[c][i] * g; pk = Math.max(pk, Math.abs(x)); if (Math.abs(x) > 1) clip++; pcm.writeInt16LE(Math.round(Math.tanh(x * 0.9) / 0.9 * 0.88 * 32767), 44 + i * 4 + c * 2); }
  const jump = Math.abs(D[0][0] - D[0][n - 1]) * g, w = path.join(out, name + '.wav'); fs.writeFileSync(w, pcm); execFileSync('afconvert', ['-f', 'm4af', '-d', 'aac', '-b', '160000', w, path.join(out, name + '.m4a')]); fs.unlinkSync(w);
  console.log(`${name.padEnd(9)} "${P.title}" ${P.bpm} bpm ${(n / SR).toFixed(1)} s, peak ${pk.toFixed(2)}, clipped ${clip}, step at the loop ${jump.toFixed(3)}, ${(fs.statSync(path.join(out, name + '.m4a')).size / 1024).toFixed(0)} KB`);
}
for (const [k, p] of Object.entries(PIECES)) if (!process.argv[2] || process.argv[2] === k) render(k, p);
