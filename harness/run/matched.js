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
// The two places of the comparison, and the "matched" scene: what both the web version and the Metal slice draw.
const KUL=()=>g.airport('KUL');
const spot=async(n)=>{ const A=KUL();
  if(n==='air'){ const c=A.toWorld(-1500,-700), t=A.toWorld(0,600); g.debugCam={x:c.x,y:A.elev+90,z:c.z,tx:t.x,ty:A.elev,tz:t.z}; }
  g.paused=true; for(let i=0;i<150;i++) step(); };
// lights, sprites, line segments and cloud puffs are not in the Metal slice; hide them here as well
const matched=(spots)=>{ const hid=[]; g.scene.traverse(o=>{ const M=[].concat(o.material||[])[0]; if(!o.visible) return; if(o.isSprite||o.isPoints||o.isLine||(M&&M.isShaderMaterial&&o!==g.world.sky)||(spots===false&&o.isSpotLight)) { o.visible=false; hid.push(o); } }); return ()=>hid.forEach(o=>o.visible=true); };
// Same objects as the Metal slice, drawing only (no game logic). Blocks of 20 frames, because the clock here has 1 ms steps.
await start({ap:'KUL',mode:'taxi',rw:'32R',gate:'random'}); for(let i=0;i<60;i++) step();
const V={'720 log':[720,0,false],'1440 log':[1440,0,false],'1440 log 4x':[1440,4,false],'1440 rev 4x':[1440,4,true],'2160 rev 4x':[2160,4,true]};
const out={}; const N=20;
for(const name of ['stand','air']){ await spot(name); 
  for(const scene of ['matched','matched nospot']){ if(scene==='matched'&&name==='air') continue; const undo=matched(scene==='matched'); const R={};
  const go=(k)=>{ const [lines,aa,rev]=V[k]; use({lines,aa,rev,pix:false}); g.renderer.setPixelRatio(lines/720); g.renderer.setSize(innerWidth,innerHeight,false); };
  const one=()=>{ const a=performance.now(); g.render(); const c=performance.now()-a; const gl=g.renderer.getContext(); gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px); return c; };
  for(const k in V){ go(k); for(let i=0;i<15;i++) one(); R[k]=[[],[]]; }
  for(let q=0;q<6;q++) for(const k in V){ go(k); for(let i=0;i<6;i++) one(); let c=0; const a=performance.now(); for(let i=0;i<N;i++) c+=one(); R[k][1].push((performance.now()-a)/N); R[k][0].push(c/N); }
  for(const k in V){ go(k); one(); out[name+' | '+scene+' | '+k]={size:g.renderer.domElement.width,cpu:r1(med(R[k][0])),total:r1(med(R[k][1])),min:r1(Math.min(...R[k][1])),max:r1(Math.max(...R[k][1]))}; }
  undo(); } }
return Object.entries(out).map(([k,v])=>k+'  '+JSON.stringify(v)).join('\n');
