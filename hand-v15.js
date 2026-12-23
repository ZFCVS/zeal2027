import {wrapAngle,clamp,pointing} from './gesture-v10.js';
const dist=(a,b)=>a&&b?Math.hypot(a.x-b.x,a.y-b.y,(a.z||0)-(b.z||0)):Infinity;
export function handIntent(lm){
 if(!lm||lm.length<21)return null;const palm=dist(lm[0],lm[9]);
 if(!Number.isFinite(palm)||palm<.001)return null;
 // Relaxed pinch threshold and a true pointing alternative. Midpoint is stable across pinch changes.
 const pinch=dist(lm[4],lm[8])/palm<.40;
 if(pinch)return 'pinch';if(pointing(lm))return 'point';return null
}
export function tipFor(lm,intent){return intent==='pinch'?{x:(lm[8].x+lm[4].x)/2,y:(lm[8].y+lm[4].y)/2}:lm[8]}
export class RotationGesture{
 constructor({dwell=90,release=180}={}){Object.assign(this,{dwell,release});this.reset()}
 reset(){this.mode='idle';this.first=0;this.last=0;this.raw=null;this.filtered=null;this.intent=null}
 update(position,now,{intent=null,world=false,center={x:0,z:0}}={}){
  if(!intent||!position||!Number.isFinite(position.x)||world&&!Number.isFinite(position.z)){
   if(this.mode!=='idle'&&now-this.last>=this.release)this.reset();return {mode:this.mode,delta:0}
  }
  let value=position.x;
  if(world){const dx=position.x-center.x,dz=position.z-center.z,r=Math.hypot(dx,dz);if(r<.18||r>1.60){this.reset();return {mode:'idle',delta:0}}value=Math.atan2(dz,dx)}
  if(this.mode==='idle'||now-this.last>this.release||this.intent!==intent||this.world!==world){this.mode='hover';this.first=this.last=now;this.raw=this.filtered=value;this.intent=intent;this.world=world;return{mode:this.mode,delta:0}}
  const dt=Math.max(.012,Math.min(.12,(now-this.last)/1000)),difference=world?wrapAngle(value-this.raw):value-this.raw;this.last=now;this.raw=value;
  if(Math.abs(difference)>(world?.70:.20)){this.reset();return{mode:'idle',delta:0}}
  if(this.mode==='hover'){this.filtered=value;if(now-this.first>=this.dwell){this.mode='active';return{mode:'active',delta:0,engaged:true}}return{mode:'hover',delta:0}}
  const error=world?wrapAngle(value-this.filtered):value-this.filtered,alpha=1-Math.exp(-dt*(9+Math.min(18,Math.abs(difference)/dt*3)));
  const step=error*alpha;this.filtered=world?wrapAngle(this.filtered+step):this.filtered+step;
  // Deadband plus bounded angular velocity, no movement on reacquisition.
  return{mode:'active',delta:Math.abs(step)<(world?.005:.0012)?0:clamp(step*(world?1:7),-dt*4.8,dt*4.8)}
 }
}
export class HandWorker {
 constructor(onState,onResult){this.onState=onState;this.onResult=onResult;this.worker=null;this.session=0;this.busy=false;this.ready=false;this.last=-Infinity;this.videoTime=-1}
 start(){if(this.worker)return;const session=++this.session;this.onState('loading');try{this.worker=new Worker('./hand-worker-v15.js?v=1501');this.timer=setTimeout(()=>this.fail('Hand engine timed out'),45000);
  this.worker.onmessage=e=>{const m=e.data;if(m.session!==this.session)return;if(m.type==='ready'){clearTimeout(this.timer);this.ready=true;this.onState('ready')}else if(m.type==='landmarks'){this.busy=false;this.onResult(m)}else if(m.type==='error')this.fail(m.message)};
  this.worker.onerror=e=>this.fail(e.message);this.worker.postMessage({type:'init',session})
 }catch(e){this.fail(String(e))}
 }
 fail(message){console.warn('Hand worker',message);this.stop();this.onState('error')}
 stop(){clearTimeout(this.timer);this.session++;this.worker?.terminate();this.worker=null;this.ready=false;this.busy=false;this.last=-Infinity;this.videoTime=-1}
 async frame(video,now){
  if(!this.ready||this.busy||video.readyState<2||now-this.last<55||video.currentTime===this.videoTime)return;
  this.busy=true;this.last=now;this.videoTime=video.currentTime;const s=this.session;
  try{const width=Math.min(480,video.videoWidth),height=Math.round(video.videoHeight*width/video.videoWidth);
   let bitmap;try{bitmap=await createImageBitmap(video,{resizeWidth:width,resizeHeight:height})}catch{bitmap=await createImageBitmap(video)}
   if(s!==this.session||!this.worker){bitmap.close();return}
   this.worker.postMessage({type:'frame',session:s,time:now,bitmap},[bitmap])
  }catch(e){if(s===this.session)this.fail(String(e))}
 }
}
