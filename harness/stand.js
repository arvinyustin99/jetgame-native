await start({ap:'KUL',mode:'taxi',rw:'32R',gate:'random'}); for(let i=0;i<60;i++) step();
const V={base720:{lines:720,aa:0,rev:false,pix:true},p1440:{lines:1440,aa:0,rev:false,pix:false},p1440aa:{lines:1440,aa:4,rev:false,pix:false},p1440rev:{lines:1440,aa:0,rev:true,pix:false},p1440revaa:{lines:1440,aa:4,rev:true,pix:false}};
const R={}; for(const k in V){ use(V[k]); for(let i=0;i<25;i++) step(); R[k]={cpu:[],tot:[]}; await shot('stand-'+k+'.png'); }
g.paused=true;
for(let q=0;q<5;q++) for(const k in V){ use(V[k]); for(let i=0;i<8;i++) step(); for(let i=0;i<30;i++){ const [c,t]=step(); R[k].cpu.push(c);R[k].tot.push(t);} }
const o={}; for(const k in V){ use(V[k]); step(); const s=g.renderer.domElement; o[k]={size:s.width+'x'+s.height,cpu:r1(med(R[k].cpu)),total:r1(med(R[k].tot)),p99:r1(pct(R[k].tot,.99)),calls:g.renderer.info.render.calls,tris:g.renderer.info.render.triangles,gl:g.renderer.getContext().getError()}; }
const c=g.camera.position; return JSON.stringify({stage:g.stage.name,cam:[c.x,c.y,c.z].map(Math.round),o},null,1);
