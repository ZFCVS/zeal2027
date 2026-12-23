import {clamp,BRIDGE,HILL,MUD,SEESAW,ICE,ROCKS,WIND,LEAP,GATES,gateOpen} from './zeal-physics.js?v=31';
export function percentile(values,p,fallback){if(!values.length)return fallback;const s=[...values].sort((a,b)=>a-b);return s[Math.min(s.length-1,Math.floor(p*(s.length-1)))]}
export function analyseSignal(signal,db,rate){let sum=0,mean=0;for(const v of signal)mean+=v;mean/=signal.length;for(const v of signal)sum+=(v-mean)**2;const rms=Math.sqrt(sum/signal.length);let lo=0,total=0;for(let i=1;i<db.length;i++){const hz=i*rate/signal.length;if(hz>4500)break;const p=10**(Math.max(-115,db[i])/10);total+=p;if(hz<1600)lo+=p}let periodic=0;
 // Downsampled autocorrelation: measure repeating lip/tongue/voiced vibration.
 const stride=4,min=Math.max(2,Math.floor(rate/420/stride)),max=Math.min(Math.floor(rate/45/stride),Math.floor(signal.length/stride/2));for(let lag=min;lag<=max;lag+=2){let dot=0,aa=0,bb=0;for(let i=lag*stride;i<signal.length;i+=stride){let a=signal[i]-mean,b=signal[i-lag*stride]-mean;dot+=a*b;aa+=a*a;bb+=b*b}periodic=Math.max(periodic,dot/Math.sqrt(aa*bb+1e-12))}return {rms,low:total?lo/total:0,periodic}}
// Gentle voice mode: calibrate to the user's own comfortable sound, not a fixed loudness.
const hasEngineTone=a=>a.low>=.24||a.periodic>=.24;
export function voiceFloor(noise,active=false){
 return Math.max(active?.00065:.0009,noise*(active?1.08:1.15)+(active?.00015:.00025));
}
export function calibrate(quiet,buzz){
 const noise=Math.max(.00045,percentile(quiet.map(a=>a.rms),.65,.004));
 const floor=voiceFloor(noise);
 const good=buzz.filter(a=>Number.isFinite(a.rms)&&a.rms>floor&&hasEngineTone(a));
 // Short, gentle sounds are enough; transient taps alone are not calibration.
 const peak=Math.max(floor+Math.max(.00075,noise*.12),percentile(good.map(a=>a.rms),.65,floor+.0015));
 return {noise,ambient:noise,peak,valid:good.length>=Math.max(3,Math.ceil(buzz.length*.08))};
}
export function voiceTarget(a,settings,active=false){
 const floor=voiceFloor(settings.noise,active);
 if(!a||!Number.isFinite(a.rms)||a.rms<=floor||!hasEngineTone(a))return 0;
 const range=Math.max(.00065,settings.peak-floor);
 const amount=clamp((a.rms-floor)/range,0,1.65);
 // Boost small signals while leaving a low-power range for bridges and speed bumps.
 return clamp(.10+.64*Math.pow(Math.min(1,amount),.60)+.26*Math.max(0,amount-1)/.65,0,1);
}
export function adaptNoise(a,settings){
 const ambient=settings.ambient??settings.noise;
 // Do not teach the detector that a quiet engine sound is background noise.
 if(a.rms<=settings.noise*1.1)
  settings.noise=clamp(settings.noise+(a.rms-settings.noise)*.005,.00045,ambient*1.3);
}

// Comfort drive: use a gentle voice as the main input; select an appropriate gear
// for each obstacle. Only unusually loud effort pushes into the risky speed band.
// Silence always returns zero; timing at barriers remains entirely player-controlled.
export function assistVoiceThrottle(run,raw){
 if(!Number.isFinite(raw)||raw<=.105)return 0;
 const power=clamp(raw,0,1),excess=clamp((power-.85)/.15,0,1),x=run.x;
 const near=(zone,lead=1.1)=>x>=zone[0]-lead&&x<zone[1];
 if(x>=LEAP[0]-4&&x<LEAP[2])return .86+.12*power;
 if(near(BRIDGE,1.4)||near(SEESAW,1.4))return .36+.075*power+.19*excess;
 if(near(WIND,1.4))return .43+.09*power+.17*excess;
 if(near(ICE,1.4))return .42+.09*power+.11*excess;
 if(near(ROCKS,1.5)||x>=38&&x<46)return .38+.075*power+.16*excess;
 if(x>=HILL[0]-.8&&x<HILL[1])return .67+.19*power;
 if(near(MUD,.7))return .70+.18*power;
 return .57+.34*power;
}

// Very Easy: short, quiet, deliberate sounds refresh a limited drive window.
// The input is deliberately not proportional to volume: no shouting is needed.
export const EASY_DRIVE_SECONDS=4.5;
export function calibrateEasy(quiet){
 const noise=Math.max(.00012,percentile(quiet.filter(a=>Number.isFinite(a.rms)).map(a=>a.rms),.80,.001));
 return {noise,ambient:noise,peak:noise+.0005,valid:quiet.length>0};
}
export function easySoundDetected(a,settings){
 if(!a||!Number.isFinite(a.rms))return false;
 const margin=Math.max(.000045,settings.noise*.07);
 const above=a.rms>Math.max(.0002,settings.noise+margin);
 // At gentle levels a vowel, hum or rumbling mouth sound is sufficient. A
 // sustained stronger signal may also activate it without a particular pitch.
 return above&&(a.low>=.16||a.periodic>=.17||a.rms>settings.noise+3*margin);
}
export function newEasyDrive(){return {remaining:0,held:0,detected:false}}
export function easyDriveInput(a,settings,state,dt){
 dt=clamp(dt,0,.12);
 const heard=easySoundDetected(a,settings);
 state.held=heard?Math.min(.20,state.held+dt):0;
 state.detected=state.held>=.085;
 if(state.detected)state.remaining=EASY_DRIVE_SECONDS;
 else state.remaining=Math.max(0,state.remaining-dt);
 if(!heard&&a.rms<=settings.noise*1.04)
  settings.noise=clamp(settings.noise+(a.rms-settings.noise)*.004,.00012,settings.ambient*1.2);
 return state.remaining>0?.74:0;
}
export function easyGateWaiting(run){
 return GATES.some((g,i)=>!run.passed[i]&&g-1.47-run.x>=-.01&&g-1.47-run.x<1.6&&!gateOpen(run.t,i));
}
export function easyThrottle(run,raw){
 if(easyGateWaiting(run))return 0;
 return assistVoiceThrottle(run,raw);
}
