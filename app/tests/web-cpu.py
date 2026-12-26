# processor use of the web version in Apple's web view (no window): the test program and the WebKit processes it starts
import subprocess, time
ROOT = '/Users/arviny/Downloads/jetgame-native'
def procs():
    out = subprocess.run(['ps', '-Ao', 'pid,time,comm'], capture_output=True, text=True).stdout.splitlines()[1:]
    d = {}
    for l in out:
        pid, t, comm = l.split(None, 2)
        if 'com.apple.WebKit' in comm or comm.endswith('webrun'):
            m, s = t.split(':')[-2:]
            d[int(pid)] = (int(m) * 60 + float(s), comm.split('/')[-1])
    return d
js = open('/tmp/wc.js').read() + open(ROOT + '/app/tests/web-cpu.js').read()
open(ROOT + '/app/build/_webcpu.js', 'w').write(js)
before = set(procs())
p = subprocess.Popen(['./harness/webrun', 'web/dist/index.html', 'app/build/_webcpu.js', '1512', '860', 'app/out'], cwd=ROOT, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
t0 = time.time(); last = None
while p.poll() is None and time.time() - t0 < 95:
    now = {k: v for k, v in procs().items() if k not in before}; t = time.time()
    if last:
        parts = {}
        for k, (s, c) in now.items():
            if k in last[0]: parts[c] = parts.get(c, 0) + (s - last[0][k][0]) / (t - last[1]) * 100
        print(f'{t - t0:5.0f} s  total {sum(parts.values()):6.1f} %  ', {c.replace("com.apple.WebKit.", ""): round(v, 1) for c, v in parts.items()}, flush=True)
    last = (now, t); time.sleep(4)
if p.poll() is None: p.terminate()
print(p.stdout.read()[-400:])
