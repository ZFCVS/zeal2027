import {drawCelebration} from './zeal-celebration.js';
import {compositeRect} from './zeal-framing.js?v=22';
// Local recording of camera + transparent 3D canvas + key game HUD; no uploads.
export class ZealRecorder{
 constructor(onState){this.onState=onState;this.rec=null;this.blob=null;this.url=null;this.busy=false}
 get supported(){return typeof MediaRecorder!=='undefined'&&typeof HTMLCanvasElement.prototype.captureStream==='function'}
 get active(){return this.rec?.state==='recording'}
 get paused(){return this.rec?.state==='paused'}
 pause(){if(this.active&&this.rec.pause){this.rec.pause();this.pauseAt=performance.now();for(const t of this.recordStream.getAudioTracks?.()||[])t.enabled=false}}
 resume(){if(this.paused){this.started+=performance.now()-(this.pauseAt||performance.now());this.rec.resume();for(const t of this.recordStream.getAudioTracks?.()||[])t.enabled=true}}
 start({camera,canvas,stage,mic,withVoice=false,mirror=false,readHUD}){
  if(!this.supported)throw Error('This browser cannot record canvas video');
  if(this.active||this.busy)return;
  this.clear();const out=document.createElement('canvas');const frameW=stage?.clientWidth||canvas.width,frameH=stage?.clientHeight||canvas.height;let scale=Math.min(stage?canvas.width/Math.max(1,canvas.clientWidth):1,1280/Math.max(frameW,frameH));out.width=Math.max(2,Math.round(frameW*scale/2)*2);out.height=Math.max(2,Math.round(frameH*scale/2)*2);
  this.out=out;this.ctx=out.getContext('2d');this.camera=camera;this.game=canvas;this.stage=stage;this.readHUD=readHUD;this.mirror=mirror;
  if(typeof Image!=='undefined'){this.logo=new Image();this.logo.src='brand/zf-white.webp'}this.draw();const stream=out.captureStream(24);this.recordStream=stream;if(withVoice&&mic)for(const tr of mic.getAudioTracks())if(tr.readyState==='live')stream.addTrack(tr.clone());
  const formats=['video/mp4;codecs=avc1.42001E,mp4a.40.2','video/mp4','video/webm;codecs=vp8,opus','video/webm'];let type=formats.find(x=>MediaRecorder.isTypeSupported(x));this.chunks=[];
  this.rec=new MediaRecorder(stream,type?{mimeType:type,videoBitsPerSecond:2600000}:{videoBitsPerSecond:2600000});
  this.rec.ondataavailable=e=>{if(e.data.size)this.chunks.push(e.data)};
  this.rec.onstop=()=>{const mime=this.rec.mimeType||this.chunks[0]?.type||'video/webm';this.blob=new Blob(this.chunks,{type:mime});stream.getTracks().forEach(t=>t.stop());this.busy=false;if(!this.blob.size){this.blob=null;this.onState('error');return}this.url=URL.createObjectURL(this.blob);this.onState('ready',this.blob)};
  this.rec.onerror=()=>{stream.getTracks().forEach(t=>t.stop());this.busy=false;this.onState('error')};try{this.rec.start(500)}catch(e){stream.getTracks().forEach(t=>t.stop());throw e}this.busy=true;this.onState('recording');this.started=performance.now();
 }
 draw(){if(!this.ctx)return;const c=this.ctx,W=this.out.width,H=this.out.height,v=this.camera;c.fillStyle='#9eafb7';c.fillRect(0,0,W,H);
  if(v&&!v.hidden&&v.readyState>=2){const scale=Math.max(W/v.videoWidth,H/v.videoHeight);const w=v.videoWidth*scale,h=v.videoHeight*scale;c.save();if(this.mirror){c.translate(W,0);c.scale(-1,1)}c.drawImage(v,(W-w)/2,(H-h)/2,w,h);c.restore()}
  const dest=this.stage&&this.game.getBoundingClientRect?compositeRect(this.stage.getBoundingClientRect(),this.game.getBoundingClientRect(),W,H):[0,0,W,H];c.drawImage(this.game,...dest);const hud=this.readHUD?.()||{};let sz=Math.max(13,W*.034);c.font='500 '+sz+'px ZFPrometo, sans-serif';c.fillStyle='#092238cc';c.fillRect(0,0,W,sz*2.4);c.fillStyle='white';if(this.logo?.complete&&this.logo.naturalWidth){c.drawImage(this.logo,sz*.55,sz*.25,sz*1.5,sz*1.5);c.fillText('ZEAL CHALLENGE',sz*2.45,sz*1.4)}else c.fillText('ZF  ·  ZEAL CHALLENGE',sz*.6,sz*1.4);c.fillStyle='#24ccef';c.fillRect(0,sz*2.25,W*(hud.progress||0),sz*.15);if(this.mirror){const bw=Math.min(W*.89,sz*25),bh=sz*2.3,bx=(W-bw)/2,by=H-bh-sz*.55;c.fillStyle='#122a4160';c.fillRect(bx,by,bw,bh);c.fillStyle='#b6f2ff';for(let i=0;i<19;i++){const b=Math.max(2,(hud.voice||0)*sz*(.55+.45*Math.sin(i*1.35)**2));c.fillRect(bx+sz*.55+i*(bw*.48/19),by+bh/2-b/2,Math.max(2,sz*.18),b)}c.fillStyle='white';c.font='500 '+sz+'px ZFPrometo, sans-serif';c.fillText((hud.speed||0)+' km/h',bx+bw*.60,by+sz*1.45)}else{c.fillStyle='#092238cc';c.fillRect(0,H-sz*3,W,sz*3);c.fillStyle='white';c.fillText(hud.stage||'',sz*.6,H-sz*1.75);c.font=sz*.9+'px ZFPrometo, sans-serif';c.fillText((hud.speed||0)+' km/h   ·   '+(hud.faults||0)+' faults',sz*.6,H-sz*.6)}
  if(hud.celebration!=null){drawCelebration(c,W,H,hud.celebration,this.logo,hud.reducedMotion)}
  if(hud.finale){const top=H*.60;c.fillStyle='#000828e6';c.fillRect(0,top,W,H-top);c.fillStyle='#93D5F6';c.font='500 '+Math.round(sz*1.18)+'px ZFPrometo, sans-serif';c.fillText('Leap forward with Zeal.',sz,top+sz*2);c.fillStyle='#FFFFFF';c.font='500 '+Math.round(sz*.86)+'px ZFPrometo, sans-serif';const words=(hud.commitment||'Together, we move the future.').split(/\s+/);let line='',y=top+sz*3.65;for(const word of words){const next=line?line+' '+word:word;if(c.measureText(next).width>W-sz*2&&line){c.fillText(line,sz,y);line=word;y+=sz*1.15}else line=next;}if(line&&y<H-sz)c.fillText(line,sz,y);if(this.logo?.complete&&this.logo.naturalWidth)c.drawImage(this.logo,W-sz*2.4,H-sz*2.4,sz*1.6,sz*1.6)}
  if(this.active&&performance.now()-this.started>300000)this.stop()
 }
 stop(){if(this.active||this.paused)this.rec.stop()}
 clear(){if(this.url)URL.revokeObjectURL(this.url);this.url=null;this.blob=null;this.ctx=null}
 filename(){return 'ZF-Zeal-Challenge-'+Date.now()+'.'+(this.blob?.type.includes('mp4')?'mp4':'webm')}
 download(){if(!this.blob?.size)throw Error('No recording available');const a=document.createElement('a');a.href=this.url;a.download=this.filename();a.style.display='none';document.body.append(a);a.click();a.remove();return 'download'}
 async save(){if(!this.blob?.size)throw Error('No recording available');const file=new File([this.blob],this.filename(),{type:this.blob.type});if(navigator.canShare?.({files:[file]})){await navigator.share({files:[file],title:'ZF Zeal Challenge'});return 'share'}return this.download()}
}
