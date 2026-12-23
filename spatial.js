"use strict";
// A true world-tracked billboard on compatible WebXR phones, still entirely photographic 2D artwork.
class SpatialTabletop{
 constructor(callbacks){this.cb=callbacks;this.session=null;this.anchor=null;this.hit=null;this.gl=null;this.latest=null;this.last=0;this.stableSince=null;this.lastHit=null;this.priorDir={tx:0,tz:1}}
 static async supported(){try{return !!navigator.xr&&await navigator.xr.isSessionSupported("immersive-ar")}catch{return false}}
 async start(){
  if(this.session)return;
  const session=await navigator.xr.requestSession("immersive-ar",{requiredFeatures:["hit-test","dom-overlay"],domOverlay:{root:document.getElementById("experience")}});
  this.session=session;
  try{
   this.canvas=document.createElement("canvas");this.gl=this.canvas.getContext("webgl",{alpha:true,xrCompatible:true,antialias:true,premultipliedAlpha:false});
   if(!this.gl)throw Error("WebGL unavailable");
   await this.gl.makeXRCompatible();
   const layer=new XRWebGLLayer(session,this.gl,{alpha:true,antialias:true});session.updateRenderState({baseLayer:layer,depthNear:.03,depthFar:25});
   this.ref=await session.requestReferenceSpace("local");const viewer=await session.requestReferenceSpace("viewer");this.source=await session.requestHitTestSource({space:viewer});
   this.setupGL();this.anchor=null;this.hit=null;this.latest=null;this.lastHit=null;this.stableSince=null;
   session.addEventListener("select",()=>{if(!this.anchor)this.place()});
   session.addEventListener("end",()=>this.cleanup(),{once:true});
   document.documentElement.classList.add("xr-driving");
   this.cb.onStart();
   session.requestAnimationFrame((t,f)=>this.frame(t,f));
  }catch(e){try{await session.end()}catch{};this.cleanup();throw e}
 }
 setupGL(){
  const gl=this.gl;const shader=(type,s)=>{const sh=gl.createShader(type);gl.shaderSource(sh,s);gl.compileShader(sh);if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));return sh};
  const prog=gl.createProgram();
  gl.attachShader(prog,shader(gl.VERTEX_SHADER,"attribute vec3 p;attribute vec2 uv;uniform mat4 vp;varying vec2 v;void main(){v=uv;gl_Position=vp*vec4(p,1.0);}"));
  gl.attachShader(prog,shader(gl.FRAGMENT_SHADER,"precision mediump float;varying vec2 v;uniform sampler2D image;void main(){vec4 c=texture2D(image,v);if(c.a<0.02)discard;gl_FragColor=c;}"));
  gl.linkProgram(prog);if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog));
  this.prog=prog;this.buf=gl.createBuffer();this.tex=gl.createTexture();this.pointerTex=gl.createTexture();this.beamTex=gl.createTexture();
  gl.useProgram(prog);this.ap=gl.getAttribLocation(prog,"p");this.au=gl.getAttribLocation(prog,"uv");this.vp=gl.getUniformLocation(prog,"vp");
  const texsetup=tex=>{gl.bindTexture(gl.TEXTURE_2D,tex);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR)};
  texsetup(this.tex);texsetup(this.pointerTex);texsetup(this.beamTex);
  // The same low-beam pattern, projected on an actual horizontally tracked plane.
  const beam=document.createElement("canvas");beam.width=320;beam.height=512;const bc=beam.getContext("2d");
  drawHeadlightFootprints(bc,(forward,lateral)=>[160+lateral*320/1.24,512-(forward-.40)*512/1.66],1,.80);
  gl.bindTexture(gl.TEXTURE_2D,this.beamTex);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.UNSIGNED_BYTE,beam);
  const ring=document.createElement("canvas");ring.width=ring.height=128;const rc=ring.getContext("2d");rc.strokeStyle="#5eeaff";rc.lineWidth=6;rc.beginPath();rc.arc(64,64,48,0,Math.PI*2);rc.stroke();rc.strokeStyle="#fff";rc.lineWidth=2;rc.beginPath();rc.moveTo(44,64);rc.lineTo(84,64);rc.moveTo(64,44);rc.lineTo(64,84);rc.stroke();
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,ring);
  this.paint=document.createElement("canvas");this.paint.width=1024;this.paint.height=512;this.ctx=this.paint.getContext("2d");this.lastTex=0;
  gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.disable(gl.CULL_FACE);gl.disable(gl.DEPTH_TEST)
 }
 place(){
  if(!this.hit||!this.latest)return false;
  const p=this.hit,cam=this.latest;
  let tx=cam.x-p.x,tz=cam.z-p.z,l=Math.hypot(tx,tz);if(l<.025){tx=this.priorDir.tx;tz=this.priorDir.tz;l=Math.hypot(tx,tz)||1}tx/=l;tz/=l;
  this.anchor={x:p.x,y:p.y,z:p.z,rx:tz,rz:-tx,tx,tz};this.cb.onPlace();return true
 }
 reset(){this.anchor=null;this.hit=null;this.lastHit=null;this.stableSince=null;this.cb.onScan()}
 async end(){const s=this.session;if(s)try{await s.end()}catch{this.cleanup()}}
 cleanup(){
  const alive=!!this.session;this.session=null;try{this.source?.cancel()}catch{};this.source=null;this.anchor=null;this.hit=null;
  document.documentElement.classList.remove("xr-driving");
  if(alive)this.cb.onEnd()
 }
 matrix(a,b){const o=new Float32Array(16);for(let col=0;col<4;col++)for(let row=0;row<4;row++)for(let k=0;k<4;k++)o[col*4+row]+=a[k*4+row]*b[col*4+k];return o}
 quad(vp,tex,a,b,c,d){
  const gl=this.gl,points=[...a,0,1,...b,1,1,...c,0,0,...c,0,0,...b,1,1,...d,1,0];
  gl.useProgram(this.prog);gl.uniformMatrix4fv(this.vp,false,vp);gl.bindTexture(gl.TEXTURE_2D,tex);gl.bindBuffer(gl.ARRAY_BUFFER,this.buf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(points),gl.DYNAMIC_DRAW);gl.enableVertexAttribArray(this.ap);gl.enableVertexAttribArray(this.au);gl.vertexAttribPointer(this.ap,3,gl.FLOAT,false,20,0);gl.vertexAttribPointer(this.au,2,gl.FLOAT,false,20,12);gl.drawArrays(gl.TRIANGLES,0,6)
 }
 frame(time,frame){
  const session=this.session;if(!session)return;
  session.requestAnimationFrame((t,f)=>this.frame(t,f));
  const pose=frame.getViewerPose(this.ref);if(!pose){this.cb.onPoseLost?.();return}this.cb.onFrame?.(time);
  const cam=pose.transform.position;this.latest=cam;
  const hits=frame.getHitTestResults(this.source);
  const hit=hits.map(h=>h.getPose(this.ref)).find(p=>p&&Math.abs(p.transform.matrix[5])>.80&&p.transform.position.y<cam.y-.025);
  this.hit=hit?hit.transform.position:null;
  if(!this.anchor){
   if(this.hit){const p=this.hit;const n=this.lastHit;if(!n||Math.hypot(p.x-n.x,p.y-n.y,p.z-n.z)>.065)this.stableSince=time;this.lastHit=p;
    if(this.stableSince!==null&&time-this.stableSince>260)this.place();
   }else{this.stableSince=null;this.lastHit=null}
  }
  this.cb.onTracking(!!this.hit,!!this.anchor);
  const gl=this.gl,layer=session.renderState.baseLayer;gl.bindFramebuffer(gl.FRAMEBUFFER,layer.framebuffer);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  let vehicle=null,beam=null;
  if(this.anchor){
   const state=this.cb.getState(),a=this.anchor;
   const scale=this.cb.getScale(),size=.18*scale/.48;
   const world={x:a.x+a.rx*state.x*.18+a.tx*state.z*.18,y:a.y+.003,z:a.z+a.rz*state.x*.18+a.tz*state.z*.18};
   let tx=cam.x-world.x,tz=cam.z-world.z;const horizontal=Math.hypot(tx,tz);
   if(horizontal>.025){tx/=horizontal;tz/=horizontal;this.priorDir={tx,tz}}
   else {tx=this.priorDir.tx;tz=this.priorDir.tz}
   const rx=tz,rz=-tx;
   const hx=Math.cos(state.heading)*a.rx+Math.sin(state.heading)*a.tx,hz=Math.cos(state.heading)*a.rz+Math.sin(state.heading)*a.tz;
   const relative=Math.atan2(hx*tx+hz*tz,hx*rx+hz*rz);
   if(state.ignition){const point=(f,l)=>[world.x+size*(hx*f-hz*l),world.y+.002,world.z+size*(hz*f+hx*l)];beam={a:point(.40,-.62),b:point(.40,.62),c:point(2.06,-.62),d:point(2.06,.62)}}

   if(time-this.lastTex>32){this.lastTex=time;this.ctx.clearRect(0,0,1024,512);this.cb.render(this.ctx,relative,900,512,444,1,{noBeam:true});gl.bindTexture(gl.TEXTURE_2D,this.tex);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,this.paint)}
   const ww=size*1024/900,hh=ww*.5,bot=-hh*(512-444)/512,top=bot+hh;
   // Keep the ground contact fixed but tilt the photograph toward an overhead camera.
   const elev=Math.atan2(Math.max(.01,cam.y-world.y),Math.max(.025,horizontal)),ux=-tx*Math.sin(elev),uy=Math.cos(elev),uz=-tz*Math.sin(elev);
   const point=(side,up)=>[world.x+rx*side+ux*up,world.y+uy*up,world.z+rz*side+uz*up];
   vehicle={a:point(-ww/2,bot),b:point(ww/2,bot),c:point(-ww/2,top),d:point(ww/2,top)}
  }
  for(const view of pose.views){const vp=this.matrix(view.projectionMatrix,view.transform.inverse.matrix),v=layer.getViewport(view);gl.viewport(v.x,v.y,v.width,v.height);
   if(!this.anchor&&this.hit){const p=this.hit,r=.045;this.quad(vp,this.pointerTex,[p.x-r,p.y+.002,p.z+r],[p.x+r,p.y+.002,p.z+r],[p.x-r,p.y+.002,p.z-r],[p.x+r,p.y+.002,p.z-r])}
   if(beam)this.quad(vp,this.beamTex,beam.a,beam.b,beam.c,beam.d);if(vehicle)this.quad(vp,this.tex,vehicle.a,vehicle.b,vehicle.c,vehicle.d)
  }
 }
}
window.SpatialTabletop=SpatialTabletop;
