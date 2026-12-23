import {gravityUp,planePose} from './anchor-v16.js';
export class VerifiedDesk {
 constructor(){
  this.canvas=document.createElement('canvas');this.ctx=this.canvas.getContext('2d',{willReadFrequently:true});this.epoch=0;this.active=false;this.up=null;this.orientationAt=-Infinity;
  this.listener=e=>{this.up=gravityUp(e.beta,e.gamma,screen.orientation?.angle??window.orientation??0);this.orientationAt=performance.now()};
  window.addEventListener('deviceorientation',this.listener,true);
  this.reset();
 }
 async requestMotion(){if(typeof DeviceOrientationEvent==='undefined')return false;try{if(typeof DeviceOrientationEvent.requestPermission==='function')return await DeviceOrientationEvent.requestPermission()==='granted';return true}catch{return false}}
 reset(){this.epoch++;this.worker?.terminate();this.worker=null;this.H=null;this.w=0;this.h=0;this.placed=false;this.busy=false;this.seenAt=-Infinity;this.lastSent=-Infinity;this.lastVideoTime=-1;this.method='none';this.reason='Place the printed marker flat on your desk';this.lastResult=null}
 init(){if(this.worker)return;this.worker=new Worker('./desk-worker-v16.js?v=1501',{type:'module'});this.worker.onmessage=e=>{const m=e.data;if(m.epoch!==this.epoch)return;this.busy=false;if(m.type==='error'){this.reason='Surface processing interrupted · keep marker visible';return}this.lastResult=m;this.placed=m.placed;this.w=m.w;this.h=m.h;this.method=m.method;if(m.ready&&m.H){this.H=m.H;this.seenAt=m.now}this.reason=!m.gravity?'Motion sensing required · allow device motion':!m.marker?'Show the printed marker lying flat on the table':!m.horizontal?'Marker is not horizontal · lay it flat on a table':'Hold still briefly · verifying surface'};
 this.worker.onerror=()=>{this.busy=false;this.reason='Surface engine unavailable · reopen camera';this.seenAt=-Infinity};
 this.worker.postMessage({type:'reset',epoch:this.epoch})}
 ready(now){return this.placed&&!!this.H&&now-this.seenAt<750}
 pose(){return planePose(this.H,this.w,this.h)}
 scan(video,now){
  if(!this.active||video.readyState<2||now-this.lastSent<95||video.currentTime===this.lastVideoTime||this.busy)return;
  try{this.init();const k=Math.min(1,384/Math.max(video.videoWidth,video.videoHeight)),w=Math.round(video.videoWidth*k),h=Math.round(video.videoHeight*k);if(!w||!h)return;
   if(this.canvas.width!==w||this.canvas.height!==h){this.canvas.width=w;this.canvas.height=h}
   this.ctx.drawImage(video,0,0,w,h);const rgba=this.ctx.getImageData(0,0,w,h).data,gray=new Uint8Array(w*h);for(let i=0;i<gray.length;i++)gray[i]=(77*rgba[i*4]+150*rgba[i*4+1]+29*rgba[i*4+2])>>8;
   this.busy=true;this.lastSent=now;this.lastVideoTime=video.currentTime;const up=now-this.orientationAt<2200?this.up:null;
   this.worker.postMessage({type:'frame',epoch:this.epoch,w,h,now,up,gray},[gray.buffer]);
  }catch(e){this.busy=false;this.reason='Camera analysis unavailable';}
 }
}
