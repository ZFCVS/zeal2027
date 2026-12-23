export const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export const LENGTH=123,GATES=[8,34,47],BRIDGE=[12,22],HILL=[24,30,32,37],BUMPS=[],MUD=[39,44];
export const SEESAW=[52,62],ICE=[66,77],ROCKS=[81,89],WIND=[92,103],LEAP=[108,111,114.5,117.5];
export const ROCK_BUMPS=[81.7,83.4,85.1,86.7,88.3];
export const inZone=(x,z)=>x>=z[0]&&x<z[1];
export function gateOpen(t,i){return ((t+i*2.1)%6.8+6.8)%6.8>=2.7}
export function rockHeight(x,z=0){let y=0;for(let i=0;i<ROCK_BUMPS.length;i++){const u=(x-ROCK_BUMPS[i])/.56;if(Math.abs(u)<1)y=Math.max(y,(.065+(i%3)*.015)*(1+.22*Math.sign(z)*Math.sin(i*2))*(1+Math.cos(Math.PI*u)))}return y}
export function seesawPitch(x){return Math.sin(Math.PI*clamp((x-SEESAW[0])/(SEESAW[1]-SEESAW[0]),0,1))*clamp((x-(SEESAW[0]+SEESAW[1])/2)*.026,-.07,.07)}
export function surface(x){let [a,b,c,d]=HILL;if(x>=a&&x<b)return {y:(x-a)*.28,pitch:Math.atan(.28)};if(x>=b&&x<c)return {y:1.68,pitch:0};if(x>=c&&x<d)return {y:1.68-(x-c)*.336,pitch:-Math.atan(.336)};for(const k of BUMPS){let u=(x-k)/.65;if(Math.abs(u)<1)return {y:.09*(1+Math.cos(Math.PI*u)),pitch:Math.atan(-.09*Math.PI/.65*Math.sin(Math.PI*u))}}if(inZone(x,ROCKS))return {y:rockHeight(x),pitch:Math.atan((rockHeight(x+.025)-rockHeight(x-.025))/.05)};if(x>=LEAP[0]&&x<LEAP[1])return {y:(x-LEAP[0])*.24,pitch:Math.atan(.24)};if(x>=LEAP[2]&&x<LEAP[3])return {y:(LEAP[3]-x)*.24,pitch:-Math.atan(.24)};return {y:0,pitch:0}}
export function newRun(){return {x:1.7,v:0,t:0,roll:0,stress:0,spin:0,penalty:0,passed:GATES.map(()=>false),checkpoint:1.7,finished:false,events:[],cool:0,throttle:0,idleBridge:0,fall:0,fallX:0,fallReturn:10.4,bumped:BUMPS.map(()=>false),rollback:false,mudWarn:false,slip:0,rockHit:[],jump:false,jumpSpeed:0,wind:0}}
export function stageOf(x){return x<GATES[0]?'Precision checkpoint':x<BRIDGE[0]?'Bridge approach':x<BRIDGE[1]?'Water bridge':x<HILL[0]?'Hill approach':x<HILL[3]?'Hill climb & descent':x<MUD[1]?'Mud crossing':x<GATES[2]+1?'Barrier checkpoint':x<SEESAW[0]?'Seesaw approach':x<SEESAW[1]?'Seesaw bridge':x<ICE[0]?'Ice approach':x<ICE[1]?'Slippery road':x<ROCKS[0]?'Rocky approach':x<ROCKS[1]?'Rocky terrain':x<WIND[0]?'Crosswind approach':x<WIND[1]?'Crosswind bridge':x<LEAP[0]?'Build momentum':x<LEAP[3]?'The Zeal Leap':'Finish line'}
export function instructionFor(s){const x=s.x;if(s.jump)return 'Airborne · momentum carries you';if(GATES.some((g,i)=>!s.passed[i]&&g-x<4&&g-x>0&&!gateOpen(s.t,i)))return 'Stop sound · wait for green';if(x>=BRIDGE[0]-1.5&&x<BRIDGE[1])return 'Soft steady sound · keep moving';if(x>=HILL[0]&&x<HILL[1])return 'Keep your sound steady · avoid rollback';if(inZone(x,MUD))return 'Keep a gentle sound through mud';if(x>=SEESAW[0]-2&&x<SEESAW[1])return 'Balance · gentle steady power';if(x>=ICE[0]-2&&x<ICE[1])return 'Ice · ease on and off power';if(x>=ROCKS[0]-2&&x<ROCKS[1])return 'Slow and steady over rocks';if(x>=WIND[0]-2&&x<WIND[1])return 'Crosswind · steady medium power';if(x>=LEAP[0]-4&&x<LEAP[1])return 'Keep your sound steady for the leap';return 'Make a steady engine sound'}
export function jumpPose(x){let p=clamp((x-LEAP[1])/(LEAP[2]-LEAP[1]),0,1);return {y:.72+Math.sin(p*Math.PI)*.62,pitch:.23*(1-2*p)}}
export function tick(s,input,dt){
 if(s.finished)return s;dt=clamp(dt,0,.05);s.events=[];s.t+=dt;const old=s.throttle;s.throttle=clamp(input,0,1);
 if(s.fall>0){s.fall+=dt;s.v=0;if(s.fall>=1.8){s.fall=0;s.x=s.fallReturn;s.v=0;s.stress=s.roll=s.idleBridge=s.wind=s.slip=0;s.jump=false;s.cool=.6;s.events.push('retry')}return s}
 s.cool=Math.max(0,s.cool-dt);if(s.cool>0){s.v=0;return s}
 const onBridge=inZone(s.x,BRIDGE),seesaw=inZone(s.x,SEESAW),ice=inZone(s.x,ICE),rocks=inZone(s.x,ROCKS),wind=inZone(s.x,WIND),climbing=s.x>=HILL[0]&&s.x<HILL[1],mud=inZone(s.x,MUD);
 const fail=(event,back)=>{s.penalty++;s.fall=.01;s.fallX=s.x;s.fallReturn=back;s.v=0;s.events.push(event)};
 let goal=s.throttle*2.7;if(climbing)goal=s.throttle<.14?-.90:goal-.70;if(mud)goal=s.throttle<.53?0:goal*.62;if(!climbing&&s.throttle<.065)goal=0;
 if(ice){goal*=.78;s.slip=clamp(s.slip+(Math.max(0,s.throttle-.55)*1.3+Math.abs(s.throttle-old)*.8-.18)*dt,0,1.1);if(s.slip>=1){s.penalty++;s.v=.15;s.slip=.18;s.cool=.65;s.events.push('skid');return s}goal*=1-.55*s.slip}else s.slip=Math.max(0,s.slip-dt);
 if(s.jump)goal=s.jumpSpeed;
 // Silence brakes immediately on level ground; gravity takes over on the uphill.
 const silent=s.easyAssist&&s.throttle<=.001;
 const soundBrake=silent&&!climbing&&!s.jump;if(soundBrake)goal=0;
 if(silent&&climbing&&s.v>0)s.v=0;
 if(climbing&&goal<0&&!s.rollback){s.events.push('rollback');s.rollback=true}if(!climbing||goal>=0)s.rollback=false;
 if(mud&&goal===0&&s.throttle>.06&&!s.mudWarn){s.events.push('mud');s.mudWarn=true}if(!mud||goal>0)s.mudWarn=false;
 if(s.jump)s.v=s.jumpSpeed;else if(soundBrake)s.v=0;else s.v+=(goal-s.v)*(1-Math.exp(-dt*(ice?1.15:goal<s.v?6:2.8)));if(Math.abs(s.v)<.018)s.v=0;
 if(onBridge||seesaw||wind){s.idleBridge=s.v<.16?s.idleBridge+dt:Math.max(0,s.idleBridge-dt*.9);const cap=onBridge?1.22:seesaw?1.35:1.65;let danger=Math.max(0,s.v-cap)*.85+Math.max(0,s.throttle-(wind?.72:.61))*.9;s.stress=clamp(s.stress+(danger-.17)*dt,0,1.2);s.roll=Math.sin(s.t*(wind?3:6))*(.04+s.stress*.26+s.idleBridge*.07);if(wind)s.wind=Math.sin(s.t*3)*(.08+s.stress*.42);if(s.stress>=1||s.idleBridge>=(s.easyAssist?8:4.5)){fail(onBridge?(s.idleBridge>=(s.easyAssist?8:4.5)?'bridge_stall':'bridge'):seesaw?'seesaw':'wind',onBridge?10.4:seesaw?SEESAW[0]-2:WIND[0]-2);return s}}
 else{s.stress=Math.max(0,s.stress-dt*.7);s.idleBridge=0;s.roll*=Math.exp(-8*dt);s.wind*=Math.exp(-8*dt)}
 let next=Math.max(1.7,s.x+s.v*dt);if(s.v<0&&next<HILL[0]){next=HILL[0]-.25;s.v=0}
 for(let i=0;i<GATES.length;i++){let stop=GATES[i]-1.47;if(!s.passed[i]&&s.x<=stop&&next>=stop){if(!gateOpen(s.t,i)){if(!s.easyAssist)s.penalty++;s.v=0;s.x=stop-.16;s.cool=s.easyAssist?.10:.7;s.events.push(s.easyAssist?'gate_wait':'gate');return s}s.passed[i]=true;s.checkpoint=stop;s.events.push('clear')}}
 for(let i=0;i<BUMPS.length;i++){let k=BUMPS[i];if(!s.bumped[i]&&s.x<k&&next>=k){s.bumped[i]=true;if(s.v>1.45){s.penalty++;s.v=.55;s.events.push('bump')}}}
 if(rocks)for(let i=0;i<ROCK_BUMPS.length;i++)if(!s.rockHit.includes(i)&&s.x<ROCK_BUMPS[i]&&next>=ROCK_BUMPS[i]){s.rockHit.push(i);if(s.v>1.42){s.penalty++;s.v=.65;s.events.push('rock')}}
 if(!s.jump&&s.x<LEAP[1]&&next>=LEAP[1]){if(s.v<2.0){fail('short_jump',LEAP[0]-3);return s}s.jump=true;s.jumpSpeed=s.v;s.events.push('jump')}
 if(s.jump&&next>=LEAP[2]){s.jump=false;s.events.push('land')}
 s.spin+=(next-s.x)/.21;s.x=next;if(s.x>=LENGTH){s.x=LENGTH;s.finished=true;s.v=0;s.events.push('finish')}return s
}
export function voiceLevel(rms,noise,peak,lowFraction=1){let floor=Math.max(.006,noise*1.55+.004),range=Math.max(.018,peak-floor);return lowFraction<.10?0:clamp((rms-floor)/range,0,1)}
export function score(s){return Math.max(0,Math.round(1000-s.penalty*90-Math.max(0,s.t-90)*5))}
