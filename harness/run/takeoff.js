const S=ms=>new Promise(r=>setTimeout(r,ms));
for(let i=0;i<240;i++){ if(window.__jl&&__jl.game&&__jl.game.applySound&&__jl.game.state==='menu')break; await S(100);}
const {game:g,CFG,THREE}=__jl;
window.requestAnimationFrame=()=>0; await S(50);
g.initAudio=()=>{}; g.audio.update=()=>{}; g.weather='fair';
const med=a=>a.slice().sort((x,y)=>x-y)[a.length>>1], pct=(a,p)=>a.slice().sort((x,y)=>x-y)[Math.min(a.length-1,Math.floor(a.length*p))], r1=x=>Math.round(x*100)/100;
let T=performance.now(); g.last=T; g.nextFrameT=undefined;
const start=async(o)=>{ const b=g.customForm; g.customForm={...b,...o,seed:7}; await g.startStage(g.customStage()); try{g.boarding.finish()}catch(e){} g.boardingActive=false; };
// one frame of the game; sync waits for the GPU by reading one pixel. Returns [cpu, total] ms
const px=new Uint8Array(4);
const step=(dt=1000/60)=>{ T+=Math.max(dt,1000/CFG.fps+0.01); g.nextFrameT=undefined; const a=performance.now(); g.frame(T); const b=performance.now(); const gl=g.renderer.getContext(); gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px); return [b-a,performance.now()-a]; };
const shot=async(name)=>{ step(); const c=document.createElement('canvas'), s=g.renderer.domElement; g.render(); c.width=s.width;c.height=s.height; c.getContext('2d').drawImage(s,0,0); await save(name,c.toDataURL('image/png').split(',')[1]); };
const use=(cfg)=>{ Object.assign(CFG,cfg); const k=JSON.stringify([cfg.aa,cfg.rev]); g._rs||={}; if(!g._rs[k]){ const c=document.createElement('canvas'); g._rs[k]=g.makeRenderer(CFG,c); } g.renderer=g._rs[k]; g.resize(); };
// KUL take-off on autopilot, 50 s of flight at 60 steps a second; ms a frame, waiting for the GPU each time
window.__jlAutopilot=true; await start({ap:'KUL',mode:'takeoff',rw:'32R',proc:'0'}); 
const F=[],tt=[]; let t0=performance.now(); let fly=0;
for(let i=0;i<3000;i++){ const [c,t]=step(1000/60); F.push(t); tt.push(c); if(performance.now()-t0>55000)break; if(!g.ac.onGround) fly++; }
const B=F.slice(5), worst=B.map((x,i)=>[x,+((i+5)/60).toFixed(1)]).sort((a,b)=>b[0]-a[0]).slice(0,6);
const o=JSON.stringify({cfg:CFG,frames:F.length,first:F.slice(0,3),mean:r1(B.reduce((a,b)=>a+b)/B.length),cpuMean:r1(tt.slice(5).reduce((a,b)=>a+b)/B.length),median:med(B),p99:pct(B,.99),over16:B.filter(x=>x>16.7).length,over33:B.filter(x=>x>33.4).length,worst,airborne:fly,alt:Math.round(g.ac.agl/0.3048),state:g.state});
await shot('takeoff-end-'+CFG.lines+'.png'); return o;
