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
const b64=(u)=>new Promise(r=>{ const f=new FileReader(); f.onload=()=>r(f.result.slice(f.result.indexOf(',')+1)); f.readAsDataURL(new Blob([u])); });
const cv=document.createElement('canvas');
await start({ap:'KUL',mode:'taxi',rw:'32R',gate:'random'}); for(let i=0;i<60;i++) step();
use({lines:1440,aa:4,rev:true,pix:false}); const msg=[];
const doSpot=async(name)=>{
  await spot(name); const undo=matched(false); g.render(); 
  const c=document.createElement('canvas'), s=g.renderer.domElement; c.width=s.width;c.height=s.height; c.getContext('2d').drawImage(s,0,0); await save(name+'-web.png',c.toDataURL('image/png').split(',')[1]);
  let off=0, first=true, pend=[], pn=0; const flush=async()=>{ if(!pn)return; const u=new Uint8Array(pn); let o=0; for(const p of pend){u.set(p,o);o+=p.length;} pend=[];pn=0; await save(name+'.bin',await b64(u),!first); first=false; };
  const put=async(a)=>{ const u=new Uint8Array(a.buffer,a.byteOffset,a.byteLength), at=off; for(let i=0;i<u.length;i+=6e6){ const p=u.subarray(i,i+6e6); pend.push(p);pn+=p.length; if(pn>=6e6) await flush(); } off+=u.length; const pad=(4-off%4)%4; if(pad){pend.push(new Uint8Array(pad));pn+=pad;off+=pad;} return at; };
  const texs=[],ti=new Map(),geos=[],gi=new Map(),draws=[];
  const tex=async(t,data)=>{ if(!t||!t.image) return -1; if(ti.has(t)) return ti.get(t); const im=t.image,w=im.width,h=im.height; let d,ch=4;
    if(im.data){ ch=im.data.length/(w*h); d=new Uint8Array(im.data.buffer,im.data.byteOffset,im.data.byteLength); }
    else { cv.width=w;cv.height=h; const x=cv.getContext('2d',{willReadFrequently:true}); x.clearRect(0,0,w,h); x.drawImage(im,0,0); d=x.getImageData(0,0,w,h).data; if(t.flipY){ const q=new Uint8Array(d.length),R=w*4; for(let y=0;y<h;y++) q.set(d.subarray(y*R,y*R+R),(h-1-y)*R); d=q; } }
    const id=texs.length; ti.set(t,id); texs.push({w,h,ch,off:await put(d),srgb:t.colorSpace==='srgb',mip:t.generateMipmaps&&t.minFilter>=1004,near:t.magFilter===1003,rep:t.wrapS===1000,aniso:t.anisotropy}); return id; };
  const geo=async(G)=>{ if(gi.has(G)) return gi.get(G); const A=G.attributes,n=A.position.count,F=new Float32Array(n*12); const get=(k,s,o,def)=>{ const a=A[k]; for(let i=0;i<n;i++) for(let j=0;j<s;j++) F[i*12+o+j]=a&&j<a.itemSize?a.getComponent(i,j):def; };
    get('position',3,0,0); get('normal',3,3,0); get('uv',2,6,0); get('color',3,8,1); get('aReef',1,11,0); const o={n,v:await put(F)}; if(G.index){ o.i=await put(new Uint32Array(G.index.array)); o.ic=G.index.count; } if(!G.boundingSphere) G.computeBoundingSphere(); o.dr=[G.drawRange.start,Math.min(G.drawRange.count,1e9)]; o.s=[...G.boundingSphere.center.toArray(),G.boundingSphere.radius]; const id=geos.length; gi.set(G,id); geos.push(o); return id; };
  const list=[]; g.scene.traverseVisible(o=>{ if(o.isMesh&&o!==g.world.sky&&g.camera.layers.test(o.layers)) list.push(o); });
  for(const o of list){ const Ms=[].concat(o.material); const parts=Array.isArray(o.material)?o.geometry.groups.map(q=>[Ms[q.materialIndex],q.start,q.count]):[[o.material,0,1e9]];
    for(const [m,st,ct] of parts){ if(!m||!m.visible) continue; const mt=m.map; if(mt) mt.updateMatrix();
      const d={g:await geo(o.geometry),st,ct,m:o.matrixWorld.elements.slice(),kind:m.isMeshPhongMaterial?2:m.isMeshLambertMaterial?1:0,color:[...m.color.toArray(),m.opacity],em:m.emissive?m.emissive.toArray().map(x=>x*m.emissiveIntensity):[0,0,0],spec:m.specular?[...m.specular.toArray(),m.shininess]:[0,0,0,1],vc:!!m.vertexColors,flat:!!m.flatShading,side:m.side,tr:m.transparent,add:m.blending===2,dw:m.depthWrite,dt:m.depthTest,at:m.alphaTest,po:m.polygonOffset?[m.polygonOffsetFactor,m.polygonOffsetUnits]:[0,0],ro:o.renderOrder,fog:m.fog!==false,map:await tex(mt),emap:await tex(m.emissiveMap),uv:mt?mt.matrix.elements.slice():[1,0,0,0,1,0,0,0,1],env:!!m.envMap,terrain:m===g.world.chunks.material,sky:m===g.world.skylines.mat,cull:o.frustumCulled};
      if(o.isInstancedMesh){ if(!o.boundingSphere) o.computeBoundingSphere(); d.s=[...o.boundingSphere.center.toArray(),o.boundingSphere.radius]; d.inst=o.count; const I=new Float32Array(o.count*20); for(let i=0;i<o.count;i++){ I.set(o.instanceMatrix.array.subarray(i*16,i*16+16),i*20); const k=o.instanceColor; I[i*20+16]=k?k.array[i*3]:1; I[i*20+17]=k?k.array[i*3+1]:1; I[i*20+18]=k?k.array[i*3+2]:1; } d.io=await put(I); }
      draws.push(d); } }
  const U=g.world.chunks.field.lcSlots.uni, lc=[]; for(const k of ['uLcEast','uLcWorld','uLcMap0','uLcMap1','uLcMap2','uLcMap3']){ const bx=U[k.startsWith('uLcMap')?'uLcBox'+k.slice(6):k+'Box'].value.toArray(); lc.push({t:bx[2]>0?await tex(U[k].value):-1,box:bx}); }
  await flush(); const cam=g.camera,W=g.world,su=W.sky.material.uniforms,V=x=>x.value.toArray?x.value.toArray():x.value;
  const J={cam:{pos:cam.position.toArray(),world:cam.matrixWorld.elements.slice(),px:cam.projectionMatrix.elements[0],py:cam.projectionMatrix.elements[5],near:cam.near,far:cam.far},fog:[g.scene.fog.near,g.scene.fog.far,...g.scene.fog.color.toArray()],hemi:[W.hemi.color.toArray(),W.hemi.groundColor.toArray(),W.hemi.intensity],sun:{c:W.sun.color.toArray(),i:W.sun.intensity,d:W.sun.position.clone().sub(W.sun.target.position).normalize().toArray()},sky:Object.fromEntries(['top','mid','hor','sunDir','glow','glowAmt','sunDisk'].map(k=>[k,V(su[k])])),texs,geos,draws,lc,bytes:off};
  await save(name+'.json',await b64(new TextEncoder().encode(JSON.stringify(J)))); msg.push([name,draws.length,geos.length,texs.length,off]); undo();
};
await doSpot('stand'); await doSpot('air');
return JSON.stringify(msg);
