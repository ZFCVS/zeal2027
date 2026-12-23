import {MarkerGate} from './anchor-v16.js';
self.window=self;
await import('./surface.js');
const {trackFrame,multiply}=await import('./tracking-v13.js');
let gate=new MarkerGate(),prev=null,w0=0,h0=0,epoch=0,lastScan=0;
self.onmessage=e=>{
 const m=e.data;if(m.type==='reset'){gate=new MarkerGate();prev=null;epoch=m.epoch;lastScan=0;return}
 if(m.type!=='frame'||m.epoch!==epoch)return;
 const {w,h,up,now,gray}=m;let marker=null;
 if(w!==w0||h!==h0){prev=null;gate=new MarkerGate();w0=w;h0=h}
 try{
  // Absolute marker detection always takes priority over any accumulated visual shift.
  marker=self.deskDetect(gray,w,h);
  const verified=gate.observe({marker,w,h,up,now});
  if(!verified&&!marker&&gate.placed&&prev&&now-gate.lastVerified<=5000&&now-gate.lastPose<750){
   const r=trackFrame(prev,gray,w,h);
   if(r&&r.quality>=.82&&r.inliers>=15){const H=multiply(r.H,gate.H);if(H)gate.bridge(H,w,h,up,now)}
  }
  // Previous image must match stored H; do not compose against an unrelated image after tracking loss.
  if(gate.lastPose===now)prev=gray;
  else if(!gate.ready(now))prev=null;
  self.postMessage({type:'pose',epoch,now,w,h,placed:gate.placed,ready:gate.ready(now),H:gate.H,method:gate.method,marker:!!marker,horizontal:!!up&&!!marker&&markerIsValid(marker.H,w,h,up),progress:gate.count,gravity:!!up,markerArea:marker?marker.area/(w*h):0,markerBad:marker?.bad??null})
 }catch(e){self.postMessage({type:'error',epoch,message:String(e)})}
};
import {markerIsHorizontal as markerIsValid} from './anchor-v16.js';
