const t0=performance.now(), S=ms=>new Promise(r=>setTimeout(r,ms));
for(let i=0;i<240;i++){ if(window.__jl&&__jl.game&&__jl.game.applySound&&__jl.game.state==='menu')break; await S(250);}
const g=__jl.game; const gl=g.renderer.getContext();
const x=gl.getExtension('WEBGL_debug_renderer_info');
return JSON.stringify({ms:Math.round(performance.now()-t0),state:g.state,gpu:x&&gl.getParameter(x.UNMASKED_RENDERER_WEBGL),aa:gl.getContextAttributes(),timer:!!gl.getExtension('EXT_disjoint_timer_query_webgl2'),clip:!!gl.getExtension('EXT_clip_control'),raf:await new Promise(r=>{let n=0;const f=()=>{n++;requestAnimationFrame(f)};f();setTimeout(()=>r(n),1000)}),dpr:devicePixelRatio,vis:document.visibilityState,routes:g.routes.filter(r=>/^KUL|WMKK/.test(r.id)).map(r=>r.id)});
