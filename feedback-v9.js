"use strict";
// Engine audio uses licensed real field recordings; cinematic cues and haptics are original.
window.LeapFeedback=class LeapFeedback{
 constructor(){
  this.ctx=null;this.master=null;this.noise=null;this.drive=null;this.effects=new Set();
  this.samples={};this.sampleLoading=null;this.soundGeneration=0;this.raw={};
  for(const name of ["truck_idle","truck_start","truck_load","bus_idle","bus_start","bus_load","air_brake"]){this.raw[name]=fetch("audio/"+name+".wav").then(r=>{if(!r.ok)throw Error("missing sample");return r.arrayBuffer()}).catch(()=>null)}
  this.sound=true;this.hapticSupported=typeof navigator.vibrate==="function";
  this.haptic=true;this.hapticUntil=0;this.hapticPriority=0;this.nextRumbleAt=0;this.onPulse=null;this.onHapticStatus=null;this.lastVibrationResult=null;
  this.milestones=new Set();
  this.patterns={select:16,place:[22,40,28],light:18,ignition:[48,42,55,42,110],launch:[36,45,62],brake:[65,30,35],shift:[25,30,35],reverse:[20,100,20],steer:15,accelerator:22,brakePress:30,engineOff:25,test:[38,65,75],pass:[40,45,20],leap:[55,40,28],forward:[40,45,45],with:15,zeal:[85,45,65,45,100],resolve:[28,40,28],success:[30,50,30,50,60],reset:15};
  this.priorities={test:5,ignition:4,brake:4,zeal:5,success:5,reset:3,shift:3,launch:3,reverse:2,engineOff:3,place:2,steer:2,accelerator:2,brakePress:3};
 }
 activate(){
  if(!this.sound)return false;
  try{
   const AC=window.AudioContext||window.webkitAudioContext;
   if(!AC)return false;
   if(!this.ctx){
    this.ctx=new AC();
    this.master=this.ctx.createGain();this.master.gain.value=.68;
    const comp=this.ctx.createDynamicsCompressor();
    comp.threshold.value=-17;comp.knee.value=16;comp.ratio.value=7;comp.attack.value=.012;comp.release.value=.23;
    this.master.connect(comp);comp.connect(this.ctx.destination);
    this.noise=this.ctx.createBuffer(1,this.ctx.sampleRate*2,this.ctx.sampleRate);
    const d=this.noise.getChannelData(0);
    let last=0;for(let i=0;i<d.length;i++){last=(last+.12*(Math.random()*2-1))/.99;last=Math.max(-1,Math.min(1,last));d[i]=last*.35+(Math.random()*2-1)*.65}
   }
   if(this.ctx.state==="suspended")this.ctx.resume().catch(()=>{});this.loadSamples();
   return true;
  }catch{return false}
 }
 setSound(on){this.sound=on;if(on){if(this.activate())this.master.gain.setTargetAtTime(.68,this.ctx.currentTime,.04)}else{this.stopAudio();if(this.master)this.master.gain.setTargetAtTime(.0001,this.ctx.currentTime,.02)}}
 setHaptic(on){this.haptic=Boolean(on);if(!this.haptic)this.cancelHaptic()}
 cancelHaptic(){this.hapticUntil=0;this.hapticPriority=0;this.nextRumbleAt=0;if(this.hapticSupported)try{navigator.vibrate(0)}catch{};this.onPulse?.(null,0)}
 // navigator.vibrate replaces any active pattern, so lower-priority road pulses cannot cut off ignition/braking.
 pulse(name,pattern=this.patterns[name],priority=this.priorities[name]||1){
  if(!this.haptic||document.hidden||!pattern)return false;
  const now=performance.now();if(now<this.hapticUntil&&priority<this.hapticPriority)return false;
  const duration=Array.isArray(pattern)?pattern.reduce((a,b)=>a+b,0):pattern;
  this.hapticUntil=now+duration;this.hapticPriority=priority;
  if(this.hapticSupported){const old=this.lastVibrationResult;try{this.lastVibrationResult=navigator.vibrate(pattern)!==false}catch{this.lastVibrationResult=false}if(old!==this.lastVibrationResult)this.onHapticStatus?.(this.lastVibrationResult)}
  // Visual edge highlight is not a vibration motor. It also works on iOS or blocked browsers.
  this.onPulse?.(name,duration);
  return true;
 }
 updateHapticDrive(kind,state){
  if(!state.ignition||!this.haptic||document.hidden)return;
  const now=performance.now(),speed=Math.abs(state.speed),moving=speed>.045;
  if(state.brake||now<this.nextRumbleAt||now<this.hapticUntil)return;
  if(!moving){this.nextRumbleAt=now+1400;return} // no exhausting background buzz while idling
  const load=Math.min(1,speed/.9),heavy=kind==="truck",boost=state.accel?12:0,turn=Math.abs(state.steer)>14?8:0;
  const width=Math.round((heavy?27:18)+load*12+boost+turn);
  // Short intermittent road/engine pulses depending on speed, load and steering. Reverse warning has its own cue.
  this.pulse("road",Math.min(62,width),1);
  this.nextRumbleAt=now+Math.round((heavy?690:760)-load*160-(state.accel?70:0));
 }

 track(src){this.effects.add(src);src.addEventListener("ended",()=>this.effects.delete(src),{once:true});return src}
 tone(f1,f2,dur,amp=.06,type="sine",delay=0,attack=.016){
  if(!this.sound||!this.ctx||document.hidden)return;
  const c=this.ctx,t=c.currentTime+delay,o=this.track(c.createOscillator()),a=c.createGain();
  o.type=type;o.frequency.setValueAtTime(f1,t);o.frequency.exponentialRampToValueAtTime(Math.max(15,f2),t+dur);
  a.gain.setValueAtTime(.0001,t);a.gain.exponentialRampToValueAtTime(amp,t+Math.min(attack,dur*.5));a.gain.exponentialRampToValueAtTime(.0001,t+dur);
  o.connect(a).connect(this.master);o.start(t);o.stop(t+dur+.03);
 }
 air(dur,amp=.07,f1=800,f2=1800,delay=0,attack=.05,type="bandpass"){
  if(!this.sound||!this.ctx||!this.noise||document.hidden)return;
  const c=this.ctx,t=c.currentTime+delay,n=this.track(c.createBufferSource()),filter=c.createBiquadFilter(),a=c.createGain();
  n.buffer=this.noise;n.loop=true;filter.type=type;filter.Q.value=type==="bandpass"?.85:.5;
  filter.frequency.setValueAtTime(f1,t);filter.frequency.exponentialRampToValueAtTime(f2,t+dur);
  a.gain.setValueAtTime(.0001,t);a.gain.exponentialRampToValueAtTime(amp,t+Math.min(attack,dur*.5));a.gain.exponentialRampToValueAtTime(.0001,t+dur);
  n.connect(filter).connect(a).connect(this.master);n.start(t);n.stop(t+dur+.03);
 }
 cue(name,vehicle="truck",haptic=true){
  if(haptic)this.pulse(name);
  if(!this.sound||!this.ctx||document.hidden)return;
  const t=(...a)=>this.tone(...a),n=(...a)=>this.air(...a);
  switch(name){
   case "select":t(vehicle==="truck"?158:285,vehicle==="truck"?132:420,.16,.045,"triangle");t(890,620,.055,.022,"sine");break;
   case "place":t(620,430,.075,.025,"sine");break;
   case "reset":t(490,240,.16,.028,"triangle");break;
   case "horn":t(vehicle==="truck"?105:145,vehicle==="truck"?105:145,.42,.105,"triangle",0,.06);t(vehicle==="truck"?158:220,vehicle==="truck"?158:220,.42,.065,"sawtooth",0,.07);break;
   case "light":t(1500,1050,.08,.038,"triangle");n(.12,.04,2300,4500,0,.009);break;
   case "ignition":if(this.drive)this.drive.startUntil=this.ctx.currentTime+2.1;this.playSample(vehicle+"_start",.72);break;
   case "launch":break;
   case "shift":break;
   case "brake":this.playSample("air_brake",.40);break;
   case "pass":n(.65,.17,380,2100,0,.19);n(.48,.09,2200,230,.17,.055);t(105,43,.48,.07,"sine",.12);break;
   case "leap":t(125,38,.62,.17,"sine");n(.35,.16,2500,180,.0,.008);t(310,120,.27,.04,"triangle");break;
   case "forward":n(.65,.14,190,3600,0,.32);t(68,115,.66,.10,"triangle");t(190,285,.35,.038,"sine",.24);break;
   case "with":t(720,510,.18,.045,"sine");n(.35,.03,900,150,.0,.02);break;
   case "zeal":t(125,34,.85,.20,"sine");t(57,43,.65,.1,"triangle");n(.58,.18,3600,180,.0,.01);t(220,220,.65,.05,"triangle",.05);t(329.6,329.6,.75,.04,"sine",.08);t(440,440,.85,.035,"sine",.12);break;
   case "resolve":t(220,220,.65,.045,"sine");t(329.6,329.6,.83,.04,"sine",.08);t(440,440,1.15,.045,"sine",.18);t(659.3,659.3,.95,.025,"sine",.23);break;
   case "success":t(523.25,523.25,.32,.045,"sine");t(659.25,659.25,.36,.043,"sine",.105);t(783.99,783.99,.6,.055,"triangle",.21);break;
  }
 }
 loadSamples(){
  if(this.sampleLoading)return this.sampleLoading;
  const c=this.ctx;
  this.sampleLoading=Promise.all(Object.entries(this.raw).map(async([name,p])=>{try{const bytes=await p;if(bytes)this.samples[name]=await c.decodeAudioData(bytes.slice(0));}catch{}}));
  return this.sampleLoading;
 }
 playSample(name,volume=.5){
  if(!this.sound||!this.ctx)return;
  const gen=this.soundGeneration;
  const play=()=>{if(!this.sound||gen!==this.soundGeneration||document.hidden)return;const buff=this.samples[name];if(!buff)return;const src=this.track(this.ctx.createBufferSource()),g=this.ctx.createGain();src.buffer=buff;g.gain.value=volume;src.connect(g).connect(this.master);src.start()};
  if(this.samples[name])play();else this.loadSamples().then(play);
 }
 startDrive(vehicle,elapsed=0,ignite=true){
  this.stopDrive();if(ignite)this.pulse("ignition");if(!this.sound||!this.activate())return;
  const d={vehicle,pending:true,startUntil:0,ratio:0,accel:false};this.drive=d;
  if(ignite)this.cue("ignition",vehicle,false);
  const start=()=>{if(this.drive!==d||!this.sound||document.hidden)return;
    const c=this.ctx,idleBuffer=this.samples[vehicle+"_idle"],loadBuffer=this.samples[vehicle+"_load"];if(!idleBuffer){d.pending=false;return}
    const out=c.createGain(),idleGain=c.createGain(),loadGain=c.createGain(),filter=c.createBiquadFilter();
    out.gain.value=.001;idleGain.gain.value=.55;loadGain.gain.value=.001;filter.type="lowpass";filter.frequency.value=4800;filter.Q.value=.4;
    idleGain.connect(filter);loadGain.connect(filter);filter.connect(out);out.connect(this.master);
    const loop=(buffer,gain)=>{if(!buffer)return null;const src=c.createBufferSource();src.buffer=buffer;src.loop=true;src.connect(gain);src.start();return src};
    Object.assign(d,{pending:false,out,idleGain,loadGain,filter,idle:loop(idleBuffer,idleGain),load:loop(loadBuffer,loadGain)});
    this.updateVehicle(d.ratio,d.accel);
  };
  if(this.samples[vehicle+"_idle"]&&this.samples[vehicle+"_load"])start();else this.loadSamples().then(start);
 }
 updateVehicle(ratio,accel){
  const d=this.drive;if(!d||!this.ctx)return;
  ratio=Math.max(0,Math.min(1,ratio));d.ratio=ratio;d.accel=!!accel;if(!d.idle)return;
  const t=this.ctx.currentTime;const load=Math.max(0,Math.min(1,.74*ratio+(accel?.22:0))),idleRate=1+.44*ratio+(accel?.06:0),loadRate=.83+.46*ratio;
  d.idle.playbackRate.setTargetAtTime(idleRate,t,.12);if(d.load)d.load.playbackRate.setTargetAtTime(loadRate,t,.12);
  d.idleGain.gain.setTargetAtTime(.74*(1-.78*load),t,.13);d.loadGain.gain.setTargetAtTime(d.load ? .78*load : 0,t,.15);
  d.filter.frequency.setTargetAtTime(2100+2200*load,t,.15);d.out.gain.setTargetAtTime(t<d.startUntil ? .18 : .65+.20*load,t,.12);
 }
 stopDrive(){
  const d=this.drive;if(!d)return;this.drive=null;
  if(!d.out||!this.ctx)return;const t=this.ctx.currentTime;
  d.out.gain.cancelScheduledValues(t);d.out.gain.setTargetAtTime(.0001,t,.035);
  [d.idle,d.load].forEach(o=>{try{o?.stop(t+.2)}catch{}});
 }
 stopAudio(){this.soundGeneration++;this.stopDrive();for(const src of this.effects){try{src.stop()}catch{}}this.effects.clear()}
 stopAll(){this.stopAudio();this.cancelHaptic()}
};
