"use strict";
const LEAP_MISSIONS={
 free:{title:"Free drive",description:"Explore your desk without boundaries.",value:"Freedom"},
 brake:{title:"Precision stop",description:"Drive into the cyan stopping box and brake to a complete stop.",value:"Responsibility",target:{x:1.85,z:0,r:.27}},
 slalom:{title:"Handling",description:"Navigate the three cyan checkpoints in order.",value:"Direction",gates:[{x:.85,z:.28},{x:1.65,z:-.28},{x:2.5,z:.28}]},
 gradient:{title:"Gradient climb",description:"Drive up the blue virtual ramp and stop on the platform.",value:"Resilience",target:{x:2.45,z:0,r:.32}}
};
function rampSurface(x,z,course){if(course!=="gradient"||Math.abs(z)>.45)return {y:0,slope:0};if(x<.45||x>3.05)return {y:0,slope:0};if(x<1.95)return {y:(x-.45)*.12,slope:.12};return {y:.18,slope:0}}
class LeapMission{
 constructor(mode="free"){this.reset(mode)}
 reset(mode=this.mode){this.mode=LEAP_MISSIONS[mode]?mode:"free";this.index=0;this.done=false;this.started=false;this.elapsed=0;this.message=LEAP_MISSIONS[this.mode].description;this.score=0;this.result=null}
 tick(state,dt){
  if(this.mode==="free"||this.done)return null;
  if(Math.abs(state.speed)>.045||state.accel)this.started=true;if(!this.started)return null;
  this.elapsed+=dt;const m=LEAP_MISSIONS[this.mode];
  if(this.mode==="slalom"){
   const t=m.gates[this.index];if(Math.hypot(state.x-t.x,state.z-t.z)<.34){this.index++;if(this.index===m.gates.length)return this.finish();this.message="Checkpoint "+(this.index+1)+" of "+m.gates.length+" · follow the next cyan gate";return "checkpoint"}
  }else if(Math.abs(state.speed)<.035&&state.distance>.8&&Math.hypot(state.x-m.target.x,state.z-m.target.z)<m.target.r)return this.finish();
  return null
 }
 finish(){this.done=true;this.score=Math.max(10,Math.round(100-Math.max(0,this.elapsed-8)*1.5));this.result={mode:this.mode,score:this.score,time:Math.round(this.elapsed),value:LEAP_MISSIONS[this.mode].value};this.message="Challenge complete · "+this.result.value;return "complete"}
}
window.LeapMission=LeapMission;window.LEAP_MISSIONS=LEAP_MISSIONS;window.rampSurface=rampSurface;
