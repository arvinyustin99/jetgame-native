// for tests with --web: runs frames, clicks in the real page, takes its picture
const run = async (ms) => { const e = N.now() + ms; while (N.now() < e) { frame(0); await sleep(12); } };
const click = async (q, ms = 250) => { N.webEval(`(()=>{const e=document.querySelector(${JSON.stringify(q)}); if(!e) return 'no element ${q.replace(/['"]/g, '')}'; e.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true})); e.click();})()`); await run(ms); };
const pick = async (q, v, ms = 250) => { N.webEval(`(()=>{const e=document.querySelector(${JSON.stringify(q)}); if(!e) return 'no element'; e.value=${JSON.stringify(v)}; for(const t of ['input','change']) e.dispatchEvent(new Event(t,{bubbles:true}));})()`); await run(ms); };
const shotW = async (n) => { await run(400); N.webShot(n); await run(350); };
await run(1500); log('page up', __web.up, 'shown', __web.shown, 'mode', g.menuMode, 'errors', globalThis.__errors || 0); await shotW('1-free');
await pick('#fr-from', 'CGK'); await pick('#fr-to', 'SIN'); await click('#fr-tods [data-id="night"]'); await click('#aircraft [data-ac="a359"]'); log('free', JSON.stringify(__app.free), 'type', g.scenarioAircraft); await shotW('2-free-cgk');
await click('#tab-scn'); await shotW('3-scenario'); await click('#tab-pil'); await shotW('4-pilot-new'); await click('#btn-career'); log('career', JSON.stringify(g.records.career)); await run(2500); await shotW('5-pilot');
await click('#btn-routemap', 800); await shotW('6-map'); await click('.rm-route', 1500); await shotW('7-map-route'); log('map size', g.routeMap.W, g.routeMap.H, 'route', g.routeMap.sel.route && g.routeMap.sel.route.id); await click('#rm-close');
await click('#btn-records'); await click('#btn-save-now', 600); await shotW('8-records'); log(document.querySelector('#rec-msg').textContent, '|', document.querySelector('#sv-list').textContent.slice(0, 90)); await click('#btn-records-close');
await click('#lv-add', 3000); await shotW('9-designer'); N.shot('9-designer-3d'); await click('#le-cancel'); await click('#btn-exit'); await shotW('10-exit'); await click('#btn-exit-cancel'); log('errors', globalThis.__errors || 0, 'mem', st().memMB);
