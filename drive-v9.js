"use strict";
const DEG=Math.PI/180;
const mod=(n,m)=>((n%m)+m)%m;
const limit=(n,a,b)=>Math.max(a,Math.min(b,n));
const approach=(v,to,amount)=>v<to?Math.min(v+amount,to):Math.max(v-amount,to);
// Low beams: draw the reflected light on the ground, not a camera-facing triangular flare.
// project(forward, lateral) converts physical coordinates relative to vehicle centre to screen.
function drawHeadlightFootprints(ctx,project,length,lighting=1){
 if(!length||length<=0)return;
 const dim=Math.max(.38,Math.min(1,1.43-lighting*.64));
 ctx.save();
 for(const side of [-1,1]){
  const lateral=side*.084*length;
  // The lamp axis points forward and slightly down: a narrow near edge, broad cutoff and soft falloff.
  const sections=[[.48,.035], [.65,.095], [.84,.16], [1.12,.24], [1.38,.29], [1.64,.31]];
  const near=project(.48*length,lateral),far=project(1.64*length,lateral);
  if(!near||!far||!near.every(Number.isFinite)||!far.every(Number.isFinite)||Math.hypot(far[0]-near[0],far[1]-near[1])<2)continue;
  const path=sections.map(([d,w])=>project(d*length,lateral-w*length)).concat(sections.slice().reverse().map(([d,w])=>project(d*length,lateral+w*length)));
  if(!path.every(p=>p&&p.every(Number.isFinite)))continue;
  const g=ctx.createLinearGradient(...near,...far);
  g.addColorStop(0,"rgba(255,248,229,0)");g.addColorStop(.10,"rgba(255,248,226,"+(.25*dim)+")");g.addColorStop(.31,"rgba(255,251,232,"+(.48*dim)+")");g.addColorStop(.62,"rgba(228,240,249,"+(.25*dim)+")");g.addColorStop(1,"rgba(230,245,255,0)");
  ctx.filter="blur("+Math.max(1,Math.min(8,Math.hypot(far[0]-near[0],far[1]-near[1])*.025))+"px)";
  ctx.fillStyle=g;ctx.beginPath();path.forEach((p,k)=>k?ctx.lineTo(...p):ctx.moveTo(...p));ctx.closePath();ctx.fill();
  // Soft central hotspot at the low-beam focus, no artificial cone hanging in the air.
  const center=project(.82*length,lateral),l=project(.82*length,lateral-.09*length),r=project(.82*length,lateral+.09*length);
  if(center&&l&&r&&[...center,...l,...r].every(Number.isFinite)){
   const w=Math.max(2,Math.hypot(l[0]-r[0],l[1]-r[1])*.65),glow=ctx.createRadialGradient(...center,0,...center,w);
   glow.addColorStop(0,"rgba(255,255,242,"+(.22*dim)+")");glow.addColorStop(1,"rgba(255,255,242,0)");ctx.fillStyle=glow;ctx.fillRect(center[0]-w,center[1]-w,w*2,w*2)
  }
 }
 ctx.restore();
}
class VehiclePhysics {
 constructor(){this.reset()}
 reset(){this.x=0;this.z=0;this.heading=0;this.speed=0;this.steer=0;this.wheelSpin=0;this.gear="D";this.requestedGear="D";this.ignition=false;this.accel=false;this.brake=false;this.turn=0;this.pitch=0;this.simTime=0;this.previousSpeed=0;this.distance=0;this.boundary=false;this.trailerHeading=0;this.articulation=0;this.roll=0;this.course="free";this.headlights="auto";this.signal="off";this.night=false;this.technology=false;this.reveal=0;this.gate=0;this.height=0;this.slope=0}
 stop(){this.accel=false;this.brake=false;this.turn=0}
 update(dt,kind){
  this.simTime+=dt;this.boundary=false;
  if(this.requestedGear!==this.gear&&Math.abs(this.speed)<.015){this.speed=0;this.gear=this.requestedGear}
  const shift=this.gear!==this.requestedGear;
  let target=(!this.ignition||this.brake||shift)?0:this.accel?(this.gear==="R"?-.45:kind==="truck"?.85:1.0):0;
  const terrain=typeof rampSurface==="function"?rampSurface(this.x,this.z,this.course):{y:0,slope:0};
  if(this.course==="gradient"&&terrain.slope&&!this.brake&&!this.accel&&this.ignition&&!shift)target=-.11;
  const rate=this.brake||shift?1.9:this.accel&&this.ignition?.62:.31;
  this.previousSpeed=this.speed;this.speed=approach(this.speed,target,rate*dt);
  this.steer=approach(this.steer,this.turn*34,125*dt);
  // Signed speed and bicycle kinematics naturally invert yaw when reversing.
  const length=kind==="truck"?.42:.33;
  const deltaHeading=this.speed/length*Math.tan(this.steer*DEG)*dt;
  const mid=this.heading+deltaHeading*.5;
  const dx=Math.cos(mid)*this.speed*dt,dz=Math.sin(mid)*this.speed*dt;
  this.heading=mod(this.heading+deltaHeading,Math.PI*2);
  if(kind==="truck"){const diff=mod(this.heading-this.trailerHeading+Math.PI,2*Math.PI)-Math.PI;this.trailerHeading=mod(this.trailerHeading+(this.speed/.70*Math.sin(diff)+deltaHeading*.10/dt)*dt,Math.PI*2);this.articulation=limit(mod(this.heading-this.trailerHeading+Math.PI,2*Math.PI)-Math.PI,-1.10,1.10);this.trailerHeading=mod(this.heading-this.articulation,2*Math.PI)}else{this.trailerHeading=this.heading;this.articulation=0}
  this.roll=approach(this.roll,-this.steer*DEG*this.speed*.055,dt*.20);
  this.x+=dx;this.z+=dz;
  // World position is independent of the camera frustum. Never clamp at a screen edge.
  const travel=this.speed*dt;this.wheelSpin+=travel/.035;this.distance+=Math.abs(travel);
  this.pitch=approach(this.pitch,limit((this.speed-this.previousSpeed)/Math.max(.001,dt)*.8,-1.4,1.4),dt*6);
  const surface=typeof rampSurface==="function"?rampSurface(this.x,this.z,this.course):{y:0,slope:0};this.height=surface.y;this.slope=surface.slope
 }
}
class VehicleViews{
 constructor(){
  this.side=new Image();this.side.src="sprites.png";
  this.frames={truck:{},bus:{}};this.ready=false;
  this.sideSpecs={
   truck:{clip:[35,12,1705,430],hubs:[[295,378,35],[430,378,35],[566,378,35],[1153,378,35],[1564,378,35]],lights:[[1718,339]],rear:[[67,340]],mark:[790,166,58]},
   bus:{clip:[75,452,1630,425],hubs:[[457,808,37],[1332,808,37]],lights:[[1655,770]],rear:[[98,715]],mark:[860,700,44]}
  };
  this.manifest={};this.load();
 }
 async load(){try{const r=await fetch("angles.json");if(!r.ok)throw Error("missing angle manifest");this.manifest=await r.json();
   await Promise.allSettled(Object.entries(this.manifest).flatMap(([kind,views])=>Object.entries(views).map(async ([view,spec])=>{
    const img=new Image();await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=reject;img.src=spec.file});this.frames[kind][view]={...spec,img};
   })));this.ready=true;
 }catch(e){console.warn("Alternate vehicle angles could not load",e)}}
 get(kind,relative){
  const angle=mod(relative/DEG,360);const i=Math.round(angle/45)%8;
  const variants=[["side",false],["frontQuarter",false],["front",false],["frontQuarter",true],["side",true],["rearQuarter",true],["rear",false],["rearQuarter",false]];
  let [view,flip]=variants[i];
  if(view!=="side"&&!this.frames[kind][view]){view="side";flip=angle>90&&angle<270}
  if(view==="side"&&(!this.side.complete||!this.side.naturalWidth)){
   const alternate=this.frames[kind].frontQuarter||this.frames[kind].front||this.frames[kind].rearQuarter;
   if(alternate)return {view:"frontQuarter",flip,s:alternate,img:alternate.img,clip:[0,0,alternate.img.naturalWidth,alternate.img.naturalHeight],widthFactor:alternate.widthFactor,angle};
  }
  if(view==="side"){
   const s=this.sideSpecs[kind];return {view,flip,s,img:this.side,clip:s.clip,widthFactor:1,angle}
  }
  const s=this.frames[kind][view];return {view,flip,s,img:s.img,clip:[0,0,s.img.naturalWidth,s.img.naturalHeight],widthFactor:s.widthFactor,angle}
 }
 render(ctx,kind,state,relative,len,x,y,lighting=1,options={}){
  const a=this.get(kind,relative),{s,img,clip,flip}=a;if(!img.complete||!img.naturalWidth)return;
  const [sx,sy,sw,sh]=clip,w=len*a.widthFactor,h=w*sh/sw,k=w/sw;
  // Keep ground point stable across all sprite views. Slight pitch and cabin vibration read as weight transfer.
  const bob=state.ignition?Math.sin(state.simTime*47)*Math.min(.45,w*.002):0;
  const left=x-w/2,top=y-h;
  ctx.save();ctx.translate(left,top);
  if(options.shadow!==false){
   ctx.fillStyle="rgba(0,0,0,.42)";ctx.filter="blur("+Math.max(2,len*.014)+"px)";ctx.beginPath();ctx.ellipse(w*.50,h-1,w*.48,Math.max(2,h*.055),0,0,Math.PI*2);ctx.fill();ctx.filter="none";
  }
  const frontVisible=a.view==="front",sideVisible=a.view==="side",quarter=a.view==="frontQuarter";
  const rearVisible=a.view==="rear"||a.view==="rearQuarter";
  const transform=()=>{if(flip){ctx.translate(w,0);ctx.scale(-1,1)}};
  const toLocal=([xx,yy])=>[(xx-sx)*k,(yy-sy)*k];
  function glow(x,y,r,color){const grad=ctx.createRadialGradient(x,y,0,x,y,r*4);grad.addColorStop(0,color);grad.addColorStop(.23,color);grad.addColorStop(1,"transparent");ctx.fillStyle=grad;ctx.fillRect(x-r*4,y-r*4,r*8,r*8)}
  ctx.save();transform();
  ctx.translate(0,bob);if(sideVisible){ctx.translate(w/2,h);ctx.rotate(state.pitch*.004);ctx.translate(-w/2,-h)}
  ctx.filter="brightness("+lighting.toFixed(2)+")";
  // Extended tread at the front wheels when viewed head-on; a small projected steering-angle illusion.
  if(frontVisible&&Math.abs(state.steer)>2){for(const tire of s.tires||[]){
   const [tx,ty,tr,th]=tire,X=tx*k,Y=ty*k,R=tr*k,T=th*k,dir=state.steer/34;
   ctx.save();ctx.translate(X,Y);ctx.rotate(dir*.19);ctx.scale(1+Math.abs(dir)*.3,1);
   ctx.drawImage(img,tx-tr,ty-th,tr*2,th*2,-R,-T,R*2,T*2);ctx.restore();
  }}
  ctx.drawImage(img,sx,sy,sw,sh,0,0,w,h);
  // Signed rotation and perspective-shaped hub masks for front/rearward driving.
  for(const hub of (s.hubs||[])){
   const [hx,hy,rx,ry=rx]=hub,X=(hx-sx)*k,Y=(hy-sy)*k,RX=rx*k,RY=ry*k;
   if(RX<.6||RY<.6)continue;
   const steering=hub===s.hubs.at(-1)&&a.view!=="rear"?Math.abs(state.steer)/34:0;
   ctx.save();ctx.translate(X,Y);
   ctx.beginPath();ctx.ellipse(0,0,RX,RY,0,0,Math.PI*2);ctx.clip();
   // Rotate the photographed hub in a circle, then squash to the original ellipse.
   ctx.scale(1-.28*steering,RY/RX);ctx.rotate(state.wheelSpin*(flip?-1:1));ctx.drawImage(img,hx-rx,hy-ry,rx*2,ry*2,-RX,-RX,RX*2,RX*2);ctx.restore()
  }
  ctx.filter="none";
  if(s.mark){const [mx,my,mr]=s.mark;const X=(mx-sx)*k,Y=(my-sy)*k,R=mr*k;ctx.strokeStyle="#ffffffda";ctx.lineWidth=Math.max(.7,R*.08);ctx.beginPath();ctx.arc(X,Y,R,0,Math.PI*2);ctx.stroke();ctx.fillStyle="#fff";ctx.font="900 "+R*1.12+"px Arial";ctx.textAlign="center";ctx.textBaseline="middle";ctx.save();ctx.translate(X,Y);if(flip)ctx.scale(-1,1);ctx.fillText("ZF",0,0);ctx.restore()}
  if(state.ignition&&!rearVisible){for(const lamp of s.lights||[]){const [lx,ly]=toLocal(lamp);const r=Math.max(1.05,Math.min(len*.010,w*.016)),direct=Math.max(.18,Math.sin(relative)),power=.28+.52*direct;
   glow(lx,ly,r*.75,"rgba(242,250,255,"+power+")");ctx.fillStyle="rgba(255,253,239,.94)";ctx.beginPath();ctx.ellipse(lx,ly,r*.78,r*.47,0,0,Math.PI*2);ctx.fill()}}
  if((state.brake||state.gear==="R"||state.ignition)&&!(frontVisible||quarter)){for(const lamp of s.rear||[]){const [lx,ly]=toLocal(lamp);const r=Math.max(1.7,w*.009);const col=state.brake?"rgba(255,28,22,.95)":"rgba(180,18,18,.65)";glow(lx,ly,r,col);ctx.fillStyle=col;ctx.fillRect(lx-r/2,ly-r/2,r,r);if(state.gear==="R"){const whiteY=ly+r*1.65;glow(lx,whiteY,r*.65,"rgba(235,248,255,.72)");ctx.fillStyle="#fbffff";ctx.fillRect(lx-r*.34,whiteY-r*.25,r*.68,r*.5)}}}
  ctx.restore();ctx.restore();
  return a
 }
}
window.VehiclePhysics=VehiclePhysics;window.VehicleViews=VehicleViews;
