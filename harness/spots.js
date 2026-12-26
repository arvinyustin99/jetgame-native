// The two places of the comparison, and the "matched" scene: what both the web version and the Metal slice draw.
const KUL=()=>g.airport('KUL');
const spot=async(n)=>{ const A=KUL();
  if(n==='air'){ const c=A.toWorld(-1500,-700), t=A.toWorld(0,600); g.debugCam={x:c.x,y:A.elev+90,z:c.z,tx:t.x,ty:A.elev,tz:t.z}; }
  g.paused=true; for(let i=0;i<150;i++) step(); };
// lights, sprites, line segments and cloud puffs are not in the Metal slice; hide them here as well
const matched=(spots)=>{ const hid=[]; g.scene.traverse(o=>{ const M=[].concat(o.material||[])[0]; if(!o.visible) return; if(o.isSprite||o.isPoints||o.isLine||(M&&M.isShaderMaterial&&o!==g.world.sky)||(spots===false&&o.isSpotLight)) { o.visible=false; hid.push(o); } }); return ()=>hid.forEach(o=>o.visible=true); };
