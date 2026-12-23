import {clamp} from './zeal-physics.js?v=22';
export function percentile(values,p,fallback){if(!values.length)return fallback;const s=[...values].sort((a,b)=>a-b);return s[Math.min(s.length-1,Math.floor(p*(s.length-1)))]}
export function analyseSignal(signal,db,rate){let sum=0,mean=0;for(const v of signal)mean+=v;mean/=signal.length;for(const v of signal)sum+=(v-mean)**2;const rms=Math.sqrt(sum/signal.length);let lo=0,total=0;for(let i=1;i<db.length;i++){const hz=i*rate/signal.length;if(hz>4500)break;const p=10**(Math.max(-115,db[i])/10);total+=p;if(hz<1600)lo+=p}let periodic=0;
 // Downsampled autocorrelation: measure repeating lip/tongue/voiced vibration.
 const stride=4,min=Math.max(2,Math.floor(rate/420/stride)),max=Math.min(Math.floor(rate/45/stride),Math.floor(signal.length/stride/2));for(let lag=min;lag<=max;lag+=2){let dot=0,aa=0,bb=0;for(let i=lag*stride;i<signal.length;i+=stride){let a=signal[i]-mean,b=signal[i-lag*stride]-mean;dot+=a*b;aa+=a*a;bb+=b*b}periodic=Math.max(periodic,dot/Math.sqrt(aa*bb+1e-12))}return {rms,low:total?lo/total:0,periodic}}
// Gentle voice mode: calibrate to the user's own comfortable sound, not a fixed loudness.
const hasEngineTone=a=>a.low>=.24||a.periodic>=.24;
export function voiceFloor(noise,active=false){
 return Math.max(active?.00085:.0012,noise*(active?1.14:1.25)+(active?.0002:.00035));
}
export function calibrate(quiet,buzz){
 const noise=Math.max(.0006,percentile(quiet.map(a=>a.rms),.65,.004));
 const floor=voiceFloor(noise);
 const good=buzz.filter(a=>Number.isFinite(a.rms)&&a.rms>floor&&hasEngineTone(a));
 // Short, gentle sounds are enough; transient taps alone are not calibration.
 const peak=Math.max(floor+Math.max(.0018,noise*.22),percentile(good.map(a=>a.rms),.72,floor+.002));
 return {noise,ambient:noise,peak,valid:good.length>=Math.max(3,Math.ceil(buzz.length*.08))};
}
export function voiceTarget(a,settings,active=false){
 const floor=voiceFloor(settings.noise,active);
 if(!a||!Number.isFinite(a.rms)||a.rms<=floor||!hasEngineTone(a))return 0;
 const range=Math.max(.0012,settings.peak-floor);
 const amount=clamp((a.rms-floor)/range,0,1);
 // Boost small signals while leaving a low-power range for bridges and speed bumps.
 return clamp(.12+.88*Math.pow(amount,.68)*1.14,0,1);
}
export function adaptNoise(a,settings){
 const ambient=settings.ambient??settings.noise;
 // Do not teach the detector that a quiet engine sound is background noise.
 if(a.rms<=settings.noise*1.1)
  settings.noise=clamp(settings.noise+(a.rms-settings.noise)*.005,.0006,ambient*1.3);
}
