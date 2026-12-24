export const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export const LENGTH=96,GATES=[46],BRIDGE=[18,28],HILL=[31,37,39,44],BUMPS=[60.5,63,65.5],MUD=[];
export const SEESAW=[],ROCKS=[],ROCK_BUMPS=[];
export const LEAPS=[[5,8,11.5,14.5],[48,51,54.5,57.5],[82,85,88.5,91.5]];
export const LEAP=LEAPS.at(-1);
export const leapNear=(x,before=0,after=0)=>LEAPS.find(l=>x>=l[0]-before&&x<l[3]+after);
export const inZone=(x,z)=>x>=z[0]&&x<z[1];
export function gateOpen(t,i){return ((t+i*2.1)%6.8+6.8)%6.8>=2.7}
export function rockHeight(x,z=0){let y=0;for(let i=0;i<ROCK_BUMPS.length;i++){const u=(x-ROCK_BUMPS[i])/.56;if(Math.abs(u)<1)y=Math.max(y,(.065+(i%3)*.015)*(1+.22*Math.sign(z)*Math.sin(i*2))*(1+Math.cos(Math.PI*u)))}return y}
export function seesawPitch(){return 0}
export function surface(x){let [a,b,c,d]=HILL;if(x>=a&&x<b)return {y:(x-a)*.28,pitch:Math.atan(.28)};if(x>=b&&x<c)return {y:1.68,pitch:0};if(x>=c&&x<d)return {y:1.68-(x-c)*.336,pitch:-Math.atan(.336)};for(const k of BUMPS){let u=(x-k)/.65;if(Math.abs(u)<1)return {y:.09*(1+Math.cos(Math.PI*u)),pitch:Math.atan(-.09*Math.PI/.65*Math.sin(Math.PI*u))}}if(inZone(x,ROCKS))return {y:rockHeight(x),pitch:Math.atan((rockHeight(x+.025)-rockHeight(x-.025))/.05)};const leap=leapNear(x);if(leap){if(x<leap[1])return {y:(x-leap[0])*.24,pitch:Math.atan(.24)};if(x>=leap[2])return {y:(leap[3]-x)*.24,pitch:-Math.atan(.24)}}return {y:0,pitch:0}}
export function newRun(){return {x:1.7,v:0,t:0,roll:0,stress:0,spin:0,penalty:0,passed:GATES.map(()=>false),checkpoint:1.7,finished:false,events:[],cool:0,throttle:0,idleBridge:0,fall:0,fallX:0,fallReturn:BRIDGE[0]-1.6,bumped:BUMPS.map(()=>false),rollback:false,mudWarn:false,rockHit:[],jump:false,jumpSpeed:0,jumpIndex:-1}}
export function stageOf(x){const leap=leapNear(x);if(leap)return ['Opening leap','Middle leap','The Zeal Leap'][LEAPS.indexOf(leap)];return x<LEAPS[0][0]?'Build momentum':x<BRIDGE[0]?'Bridge approach':x<BRIDGE[1]?'Shaky bridge':x<HILL[0]?'Hill approach':x<HILL[3]?'Hill climb & descent':x<LEAPS[1][0]?'Timing gate':x<LEAPS[2][0]?'Speed breakers':'Finish line'}
export function instructionFor(s){const x=s.x;if(s.jump)return 'Airborne · momentum carries you';if(x>=BRIDGE[0]-1.5&&x<BRIDGE[1])return 'Gentle steady sound · keep moving';if(x>=HILL[0]&&x<HILL[1])return 'Keep sounding uphill · avoid rollback';if(x>=BUMPS[0]-1.5&&x<BUMPS.at(-1)+1)return 'Ease over the speed breakers';if(leapNear(x,3))return 'Keep sounding to build momentum';return 'Make sound to move the vehicle'}
export function jumpPose(x){const l=leapNear(x)||LEAP,p=clamp((x-l[1])/(l[2]-l[1]),0,1);return {y:.72+Math.sin(p*Math.PI)*.62,pitch:.23*(1-2*p)}}
export function tick(s,input,dt){
 if(s.finished)return s;dt=clamp(dt,0,.05);s.events=[];s.t+=dt;s.throttle=clamp(input,0,1);
 if(s.fall>0){s.fall+=dt;s.v=0;if(s.fall>=1.8){s.fall=0;s.x=s.fallReturn;s.v=0;s.stress=s.roll=s.idleBridge=0;s.jump=false;s.jumpIndex=-1;s.cool=.6;s.events.push('retry')}return s}
 s.cool=Math.max(0,s.cool-dt);if(s.cool>0){s.v=0;return s}
 const onBridge=inZone(s.x,BRIDGE),seesaw=inZone(s.x,SEESAW),rocks=inZone(s.x,ROCKS),climbing=s.x>=HILL[0]&&s.x<HILL[1],mud=inZone(s.x,MUD);
 const fail=(event,back)=>{s.penalty++;s.fall=.01;s.fallX=s.x;s.fallReturn=back;s.v=0;s.events.push(event)};
 let goal=s.throttle*2.7;if(climbing)goal=s.throttle<.14?-.90:goal-.70;if(mud)goal=s.throttle<.53?0:goal*.62;if(!climbing&&s.throttle<.065)goal=0;
 if(s.jump)goal=s.jumpSpeed;
 // Silence brakes immediately on level ground; gravity takes over on the uphill.
 const silent=s.easyAssist&&s.throttle<=.001;
 const soundBrake=silent&&!climbing&&!s.jump;if(soundBrake)goal=0;
 if(silent&&climbing&&s.v>0)s.v=0;
 if(climbing&&goal<0&&!s.rollback){s.events.push('rollback');s.rollback=true}if(!climbing||goal>=0)s.rollback=false;
 if(mud&&goal===0&&s.throttle>.06&&!s.mudWarn){s.events.push('mud');s.mudWarn=true}if(!mud||goal>0)s.mudWarn=false;
 if(s.jump)s.v=s.jumpSpeed;else if(soundBrake)s.v=0;else s.v+=(goal-s.v)*(1-Math.exp(-dt*(goal<s.v?6:2.8)));if(Math.abs(s.v)<.018)s.v=0;
 if(onBridge||seesaw){s.idleBridge=s.v<.16?s.idleBridge+dt:Math.max(0,s.idleBridge-dt*.9);const cap=onBridge?1.22:1.35;let danger=Math.max(0,s.v-cap)*.85+Math.max(0,s.throttle-.61)*.9;s.stress=clamp(s.stress+(danger-.17)*dt,0,1.2);s.roll=Math.sin(s.t*6)*(.04+s.stress*.26+s.idleBridge*.07);if(s.stress>=1||s.idleBridge>=(s.easyAssist?8:4.5)){fail(onBridge?(s.idleBridge>=(s.easyAssist?8:4.5)?'bridge_stall':'bridge'):'seesaw',BRIDGE[0]-1.6);return s}}
 else{s.stress=Math.max(0,s.stress-dt*.7);s.idleBridge=0;s.roll*=Math.exp(-8*dt)}
 let next=Math.max(1.7,s.x+s.v*dt);if(s.v<0&&next<HILL[0]){next=HILL[0]-.25;s.v=0}
 for(let i=0;i<GATES.length;i++){let stop=GATES[i]-1.47;if(!s.passed[i]&&s.x<=stop&&next>=stop){if(!gateOpen(s.t,i)){if(!s.easyAssist)s.penalty++;s.v=0;s.x=stop-.16;s.cool=s.easyAssist?.10:.7;s.events.push(s.easyAssist?'gate_wait':'gate');return s}s.passed[i]=true;s.checkpoint=stop;s.events.push('clear')}}
 for(let i=0;i<BUMPS.length;i++){let k=BUMPS[i];if(!s.bumped[i]&&s.x<k&&next>=k){s.bumped[i]=true;if(s.v>1.45){s.penalty++;s.v=.55;s.events.push('bump')}}}
 if(rocks)for(let i=0;i<ROCK_BUMPS.length;i++)if(!s.rockHit.includes(i)&&s.x<ROCK_BUMPS[i]&&next>=ROCK_BUMPS[i]){s.rockHit.push(i);if(s.v>1.42){s.penalty++;s.v=.65;s.events.push('rock')}}
 if(!s.jump){const index=LEAPS.findIndex(l=>s.x<l[1]&&next>=l[1]);if(index>=0){const l=LEAPS[index];if(s.v<2.0&&!s.easyAssist){fail('short_jump',Math.max(1.7,l[0]-3));return s}s.jump=true;s.jumpIndex=index;s.jumpSpeed=Math.max(s.v,s.easyAssist?2.1:0);s.events.push('jump')}}
 if(s.jump&&next>=LEAPS[s.jumpIndex][2]){s.jump=false;s.jumpIndex=-1;s.events.push('land')}
 s.spin+=(next-s.x)/.21;s.x=next;if(s.x>=LENGTH){s.x=LENGTH;s.finished=true;s.v=0;s.events.push('finish')}return s
}
export function voiceLevel(rms,noise,peak,lowFraction=1){let floor=Math.max(.006,noise*1.55+.004),range=Math.max(.018,peak-floor);return lowFraction<.10?0:clamp((rms-floor)/range,0,1)}
export function score(s){return Math.max(0,Math.round(2000-s.penalty*150-s.t*10))}

export const OBSTACLES=[['Opening leap',14.5],['Shaky bridge',28],['Uphill climb',44],['Timing gate',47],['Second leap',57.5],['Speed breakers',66.5],['Final Zeal leap',91.5]];
