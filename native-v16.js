import {THREE as C} from './vehicle3d-v15.js';
import {StableSurface,horizontalHit} from './anchor-v16.js';
const point=p=>({x:p.x,y:p.y,z:p.z});
export function rebaseAnchor(anchor,inverseMatrix){
 if(!anchor||!inverseMatrix||inverseMatrix.length!==16||![...inverseMatrix].every(Number.isFinite))return null;
 const matrix=new C.Matrix4().fromArray(inverseMatrix),p=new C.Vector3(anchor.x,anchor.y,anchor.z).applyMatrix4(matrix),direction=new C.Vector3(Math.cos(anchor.heading),0,Math.sin(anchor.heading)).transformDirection(matrix);
 return {...point(p),heading:Math.atan2(direction.z,direction.x)};
}
export class NativeSurface {
 constructor(cb,graphics){Object.assign(this,{cb,graphics,session:null,ref:null,source:null,anchor:null,xrAnchor:null,gate:new StableSurface(),latest:null,trackingLost:false,needsReanchor:false,hit:null,token:0})}
 static async supported(){try{return !!navigator.xr&&await navigator.xr.isSessionSupported('immersive-ar')}catch{return false}}
 async start(){
  if(this.session)return;
  const renderer=this.graphics.renderer;let session;
  try{
   // Request directly from the button's activation; do not wait for any unrelated promises first.
   session=await navigator.xr.requestSession('immersive-ar',{requiredFeatures:['hit-test','dom-overlay'],optionalFeatures:['anchors'],domOverlay:{root:this.cb.getOverlay()}});
   this.session=session;this.token++;this.anchor=this.hit=null;this.gate.clear();this.needsReanchor=false;this.trackingLost=false;
   session.addEventListener('end',()=>this.cleanup(),{once:true});
   renderer.xr.enabled=true;renderer.xr.setReferenceSpaceType('local');await renderer.xr.setSession(session);
   this.ref=renderer.xr.getReferenceSpace();this.ref.addEventListener('reset',e=>this.onReset(e));
   const viewer=await session.requestReferenceSpace('viewer');
   // Explicit plane hits (not point features) and a gravity-aligned local coordinate system.
   this.source=await session.requestHitTestSource({space:viewer,entityTypes:['plane']});
   // No select-to-place path: all placement must pass the same stability gate.
   document.documentElement.classList.add('xr-driving');this.cb.onStart();renderer.setAnimationLoop((t,f)=>this.frame(t,f));
  }catch(e){try{await session?.end()}catch{}this.cleanup();throw e}
 }
 onReset(event){
  this.gate.clear();this.hit=null;
  if(!this.anchor)return;
  if(this.xrAnchor){this.trackingLost=true;this.cb.onPoseLost?.();return}
  const next=rebaseAnchor(this.anchor,event.transform?.inverse?.matrix);
  if(next)this.anchor=next;else{this.needsReanchor=true;this.trackingLost=true;this.cb.onPoseLost?.()}
 }
 place(result,p,t){
  if(this.anchor||!this.gate.ready||!this.gate.point||t-this.gate.last>350)return false;
  const cam=this.latest,dx=cam.x-p.x,dz=cam.z-p.z,heading=Math.hypot(dx,dz)>.035?Math.atan2(-dx,dz):0;
  this.anchor={...point(p),heading};
  this.anchorOffset=null;this.cb.onPlace();const token=this.token;
  // Native anchor is preferred when implemented; fixed local reference pose remains valid until a reset.
  if(typeof result?.createAnchor==='function')try{Promise.resolve(result.createAnchor()).then(a=>{if(this.token!==token||!this.session||!this.anchor){a.delete?.();return}this.xrAnchor=a}).catch(()=>{})}catch{}
  return true;
 }
 reset(){this.token++;this.xrAnchor?.delete?.();this.xrAnchor=null;this.anchor=this.hit=null;this.gate.clear();this.needsReanchor=false;this.cb.onScan()}
 async end(){if(this.session)try{await this.session.end()}catch{this.cleanup()}}
 cleanup(){const alive=!!this.session;this.token++;this.session=null;try{this.xrAnchor?.delete?.();this.source?.cancel()}catch{}this.xrAnchor=this.source=this.anchor=this.hit=null;this.gate.clear();this.graphics.renderer.setAnimationLoop(null);this.graphics.renderer.xr.enabled=false;this.graphics.size={w:0,h:0};document.documentElement.classList.remove('xr-driving');if(alive)this.cb.onEnd()}
 frame(t,f){
  if(!this.session||!f)return;try{
   const pose=f.getViewerPose(this.ref);
   if(!pose){if(!this.trackingLost){this.trackingLost=true;this.cb.onPoseLost?.()}this.gate.clear();this.graphics.hideVehicle?.();return}
   this.latest=point(pose.transform.position);
   let visibleAnchor=this.anchor,valid=true;
   if(this.needsReanchor){visibleAnchor=null;valid=false}
   if(this.xrAnchor&&!this.needsReanchor){
    const ap=f.getPose(this.xrAnchor.anchorSpace,this.ref);
    if(!ap){visibleAnchor=null;valid=false}else{
     const a=ap.transform.position,m=ap.transform.matrix,yaw=Math.atan2(m[2],m[0]);
     if(!this.anchorOffset)this.anchorOffset={heading:this.anchor.heading-yaw};
     this.anchor={...point(a),heading:yaw+this.anchorOffset.heading};visibleAnchor=this.anchor
    }
   }
   if(!this.anchor&&!this.needsReanchor){
    const hits=f.getHitTestResults(this.source);let result=null,hit=null;
    for(const r of hits){const p=r.getPose(this.ref);if(horizontalHit(p?.transform,this.latest)){result=r;hit=p.transform.position;break}}
    this.hit=hit?point(hit):null;
    if(this.gate.update(this.hit,t))this.place(result,hit,t);
    visibleAnchor=this.anchor;
   }
   this.trackingLost=!valid;
   if(!valid)this.cb.onPoseLost?.();else this.cb.onTracking(!!this.hit,!!visibleAnchor,this.gate.count?Math.min(1,(t-this.gate.at)/this.gate.duration):0);
   this.cb.onFrame?.(t);this.graphics.renderXR(this.cb.getState(),this.cb.getVehicle(),this.cb.getScale(),visibleAnchor,this.hit,t);
   if(visibleAnchor){const camera=this.graphics.renderer.xr.getCamera().cameras[0]||this.graphics.renderer.xr.getCamera(),p=this.graphics.active.body.position.clone();p.y+=.025;p.project(camera);this.cb.onVisibility?.(p.z>=-1&&p.z<=1&&Math.abs(p.x)<=1.25&&Math.abs(p.y)<=1.25)}
  }catch(e){console.error('Native surface tracking failed',e);this.end()}
 }
}
