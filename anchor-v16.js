// All placement is fail-closed: no screen point, texture or elapsed timer can invent a plane.
export const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
const norm=a=>{const n=Math.hypot(...a);return n>1e-8?a.map(x=>x/n):null};
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
export function horizontalHit(transform,eye){
 const m=transform?.matrix,p=transform?.position;
 if(!m||!p||!eye||![...m,p.x,p.y,p.z,eye.x,eye.y,eye.z].every(Number.isFinite))return false;
 const up=norm([m[4],m[5],m[6]]);
 const distance=Math.hypot(p.x-eye.x,p.y-eye.y,p.z-eye.z);
 return !!up&&up[1]>=Math.cos(12*Math.PI/180)&&eye.y-p.y>=.05&&distance>=.10&&distance<=3.0;
}
export class StableSurface {
 constructor({duration=500,frames=6,radius=.14,height=.035,gap=350}={}){Object.assign(this,{duration,frames,radius,height,gap});this.clear()}
 clear(){this.first=null;this.at=null;this.last=null;this.count=0;this.ready=false;this.point=null}
 update(point,now){
  if(!point||![point.x,point.y,point.z,now].every(Number.isFinite)){this.clear();return false}
  if(!this.first||now-this.last>this.gap||now<this.last||Math.abs(point.y-this.first.y)>this.height||Math.hypot(point.x-this.first.x,point.z-this.first.z)>this.radius){this.clear();this.first={...point};this.at=now}
  this.last=now;this.count++;this.point={...point};this.ready=this.count>=this.frames&&now-this.at>=this.duration;return this.ready
 }
}
export function gravityUp(beta,gamma,orientation=0){
 if(!Number.isFinite(beta)||!Number.isFinite(gamma))return null;
 const b=beta*Math.PI/180,g=gamma*Math.PI/180,a=orientation*Math.PI/180;
 // Web device orientation uses the natural screen orientation. Rotate into the displayed camera image.
 const x=-Math.cos(b)*Math.sin(g),y=Math.sin(b),z=Math.cos(b)*Math.cos(g);
 return norm([Math.cos(a)*x+Math.sin(a)*y,Math.sin(a)*x-Math.cos(a)*y,-z]);
}
export function planePose(H,w,h){
 if(!H||H.length!==8||![...H,w,h].every(Number.isFinite)||w<=0||h<=0)return null;
 const cx=w/2,cy=h/2, minF=Math.max(w,h)*.52,maxF=Math.max(w,h)*1.6;
 // Solve focal length from the perpendicular columns of a square-marker homography when well conditioned.
 const ax=H[0]-cx*H[6],ay=H[3]-cy*H[6],bx=H[1]-cx*H[7],by=H[4]-cy*H[7];
 const aa=ax*ax+ay*ay,bb=bx*bx+by*by,ab=ax*bx+ay*by,az=H[6],bz=H[7];
 const q1=az*bz,q2=az*az-bz*bz,den=q1*q1+q2*q2,estimated=den>1e-7?-(ab*q1+(aa-bb)*q2)/den:NaN;
 const f=Number.isFinite(estimated)&&estimated>=minF*minF&&estimated<=maxF*maxF?Math.sqrt(estimated):Math.max(w,h)*.92;
 const A=[ax/f,ay/f,az],B=[bx/f,by/f,bz],D=[(H[2]-cx)/f,(H[5]-cy)/f,1];
 const ma=Math.hypot(...A),mb=Math.hypot(...B),m=(ma+mb)/2,X=norm(A),B0=norm(B);
 if(!X||!B0||m<1e-5||Math.abs(dot(X,B0))>.25||ma/mb<.67||ma/mb>1.5)return null;
 const Y=norm(B.map((v,i)=>v-dot(B,X)*X[i]));if(!Y)return null;
 const Z=cross(X,Y),T=D.map(v=>v/m);
 if(T[2]<.12||T[2]>35)return null;
 return {X,Y,Z,T,eye:[-dot(T,X),-dot(T,Y),-dot(T,Z)],f,cx,cy};
}
export function markerIsHorizontal(H,w,h,up){
 const pose=planePose(H,w,h);
 return !!pose&&!!up&&up.length===3&&dot(pose.Z.map(v=>-v),up)>Math.cos(20*Math.PI/180);
}
export class MarkerGate {
 constructor(){this.reset()}
 reset(){this.placed=false;this.count=0;this.since=0;this.last=0;this.H=null;this.lastVerified=-Infinity;this.lastPose=-Infinity;this.firstCenter=null;this.method='none'}
 observe({marker,w,h,up,now}){
  if(!marker||marker.bad>2||marker.area<w*h*.006||!markerIsHorizontal(marker.H,w,h,up)){
   if(!this.placed){this.count=0;this.firstCenter=null}
   return false
  }
  const h0=marker.H, c=[(h0[0]*.5+h0[1]*.5+h0[2])/(h0[6]*.5+h0[7]*.5+1),(h0[3]*.5+h0[4]*.5+h0[5])/(h0[6]*.5+h0[7]*.5+1)];
  if(!this.placed){
   if(!this.count||now-this.last>750||Math.hypot(c[0]-this.firstCenter[0],c[1]-this.firstCenter[1])>Math.min(w,h)*.11){this.count=0;this.since=now;this.firstCenter=c}
   this.count++;this.last=now;if(this.count<3||now-this.since<350)return false;
  }
  this.placed=true;this.H=h0.slice();this.lastVerified=now;this.lastPose=now;this.method='marker';return true;
 }
 bridge(H,w,h,up,now){
  // Only a short, plausible continuation of a previously verified physical plane.
  if(!this.placed||now-this.lastVerified>5000||now-this.lastPose>750||!markerIsHorizontal(H,w,h,up))return false;
  this.H=H.slice();this.lastPose=now;this.method='visual';return true
 }
 ready(now){return this.placed&&now-this.lastPose<750}
}
