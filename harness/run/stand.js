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
await start({ap:'KUL',mode:'taxi',rw:'32R',gate:'random'}); for(let i=0;i<60;i++) step();
const V={base720:{lines:720,aa:0,rev:false,pix:true},p1440:{lines:1440,aa:0,rev:false,pix:false},p1440aa:{lines:1440,aa:4,rev:false,pix:false},p1440rev:{lines:1440,aa:0,rev:true,pix:false},p1440revaa:{lines:1440,aa:4,rev:true,pix:false}};
const R={}; for(const k in V){ use(V[k]); for(let i=0;i<25;i++) step(); R[k]={cpu:[],tot:[]}; await shot('stand-'+k+'.png'); }
g.paused=true;
for(let q=0;q<5;q++) for(const k in V){ use(V[k]); for(let i=0;i<8;i++) step(); for(let i=0;i<30;i++){ const [c,t]=step(); R[k].cpu.push(c);R[k].tot.push(t);} }
const o={}; for(const k in V){ use(V[k]); step(); const s=g.renderer.domElement; o[k]={size:s.width+'x'+s.height,cpu:r1(med(R[k].cpu)),total:r1(med(R[k].tot)),p99:r1(pct(R[k].tot,.99)),calls:g.renderer.info.render.calls,tris:g.renderer.info.render.triangles,gl:g.renderer.getContext().getError()}; }
const c=g.camera.position; return JSON.stringify({stage:g.stage.name,cam:[c.x,c.y,c.z].map(Math.round),o},null,1);
