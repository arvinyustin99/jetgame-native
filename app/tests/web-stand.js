const r=g.routes.find(q=>q.id==='KUL-KNO'); await g.startStage(g.pilotStage({route:(r.variants||[r])[0],slot:'morning',flightNo:'JL 990',aircraft:'b738',dep:540,open:true}));
try{g.boarding.finish()}catch(e){} for(let i=0;i<63;i++) step(); await shot('web-stand.png'); const c=g.camera.position; return JSON.stringify([c.x,c.y,c.z,g.renderer.domElement.width,g.renderer.domElement.height]);
