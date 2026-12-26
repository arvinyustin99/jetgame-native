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
