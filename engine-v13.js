// User-activated HTML media playback; no async decode dependency for engine audio.
export class EngineAudio{
 constructor(onStatus=()=>{},makeAudio=url=>new Audio(url)){this.onStatus=onStatus;this.makeAudio=makeAudio;this.on=true;this.kind=null;this.active=false;this.current=null;this.playing=null;this.generation=0;this.bank={};this.load=false;this.speed=0}
 item(name){if(!this.bank[name]){const a=this.makeAudio('audio/'+name+'.wav?v=13');a.preload='auto';a.playsInline=true;a.setAttribute?.('playsinline','');a.preservesPitch=false;a.webkitPreservesPitch=false;this.bank[name]=a}return this.bank[name]}
 async play(a,label,gen=this.generation){try{const p=a.play();if(p?.then)await p;if(gen!==this.generation||!this.on){a.pause();return false}this.onStatus('Playing '+label);return true}catch(e){if(gen===this.generation)this.onStatus('Sound blocked · tap Sound test or Start again');return false}}
 start(kind,withStart=true){this.stop();this.kind=kind;this.active=true;if(!this.on)return;const a=this.item(kind+'_idle');a.loop=true;a.volume=.85;a.playbackRate=1;this.current=a;this.playing=a;this.play(a,kind+' engine');if(withStart){const s=this.item(kind+'_start');s.loop=false;s.volume=.8;s.currentTime=0;this.play(s,kind+' ignition')}}
 setEnabled(on){this.on=on;const kind=this.kind,active=this.active;if(!on){this.stop(false);this.onStatus('Sound off')}else if(active&&kind)this.start(kind,false);else this.onStatus('Sound on · tap Sound test')}
 test(kind){this.on=true;const a=this.item(kind+'_start');a.loop=false;a.currentTime=0;a.volume=1;return this.play(a,kind+' sound test')}
 update(speed,accelerate,gesture=false){this.speed=speed;this.load=!!accelerate;if(!this.active||!this.on||!this.kind)return;
  const wanted=this.item(this.kind+(accelerate?'_load':'_idle'));wanted.loop=true;wanted.volume=.82;wanted.playbackRate=Math.max(.82,Math.min(1.65, .95+Math.abs(speed)*.65+(accelerate?.13:0)));
  if(this.current!==wanted){if(!gesture&&this.current?.paused===false&&accelerate)return;const old=this.current;this.current=wanted;const gen=this.generation;this.play(wanted,this.kind+' engine',gen).then(ok=>{if(ok&&this.current===wanted){this.playing=wanted;if(old!==wanted)old?.pause()}else if(this.current===wanted){this.current=old;if(old)old.playbackRate=1+Math.abs(speed)*.55}else if(this.current!==wanted&&this.playing!==wanted)wanted.pause()})}else if(wanted.paused&&gesture)this.play(wanted,this.kind+' engine');
 }
 brake(){if(!this.on||!this.active)return;const a=this.item('air_brake');a.loop=false;a.currentTime=0;a.volume=.7;this.play(a,'air brake')}
 stop(clear=true){this.generation++;for(const a of Object.values(this.bank)){a.pause();try{a.currentTime=0}catch{}}this.current=this.playing=null;if(clear)this.active=false}
}
