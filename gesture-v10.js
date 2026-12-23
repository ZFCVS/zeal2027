// Pure coordinate and gesture functions. All physical table coordinates are marker-size units.
export const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
export const wrapAngle=a=>Math.atan2(Math.sin(a),Math.cos(a));
export function invertHomography(h,x,y){
 if(!h||h.length!==8||![...h,x,y].every(Number.isFinite))return null;
 const a=h[0]-x*h[6],b=h[1]-x*h[7],c=x-h[2],d=h[3]-y*h[6],e=h[4]-y*h[7],f=y-h[5],det=a*e-b*d;
 if(Math.abs(det)<1e-8)return null;
 const u=(c*e-b*f)/det,v=(a*f-c*d)/det;
 return Number.isFinite(u)&&Number.isFinite(v)?{x:u-.5,z:v-.5}:null;
}
export function markerPoint(desk,tip){return desk?.H&&desk.w&&desk.h?invertHomography(desk.H,tip.x*desk.w,tip.y*desk.h):null}
export function coverPoint(tip,vw,vh,w,h){if(!vw||!vh||!w||!h)return null;const s=Math.max(w/vw,h/vh);return{x:tip.x*vw*s+(w-vw*s)/2,y:tip.y*vh*s+(h-vh*s)/2}}
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,(a.z||0)-(b.z||0));
export function pointing(lm){if(!lm||lm.length<21)return false;const wrist=lm[0],tip=lm[8],dip=lm[7],pip=lm[6],mcp=lm[5];if(![wrist,tip,dip,pip,mcp].every(p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y)))return false;return dist(wrist,tip)>dist(wrist,pip)*1.06&&dist(mcp,tip)>dist(mcp,pip)*1.18&&dist(wrist,tip)>dist(wrist,dip)*1.015}
export class RingGesture{
 constructor({dwell=200,releaseMs=180}={}){this.dwell=dwell;this.releaseMs=releaseMs;this.reset()}
 reset(){this.mode='idle';this.enter=0;this.last=0;this.angle=null;this.point=null;this.filtered=0}
 update(point,radius,now,eligible=true){
  if(!point||!eligible||!Number.isFinite(point.x)||!Number.isFinite(point.z)||!Number.isFinite(radius)||radius<=0){
   if(this.mode!=='idle'&&now-this.last>this.releaseMs){const was=this.mode==='active';this.reset();return{mode:'idle',delta:0,released:was}}
   return{mode:this.mode,delta:0};
  }
  const ratio=Math.hypot(point.x,point.z)/radius,angle=Math.atan2(point.z,point.x),startRange=ratio>.72&&ratio<1.28,holdRange=ratio>.57&&ratio<1.43;
  if(this.mode==='active'){
   if(!holdRange){this.reset();return{mode:'idle',delta:0,released:true}}
   if(now-this.last>this.releaseMs){this.reset();return{mode:'idle',delta:0,released:true}}
   const d=wrapAngle(angle-this.angle);this.angle=angle;this.last=now;this.point=point;
   if(Math.abs(d)>.72)return{mode:'active',delta:0,point}; // Reacquired/jumped fingertip: no sudden model spin.
   const delta=Math.abs(d)<.007?0:clamp(d,-.28,.28);
   return{mode:'active',delta,point};
  }
  if(!startRange){this.reset();return{mode:'idle',delta:0}}
  if(this.mode!=='hover'||now-this.last>this.releaseMs||Math.abs(wrapAngle(angle-this.angle))>.32){this.mode='hover';this.enter=now}
  this.last=now;this.angle=angle;this.point=point;
  if(now-this.enter>=this.dwell){this.mode='active';return{mode:'active',delta:0,engaged:true,point}}
  return{mode:'hover',delta:0,point,progress:clamp((now-this.enter)/this.dwell,0,1)};
 }
}
