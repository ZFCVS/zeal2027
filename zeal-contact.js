// Shared geometry and contact profile, in the same course coordinates.
import {surface,BRIDGE,BUMPS,MUD,SEESAW,ROCKS,rockHeight,LEAPS} from './zeal-physics.js?v=38';
export const WHEEL_RADIUS=.22;
export const BUMP_HALF=.65;
export const BUMP_SEGMENTS=16;
export const AXLES={truck:[.94,.33,-.68,-.94,-1.14],bus:[.71,-.71]};
export function bumpHeight(dx){
 if(Math.abs(dx)>=BUMP_HALF)return 0;
 const step=BUMP_HALF*2/BUMP_SEGMENTS,idx=(dx+BUMP_HALF)/step,i=Math.floor(idx),a=i*step-BUMP_HALF,b=a+step;
 const h=x=>.09*(1+Math.cos(Math.PI*x/BUMP_HALF));
 return h(a)+(h(b)-h(a))*(idx-i)
}
export function roadHeight(x,z=0,bridgeRoll=0,seesaw=0){
 if(x>=BRIDGE[0]&&x<=BRIDGE[1])return .005/Math.cos(bridgeRoll)-z*Math.tan(bridgeRoll);
 if(x>=SEESAW[0]&&x<=SEESAW[1])return (x-(SEESAW[0]+SEESAW[1])/2)*Math.tan(seesaw);
 if(x>=ROCKS[0]&&x<=ROCKS[1])return rockHeight(x,z);
 if(LEAPS.some(l=>x>=l[1]&&x<l[2]))return -.68;
 if(x>=MUD[0]&&x<=MUD[1])return .027;
 for(const k of BUMPS)if(Math.abs(x-k)<BUMP_HALF)return bumpHeight(x-k);
 return surface(x).y;
}
// Circular wheel envelope: support is the maximum centre height required by
// every point under the tyre, not merely the road height at its centre.
export function wheelHeight(x,z=0,roll=0,seesaw=0){
 let h=-Infinity,r=WHEEL_RADIUS;
 for(let i=0;i<=44;i++){let dx=-r+i*r*2/44;h=Math.max(h,roadHeight(x+dx,z,roll,seesaw)+Math.sqrt(Math.max(0,r*r-dx*dx)))}
 for(const edge of LEAPS.flatMap(l=>[l[1]-.0001,l[2]])){const dx=edge-x;if(Math.abs(dx)<=r)h=Math.max(h,roadHeight(edge,z,roll,seesaw)+Math.sqrt(Math.max(0,r*r-dx*dx)))}
 return h+.002
}
export function contactPose(x,kind,roll=0,seesaw=0){
 const axles=AXLES[kind]||AXLES.truck, rear=axles.at(-1),front=axles[0];
 const contact=a=>(wheelHeight(x+a,-.38,roll,seesaw)+wheelHeight(x+a,.38,roll,seesaw))/2;
 const f=contact(front),r=contact(rear),pitch=Math.atan2(f-r,front-rear);
 let y=(r+(f-r)*(-rear)/(front-rear))-WHEEL_RADIUS;
 // Maintain belly clearance at the crest or on a bump between the axles.
 for(let u=-1.22;u<=1.22;u+=.01)y=Math.max(y,roadHeight(x+u,0,roll,seesaw)-Math.tan(pitch)*u-.175);
 for(const edge of LEAPS.flatMap(l=>[l[1]-.0001,l[2]])){const u=edge-x;if(Math.abs(u)<=1.22)y=Math.max(y,roadHeight(edge,0,roll,seesaw)-Math.tan(pitch)*u-.175)}
 return {y,pitch,roll,contacts:axles.flatMap(a=>[-.38,.38].map(z=>({x:x+a,y:wheelHeight(x+a,z,roll,seesaw),z})))}
}
