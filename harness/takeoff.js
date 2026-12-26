// KUL take-off on autopilot, 50 s of flight at 60 steps a second; ms a frame, waiting for the GPU each time
window.__jlAutopilot=true; await start({ap:'KUL',mode:'takeoff',rw:'32R',proc:'0'}); 
const F=[],tt=[]; let t0=performance.now(); let fly=0;
for(let i=0;i<3000;i++){ const [c,t]=step(1000/60); F.push(t); tt.push(c); if(performance.now()-t0>55000)break; if(!g.ac.onGround) fly++; }
const B=F.slice(5), worst=B.map((x,i)=>[x,+((i+5)/60).toFixed(1)]).sort((a,b)=>b[0]-a[0]).slice(0,6);
const o=JSON.stringify({cfg:CFG,frames:F.length,first:F.slice(0,3),mean:r1(B.reduce((a,b)=>a+b)/B.length),cpuMean:r1(tt.slice(5).reduce((a,b)=>a+b)/B.length),median:med(B),p99:pct(B,.99),over16:B.filter(x=>x>16.7).length,over33:B.filter(x=>x>33.4).length,worst,airborne:fly,alt:Math.round(g.ac.agl/0.3048),state:g.state});
await shot('takeoff-end-'+CFG.lines+'.png'); return o;
