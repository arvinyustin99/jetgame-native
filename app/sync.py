#!/usr/bin/env python3
"""Brings the web game's newest working copy into the Mac app: python3 sync.py [--check]
Reads the project only. The app is replaced at the end, after the tests have passed; else everything stays as it was."""
import json, os, re, shutil, subprocess, sys, time
APP = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(APP); WEB = ROOT + '/web'; NEW = ROOT + '/web-new'; OLD = ROOT + '/web-old'; GAME = os.path.expanduser('~/Downloads/jetgame'); K = APP + '/kul-kno/'
SKIP = ['.git', 'node_modules', 'dist', 'docs', 'preview', '.claude', '.DS_Store', '/data/charts', '/tools/out']
OURS = {'data/extra_flight_routes.csv', 'data/route_waypoints_extra.json', 'tools/real-routes.mjs', 'src/gen/procedures-data.js', 'src/gen/routemap-data.js'} # hold the KUL-KNO route, or are made from it
def run(c, cwd=APP, t=300): return subprocess.run(c, cwd=cwd, capture_output=True, text=True, timeout=t)
def rsync(a, b, *o): return run(['rsync', '-rlc', *o, *sum((['--exclude', s] for s in SKIP), []), a + '/', b + '/'])
def changed():
    out = rsync(GAME, WEB, '-n', '-i', '--delete').stdout.splitlines(); f = [l.split(' ', 1)[1].strip() for l in out if l[:2] in ('>f', '*d') or l.startswith('*deleting')]
    return [x for x in f if x not in OURS and not x.startswith('data/procedures/enroute/56_') and x not in ('SNAPSHOT.txt', 'routes.sum') and not x.endswith('/')]
def routesum(): return subprocess.run('cat data/extra_flight_routes.csv data/route_waypoints_extra.json tools/real-routes.mjs | shasum', shell=True, cwd=GAME, capture_output=True, text=True).stdout
def last(): 
    try: return open(WEB + '/routes.sum').read()
    except OSError: return ''
c = changed()
if last() != routesum(): c.append('routes')
print(f'{len(c)} files changed' + (': ' + ', '.join(c[:12]) if c else ': the Mac app is up to date'))
if '--check' in sys.argv: sys.exit(1 if c else 0)
if not c and '--force' not in sys.argv: sys.exit(0)
def stop(m): print('STOPPED, the app is as it was: ' + m); shutil.rmtree(NEW, True); sys.exit(2)
shutil.rmtree(NEW, True); os.makedirs(NEW); s0 = routesum(); rsync(GAME, NEW)
time.sleep(1)
if any(l[:2] == '>f' for l in rsync(GAME, NEW, '-n', '-i').stdout.splitlines()) or routesum() != s0: stop('the project was saved while copying; another session may be working. Try again in a minute')
# the made-up KUL-KNO route, only in the Mac app (left out once the web game has its own)
P = json.load(open(K + 'pieces.json')); f = NEW + '/data/extra_flight_routes.csv'; csv = open(f, newline='').read()
if '\nKUL-KNO,' not in csv:
    nl = '\r\n' if '\r\n' in csv else '\n'; open(f, 'w', newline='').write(csv.rstrip('\r\n') + nl + nl.join(P['csv']) + nl)
    for n in ('56_WMKK_WIMM.json', '56_WIMM_WMKK.json'): shutil.copy(K + n, NEW + '/data/procedures/enroute/' + n)
    f = NEW + '/data/route_waypoints_extra.json'; d = json.load(open(f)); d['routes'] += P['waypoints']; json.dump(d, open(f, 'w'), indent=1, ensure_ascii=False)
    f = NEW + '/tools/real-routes.mjs'; r = open(f).read(); m = re.search(r"^  '[A-Z]{3}-[A-Z]{3}': R\(\[", r, re.M)
    if not m or 'MASBO: [' not in r: stop('tools/real-routes.mjs looks different now: the KUL-KNO route needs a look')
    r = r[:m.start()] + '\n'.join(P['real']) + '\n' + r[m.start():]
    if 'PUGER: [' not in r: r = r.replace('MASBO: [', P['puger'] + ', MASBO: [', 1)
    open(f, 'w').write(r)
open(NEW + '/routes.sum', 'w').write(s0); open(NEW + '/SNAPSHOT.txt', 'w').write(time.ctime() + '\n')
same = open(GAME + '/package.json').read() == open(WEB + '/package.json').read()
if not same: stop('package.json changed: the web copy needs its packages installed again')
os.symlink(WEB + '/node_modules', NEW + '/node_modules'); r = run(['node', 'build.mjs', '--dev'], NEW)
if r.returncode: stop('the web build failed:\n' + r.stderr[-1500:])
os.remove(NEW + '/node_modules'); shutil.rmtree(OLD, True); os.rename(WEB, OLD); os.rename(NEW, WEB); os.rename(OLD + '/node_modules', WEB + '/node_modules')
shutil.rmtree(APP + '/build/keep', True); os.path.isdir(APP + '/build/JETLINE.app') and shutil.copytree(APP + '/build/JETLINE.app', APP + '/build/keep')
def back(m): os.rename(WEB + '/node_modules', OLD + '/node_modules'); shutil.rmtree(WEB); os.rename(OLD, WEB); run(['./build.sh']); stop(m)
r = run(['./build.sh'])
if r.returncode or 'error' in r.stdout.lower(): back('the app build failed (a file in js/patches may need a look):\n' + (r.stderr + r.stdout)[-1500:])
r = subprocess.run('LIMIT=480 ./t.sh flight --checktiles', shell=True, cwd=APP, capture_output=True, text=True); log = open(APP + '/out/flight.log').read()
if 'SHADER ' in log: back('a shader does not compile for Metal, so what it draws would be missing (js/shaders may need a look):\n' + log[log.index('SHADER '):][:900])
if 'errors 0' not in log or 'END results failed null' not in log or 'TILES WRONG' in log: back('the test flight KUL to KNO failed, see out/flight.log')
shutil.rmtree(OLD); shutil.rmtree(APP + '/build/keep', True); print('OK, the Mac app has the newest web version.', [l for l in log.splitlines() if 'END' in l][0][:60], [w for w in log.split() if w == 'S'][:1])
