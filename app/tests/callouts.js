// the callouts: all recorded, and each one in the mix within 30 ms of being asked for (run with --audio: rendered, not heard)
for (let i = 0; i < 5; i++) { frame(1); await sleep(2); } g.audio.init(); g.audio.muted = false; g.audio.speech = true; g.audio.readyVoice(); await sleep(14000);
for (const t of ['V one', 'Rotate', 'V two', 'One thousand', 'Five hundred', '100', '50', '40', '30', '20', '10', 'PULL UP', 'SINK RATE', 'TOO LOW GEAR', 'BANK ANGLE', 'GLIDESLOPE']) { g.audio.say(t); await sleep(5); }
// timing: silence 0.2 s, V one, 0.3 s later Rotate cuts it, 1 s on; tests/callouts.py reads the starts from the file
N.audRender(3); N.audSave('callouts-skip'); N.audRender(0.2); g.audio.say('V one'); N.audRender(0.3); g.audio.say('Rotate'); N.audRender(1); N.audSave('callouts');
log('END errors', globalThis.__errors || 0);
