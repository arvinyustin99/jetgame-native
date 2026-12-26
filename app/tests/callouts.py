# reads out/callouts/callouts.wav (tests/callouts.js): V one asked for at 0.200 s, Rotate at 0.500 s
import array, subprocess, sys, wave
f = sys.argv[1]; subprocess.run(["afconvert", "-f", "WAVE", "-d", "LEI16", "-c", "1", f, f + ".16.wav"], check=True)
w = wave.open(f + ".16.wav"); r = w.getframerate(); x = array.array("h", w.readframes(w.getnframes())); n = r // 200
e = [max(abs(v) for v in x[i:i + n]) for i in range(0, len(x) - n, n)]
print("loudness every 5 ms:", *(f"{k * 5}:{v}" for k, v in enumerate(e) if 180 <= k * 5 <= 300 or 480 <= k * 5 <= 600))
print("first sound at", next(k * 5 for k, v in enumerate(e) if v > 60), "ms, peak", max(e))
