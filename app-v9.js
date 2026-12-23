"use strict";
const $=id=>document.getElementById(id);
const pages=[...document.querySelectorAll(".page")];
let page="intro",stream=null,vehicle="truck",scale=.48,pos={x:.5,y:.64},raf=0,prev=0,drag=false,revealTimers=[],current=null;
const c=$("canvas"),g=c.getContext("2d"),feedback=new LeapFeedback(),physics=new VehiclePhysics(),mission=new LeapMission();
const options={headlights:"auto",signal:"off",night:false,technology:false};let revealAt=0,revealFinishing=false,recording=null,captureRequested=false,recTimer=0;let lastMissionStatus="",completedChallenge=null,pendingSubmission=null;let campaign=new CampaignClient();
const clamp=(n,min,max)=>Math.min(max,Math.max(min,n));
let orbit=0,manualOrbit=0,motion=false,motionBase=null,motionYaw=0,motionTarget=0,motionReceived=false,lightLevel=1,lastLightSample=0,previousGear="D",lastSpeed=0,lastPulse=0,previousBrake=false,xrScanStatus="",motionTimeout=0,xrPrev=0,ignitionShown=null;
const sample=document.createElement("canvas");sample.width=sample.height=24;const sampleCtx=sample.getContext("2d",{willReadFrequently:true});
const desk=new DeskSurface();let nativeSupported=false,deskTracked=false,cameraRequest=0,cameraOpening=false,markerStartedAt=0,xrStartedAt=0,lastRenderFailure=0;
const names=["Side · right","Front quarter","Front","Front quarter","Side · left","Rear quarter","Rear","Rear quarter"];
let graphics3d=null,graphicsFailed=false,deskEverLocked=false,offscreen=false,elevation=.47,motionElevation=.47;
const spatialCallbacks={
 getState:()=>physics,getScale:()=>scale,getVehicle:()=>vehicle,
 onVisibility:(visible)=>{if(offscreen===!visible)return;offscreen=!visible;$("sceneStatus").textContent=visible?"Tabletop tracked":"Vehicle off-screen";$("scenePrompt").textContent=visible?"Vehicle in view · drive or walk around it":"Pan your phone across the desk to find the vehicle. Its position is unchanged."},
 onFrame:(now)=>{advanceReveal(now);if(xrPrev&&spatial.anchor){const dt=Math.min(.04,Math.max(0,(now-xrPrev)/1000));stepDrive(dt);realAudio(dt);refreshControls()}xrPrev=now},
 onStart:()=>{stopCamera();disableMotion();resetPhysics();xrPrev=0;xrStartedAt=performance.now();xrScanStatus="";refreshControls();$("placeAR").hidden=false;$("exitAR").hidden=false;$("sceneStatus").textContent="Surface AR · scanning";$("scenePrompt").textContent="Aim down at a textured flat desk. Vehicle places automatically.";$("placeAR").disabled=true},
 onScan:()=>{xrStartedAt=performance.now();xrScanStatus="";$("scenePrompt").textContent="Aim down at desk to place automatically";$("placeAR").textContent="Place on desk";$("placeAR").disabled=true},
 onPlace:()=>{campaign.event("tracking_lock",{tracking:"native",vehicle});offscreen=false;resetPhysics();refreshControls();feedback.activate();feedback.cue("place",vehicle);$("sceneStatus").textContent="Tabletop tracked";$("scenePrompt").textContent="Walk around the vehicle to inspect it";$("placeAR").textContent="Reposition";$("placeAR").disabled=false},
 onTracking:(found,placed)=>{if(placed){if($("sceneStatus").textContent==="Surface tracking paused"){$("sceneStatus").textContent="Tabletop tracked";$("scenePrompt").textContent="Tracking recovered. Switch on ignition."}return;}const waiting=performance.now()-xrStartedAt>6500;const status=found?"Surface detected":waiting?"Surface not found":"Looking for a surface";if(status!==xrScanStatus){xrScanStatus=status;$("sceneStatus").textContent=status;$("placeAR").disabled=!found;$("scenePrompt").textContent=found?"Hold steady — placing automatically":waiting?"Try a textured desk or tap Camera preview.":"Aim down and move slowly over the desk"}},
 onPoseLost:()=>{if($("sceneStatus").textContent!=="Surface tracking paused")campaign.event("tracking_lost",{tracking:"native",vehicle});$("sceneStatus").textContent="Surface tracking paused";$("scenePrompt").textContent="Move slowly or use Camera preview.";releaseControls();physics.speed=0;physics.ignition=false;feedback.stopAll();refreshControls()},
 onEnd:()=>{feedback.stopAll();resetPhysics();xrPrev=0;refreshControls();$("placeAR").hidden=true;$("exitAR").hidden=true;$("sceneStatus").textContent="Preview mode";$("scenePrompt").textContent="Tap to place. Adjust view with the slider.";refreshHint()}
};
let spatial={session:null,anchor:null};
function resetPhysics(){physics.reset();Object.assign(physics,options);mission.reset();physics.course=mission.mode;physics.gate=0;revealAt=0;revealFinishing=false;updateMission();}
function updateMission(event){const active=mission.mode!=="free";$("missionProgress").hidden=!active;$("missionHint").textContent=mission.message;
 $("missionTimer").textContent=Math.floor(mission.elapsed)+" s";const steps=mission.mode==="slalom"?3:1;$("missionMeter").max=steps;$("missionMeter").value=mission.done?steps:mission.index;
 $("missionStatus").textContent=mission.done?mission.score+"/100 · complete":!mission.started?"Ready":mission.mode==="slalom"?"Checkpoint "+(mission.index+1)+"/3":"In progress";
 physics.gate=mission.index;
 if(event==="checkpoint"){feedback.cue("place",vehicle);$("scenePrompt").textContent=mission.message}
 if(event==="complete"){completedChallenge={...mission.result};campaign.event("mission_complete",{mode:mission.mode,vehicle,score:mission.score,seconds:Math.round(mission.elapsed)});feedback.cue("success",vehicle);$("scenePrompt").textContent="Challenge complete · "+mission.result.value+" · "+mission.score+"/100"}
}
function stepDrive(dt){if(revealAt)return;physics.update(dt,vehicle);const event=mission.tick(physics,dt);if(event||mission.mode!=="free")updateMission(event)}
$("missionSelect").onchange=()=>{const mode=$("missionSelect").value;if(!LEAP_MISSIONS[mode])return;releaseControls();feedback.stopAll();mission.reset(mode);completedChallenge=null;campaign.event("mission",{mode,vehicle});resetPhysics();graphics3d?.resetCenter();offscreen=false;refreshControls();$("scenePrompt").textContent=mission.message};
function advanceReveal(now){if(!revealAt)return;physics.reveal=Math.min(1,(now-revealAt)/1800)}

function init3D(VehicleScene3D,Spatial3D){try{graphics3d=new VehicleScene3D($("modelCanvas"));spatial=new Spatial3D(spatialCallbacks,graphics3d);$("vehicleFallback").hidden=true;Spatial3D.supported().then(v=>{nativeSupported=v&&!graphics3d.renderer.software;$("spatialView").hidden=!nativeSupported});refreshHint();if(page==="experience"&&!stream&&$("sceneStatus").textContent==="Loading 3D vehicle")$("sceneStatus").textContent="3D preview"}catch(e){fail3D(e)}}
function fail3D(e){console.warn("3D renderer unavailable",e);graphicsFailed=true;graphics3d=null;$("modelCanvas").hidden=true;$("sceneStatus").textContent="3D unavailable · still image";$("scenePrompt").textContent="This browser could not start WebGL. Try another browser.";refreshHint()}
function refreshHint(){
 $("experienceHint").textContent=graphicsFailed?"3D unavailable on this device. Static artwork only.":desk.active?(deskTracked?"Marker locked. Walk around the vehicle with the marker visible.":deskEverLocked?"Marker lost. Show the same marker again to recover the saved vehicle position.":"Show the printed marker to anchor the vehicle. Until then this is an unanchored preview."):spatial.session?"Surface AR: drive out of frame and pan the phone to find the vehicle.":motion?"Phone rotation changes the 3D viewing angle; translation is not tracked in preview.":stream?(nativeSupported?"Camera preview is not spatially anchored. Select Surface AR to drive around a real tabletop.":"Camera preview is not spatially anchored. Select Marker mode to lock to the printed anchor."):"Inspect the 3D vehicle, switch on ignition, and hold Accelerate while steering. Use Find vehicle if it leaves the preview.";
}
function show(id){
 if(page!==id){if(id==="intro")campaign.end();stopRecording();captureRequested=false;feedback.stopAll();physics.stop();releaseControls();if(page==="experience"){disableMotion();if(spatial.session)spatial.end()}}
 pages.forEach(p=>p.classList.toggle("active",p.id===id));page=id;window.scrollTo(0,0);if(id!=="experience")stopCamera();if(id==="experience"){resize();refreshControls();if(!raf){prev=performance.now();raf=requestAnimationFrame(frame)}}if(id!=="reveal")clearReveal();if(id==="admin")renderAdmin()
}
function resize(){const b=c.getBoundingClientRect();if(!b.width||!b.height)return;const d=Math.min(devicePixelRatio||1,2);c.width=Math.round(b.width*d);c.height=Math.round(b.height*d);g.setTransform(d,0,0,d,0,0)}
window.addEventListener("resize",resize);if(typeof ResizeObserver==="function")new ResizeObserver(resize).observe($("scene"));
function deskMode(on){
 desk.active=!!on&&!!stream;desk.reset();deskTracked=false;deskEverLocked=false;offscreen=false;markerStartedAt=performance.now();
 $("anchorHelp").hidden=!desk.active;$("surfaceView").classList.toggle("active",desk.active);$("surfaceView").textContent=desk.active?"Marker mode on":"Marker mode";$("orbit").disabled=false;$("elevation").disabled=false;
 if(desk.active){disableMotion();releaseControls();physics.stop();$("sceneStatus").textContent="Marker scan · preview visible";$("scenePrompt").textContent="Optional: show the printed marker, or continue in camera preview"}
 else if(stream){$("sceneStatus").textContent="3D camera preview";$("scenePrompt").textContent="Tap a point on the desk to position the vehicle"}
 refreshControls();refreshHint();
}
async function beginCamera(){return enableCamera()}
async function enableCamera(){
 if(page!=="experience"||cameraOpening||spatial.session)return;
 if(!navigator.mediaDevices?.getUserMedia){cameraError("Camera unavailable here. Vehicle preview is still available.");return}
 stopCamera();const generation=++cameraRequest;cameraOpening=true;
 $("sceneStatus").textContent="Opening camera";$("scenePrompt").textContent="Allow camera access. Vehicle preview is ready.";$("cameraToggle").textContent="Cancel";
 let acquired=null;
 try{
  acquired=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:"environment"},width:{ideal:1280},height:{ideal:720}},audio:false});
  if(page!=="experience"||generation!==cameraRequest||spatial.session){acquired.getTracks().forEach(t=>t.stop());return}
  stream=acquired;campaign.event("camera_open",{tracking:"preview",vehicle});const video=$("camera");video.muted=true;video.playsInline=true;video.srcObject=stream;
  for(const track of stream.getVideoTracks())track.addEventListener("ended",()=>{if(stream===acquired){stopCamera();cameraError("Camera ended. Tap Enable camera to retry. Your vehicle is still visible.")}});
  // Do not wait forever on playback. Keep the rendered vehicle on the simulated desk until a camera frame arrives.
  try{const playing=video.play();if(playing)playing.catch(()=>{if(generation===cameraRequest&&stream===acquired){$("sceneStatus").textContent="Camera paused";$("cameraToggle").textContent="Resume camera";$("scenePrompt").textContent="Tap Resume camera. The vehicle is still available."}})}catch{}
  $("surfaceView").hidden=false;deskMode(false);$("sceneStatus").textContent="Camera warming up";$("cameraToggle").textContent="Camera off";$("scenePrompt").textContent="Vehicle ready — waiting for the first camera frame";
 }catch(e){
  if(generation!==cameraRequest)return;stopCamera();
  const reason=e?.name==="NotAllowedError"?"Camera permission denied. Allow it in browser settings or continue with the preview.":e?.name==="NotFoundError"?"No camera detected. Continue with the preview.":"Camera could not start. Try again or continue with the preview.";
  cameraError(reason);
 }finally{if(generation===cameraRequest)cameraOpening=false}
}
function cameraError(msg){campaign.event("camera_denied",{tracking:"preview",vehicle});$("sceneStatus").textContent="Preview · no camera";$("scenePrompt").textContent=msg;$("cameraToggle").textContent="Enable camera";refreshHint()}
function stopCamera(){
 cameraRequest++;cameraOpening=false;desk.active=false;desk.reset();deskTracked=false;deskEverLocked=false;offscreen=false;$("anchorHelp").hidden=true;$("surfaceView").hidden=true;$("surfaceView").classList.remove("active");$("surfaceView").textContent="Marker mode";$("orbit").disabled=false;$("elevation").disabled=false;
 const old=stream;stream=null;if(old)old.getTracks().forEach(t=>t.stop());$("camera").srcObject=null;$("scene").classList.remove("live");if(!spatial.session)$("sceneStatus").textContent="Preview mode";$("cameraToggle").textContent="Enable camera";lightLevel=1;refreshHint()
}
function reset(){resetPhysics();graphics3d?.resetCenter();offscreen=false;pos={x:.5,y:.64};manualOrbit=0;motionBase=null;motionYaw=motionTarget=0;orbit=0;$("orbit").value=0;previousGear="D";lastSpeed=0;previousBrake=false;feedback.stopAll();releaseControls();refreshControls();if(!spatial.session&&!desk.active)$("scenePrompt").textContent=graphicsFailed?"3D could not start on this browser.": "Tap to place, then switch on ignition"}
function startExperience(camera){campaign.end();campaign=new CampaignClient();completedChallenge=null;if($("dataConsent").checked){campaign.authorize().catch(()=>{});campaign.event("launch",{vehicle,tracking:camera?"preview":"none"})}reset();show("experience");feedback.activate();feedback.cue("select",vehicle);if(camera)beginCamera()}
$("cameraStart").onclick=()=>{if(nativeSupported){startExperience(false);$("spatialView").onclick()}else startExperience(true)};$("demoStart").onclick=()=>startExperience(false);$("cameraToggle").onclick=()=>{if(cameraOpening){stopCamera();return}if(stream&&$("camera").paused){$("camera").play().catch(()=>{});return}if(stream)stopCamera();else beginCamera()};
$("restart").onclick=async()=>{reset();if(spatial.session)await spatial.end();show("intro")};
$("resetVehicle").onclick=()=>{reset();if(spatial.session)spatial.reset();feedback.activate();feedback.cue("reset",vehicle)};
document.querySelectorAll("[data-vehicle]").forEach(b=>b.onclick=()=>{feedback.stopAll();resetPhysics();graphics3d?.resetCenter();offscreen=false;vehicle=b.dataset.vehicle;campaign.event("vehicle",{vehicle});$("vehicleFallback").src=vehicle+"-frontQuarter.webp";$("vehicleFallback").alt=vehicle==="truck"?"Truck preview":"Bus preview";document.querySelectorAll("[data-vehicle]").forEach(x=>x.classList.toggle("selected",x===b));refreshControls();$("scenePrompt").textContent="Vehicle selected · switch on ignition";feedback.activate();feedback.cue("select",vehicle)});
$("findVehicle").onclick=()=>{if(graphics3d&&!deskEverLocked&&!spatial.session){graphics3d.centerOn(physics);offscreen=false;$("sceneStatus").textContent=stream?"3D camera preview":"3D preview";$("scenePrompt").textContent="Camera recentered on vehicle. Its location is unchanged."}};
$("elevation").oninput=e=>{elevation=Number(e.target.value)*DEG};
$("size").oninput=e=>{scale=Number(e.target.value)/100};
$("orbit").oninput=e=>{manualOrbit=Number(e.target.value)*DEG;if(motion){motionBase=null;motionTarget=motionYaw=0} };
function place(e){if(physics.technology){const b=c.getBoundingClientRect();const id=graphics3d?.pickHotspot?.(e.clientX-b.left,e.clientY-b.top,b.width,b.height);if(id)showTechnology(id);return}if(deskTracked||deskEverLocked||mission.mode!=="free")return;if(physics.ignition&&Math.abs(physics.speed)>.01)return;const b=c.getBoundingClientRect();pos.x=clamp((e.clientX-b.left)/b.width,.15,.85);pos.y=clamp((e.clientY-b.top)/b.height,.36,.90);physics.x=0;physics.z=0;graphics3d?.resetCenter();}
c.addEventListener("pointerdown",e=>{if(physics.technology){place(e);return}if(deskTracked||deskEverLocked||mission.mode!=="free"||Math.abs(physics.speed)>.01)return;drag=true;c.setPointerCapture(e.pointerId);place(e);feedback.activate();feedback.cue("place",vehicle)});
c.addEventListener("pointermove",e=>{if(drag)place(e)});c.addEventListener("pointerup",()=>drag=false);c.addEventListener("pointercancel",()=>drag=false);
function onOrientation(e){
 if(!motion)return;
 if(Number.isFinite(e.beta))motionElevation=clamp((90-Math.abs(e.beta))*DEG,.16,1.35);
 const alpha=typeof e.webkitCompassHeading==="number"?-e.webkitCompassHeading:e.alpha;
 if(alpha==null||!Number.isFinite(alpha))return;
 if(motionBase===null){motionBase=alpha;motionYaw=motionTarget=0;motionReceived=true;$("motionView").textContent="Motion on";$("motionView").classList.add("active");$("sceneStatus").textContent=stream?"3D motion preview":"Motion view";$("scenePrompt").textContent="Move around the desk while aiming at the vehicle";refreshHint()}
 let delta=((alpha-motionBase+540)%360)-180;motionTarget=delta*DEG;
}
async function toggleMotion(){
 if(motion){disableMotion();return}
 if(!window.DeviceOrientationEvent){$("scenePrompt").textContent="Motion sensor unavailable. Use the view angle slider.";return}
 try{if(typeof DeviceOrientationEvent.requestPermission==="function"&&(await DeviceOrientationEvent.requestPermission())!=="granted")throw Error("denied");
 motion=true;motionBase=null;motionReceived=false;motionTarget=motionYaw=0;window.addEventListener("deviceorientation",onOrientation,true);$("motionView").textContent="Detecting motion…";clearTimeout(motionTimeout);
 motionTimeout=setTimeout(()=>{if(motion&&!motionReceived){disableMotion();$("scenePrompt").textContent="No motion data received. Use the angle slider."}},3000);
 }catch{$("scenePrompt").textContent="Motion permission unavailable. Use the angle slider."}
}
function disableMotion(){clearTimeout(motionTimeout);if(motion){manualOrbit=orbit;motion=false;motionBase=null;motionTarget=motionYaw=0;window.removeEventListener("deviceorientation",onOrientation,true);$("orbit").value=Math.round(mod(orbit/DEG,360));$("sceneStatus").textContent=stream?"3D camera preview":"Preview mode"}$("motionView").textContent="Motion view";$("motionView").classList.remove("active");refreshHint()}
$("motionView").onclick=()=>{if(desk.active)deskMode(false);toggleMotion()};
$("surfaceView").onclick=()=>deskMode(!desk.active);

$("spatialView").onclick=async()=>{if(spatial.session||!graphics3d)return;feedback.activate();feedback.stopAll();stopCamera();$("sceneStatus").textContent="Starting Surface AR";try{await spatial.start()}catch(e){await enableCamera();$("scenePrompt").textContent="Native surface tracking could not start. Camera preview remains available.";refreshHint()}};
$("exitAR").onclick=async()=>{await spatial.end();await enableCamera()};
$("placeAR").onclick=()=>{if(spatial.anchor){reset();spatial.reset()}else spatial.place()};
$("experience").addEventListener("beforexrselect",e=>{if(e.target.closest("button,input"))e.preventDefault()});
function refreshControls(){
 const started=physics.ignition,paused=(desk.active&&deskEverLocked&&!deskTracked)||!!revealAt;
 $("findVehicle").hidden=!!spatial.session||deskEverLocked; $("ignite").disabled=paused||!graphics3d; $("turnLeft").disabled=paused||graphicsFailed; $("turnRight").disabled=paused||graphicsFailed;
 if(ignitionShown!==started){ignitionShown=started;$("ignite").classList.toggle("lit",started);$("ignite").innerHTML='<span class="power">⏻</span> '+(started?"Engine on":"Ignition")}
 $("gearD").classList.toggle("selected",physics.requestedGear==="D");$("gearR").classList.toggle("selected",physics.requestedGear==="R");
 $("gearD").setAttribute("aria-pressed",String(physics.requestedGear==="D"));$("gearR").setAttribute("aria-pressed",String(physics.requestedGear==="R"));
 $("gearHud").textContent=physics.gear===physics.requestedGear?physics.gear:physics.gear+" → "+physics.requestedGear;
 $("speedHud").textContent=Math.round(Math.abs(physics.speed)*50);
 $("accelerate").disabled=!started||paused||graphicsFailed||!!(spatial.session&&!spatial.anchor);
 $("brake").disabled=!started||paused;
}
$("ignite").onclick=()=>{
 if(!(graphics3d)||desk.active&&deskEverLocked&&!deskTracked){$("scenePrompt").textContent="Wait for the 3D renderer or recover tracking first.";return}
 if(spatial.session&&!spatial.anchor){$("scenePrompt").textContent="Lock onto the desk surface first.";return}
 feedback.activate();physics.ignition=!physics.ignition;
 if(physics.ignition){feedback.startDrive(vehicle,0,true);$("scenePrompt").textContent="Engine running · Hold Accelerate to move"}
 else{physics.stop();feedback.stopAll();feedback.pulse("engineOff");$("scenePrompt").textContent="Engine off"}
 refreshControls()
};
function selectGear(gear){feedback.activate();if(physics.requestedGear!==gear){physics.requestedGear=gear;feedback.cue("shift",vehicle);$("scenePrompt").textContent=gear==="R"?"Reverse selected · wheels turn backward":"Drive selected · hold Accelerate";refreshControls()}}
$("gearD").onclick=()=>selectGear("D");$("gearR").onclick=()=>selectGear("R");
const held=new Map(),bindings={accelerate:"accel",brake:"brake",turnLeft:"left",turnRight:"right"};
function updateInput(){physics.accel=[...held.values()].includes("accel");physics.brake=[...held.values()].includes("brake");physics.turn=Number([...held.values()].includes("right"))-Number([...held.values()].includes("left"));for(const [id,key]of Object.entries(bindings))$(id).classList.toggle("active",[...held.values()].includes(key))}
function releaseControls(){held.clear();updateInput()}
for(const [id,key]of Object.entries(bindings)){
 const el=$(id);
 el.addEventListener("pointerdown",e=>{if(el.disabled)return;e.preventDefault();el.setPointerCapture(e.pointerId);held.set(e.pointerId,key);feedback.activate();feedback.pulse(key==="accel"?"accelerator":key==="brake"?"brakePress":"steer");updateInput()});
 const up=e=>{held.delete(e.pointerId);updateInput()};el.addEventListener("pointerup",up);el.addEventListener("pointercancel",up);el.addEventListener("lostpointercapture",up);el.addEventListener("contextmenu",e=>e.preventDefault());el.addEventListener("keydown",e=>{if((e.key===" "||e.key==="Enter")&&!e.repeat){e.preventDefault();held.set("button:"+id,key);updateInput()}});el.addEventListener("keyup",e=>{if(e.key===" "||e.key==="Enter"){e.preventDefault();held.delete("button:"+id);updateInput()}})
}
const keys={ArrowUp:"accel",w:"accel",ArrowDown:"brake",s:"brake",ArrowLeft:"left",a:"left",ArrowRight:"right",d:"right"," ":"brake"};
window.addEventListener("keydown",e=>{if(page!=="experience"||desk.active&&deskEverLocked&&!deskTracked||graphicsFailed||["INPUT","TEXTAREA","SELECT","BUTTON"].includes(e.target.tagName))return;const key=keys[e.key];if(!key)return;e.preventDefault();if(!e.repeat){held.set("key:"+e.key,key);updateInput()}});
window.addEventListener("keyup",e=>{held.delete("key:"+e.key);updateInput()});window.addEventListener("blur",()=>{if(!spatial.session)releaseControls()});
function realAudio(dt){
 if(!physics.ignition)return;const speed=Math.abs(physics.speed),ratio=clamp(speed/.9,0,1);
 if(feedback.sound&&!feedback.drive)feedback.startDrive(vehicle,0,false);
 feedback.updateVehicle(ratio,physics.accel&&!physics.brake);
 feedback.updateHapticDrive?.(vehicle,physics);
 if(physics.accel&&lastSpeed<.06&&speed>=.06)feedback.pulse("launch");
 if(physics.brake&&!previousBrake&&speed>.02)feedback.cue("brake",vehicle);
 if(physics.gear==="R"&&speed>.03&&physics.simTime-lastPulse>.95){feedback.tone(710,710,.095,.035,"sine");feedback.pulse("reverse");lastPulse=physics.simTime}
 if(physics.boundary&&physics.simTime-lastPulse>.7){feedback.cue("shift",vehicle);lastPulse=physics.simTime}
 previousBrake=physics.brake;lastSpeed=speed;
}
function frame(now){
 if(page!=="experience"){raf=0;return}
 raf=requestAnimationFrame(frame);try{
 advanceReveal(now);
 const dt=Math.max(0,Math.min(graphics3d?.renderer.software? .45:.15,(now-prev)/1000));prev=now;
 if(stream&&$("camera").readyState>=2&&!$("camera").paused&&!$("scene").classList.contains("live")){
  $("scene").classList.add("live");$("cameraToggle").textContent="Camera off";$("sceneStatus").textContent=desk.active?"Marker scan · preview visible":"3D camera preview";$("scenePrompt").textContent=desk.active?"Show optional marker or continue driving":"Tap the desk to position the vehicle";refreshHint()
 }
 if(desk.active&&stream){
  desk.scan($("camera"),now);const locked=desk.ready(now);
  if(locked!==deskTracked){deskTracked=locked;$("orbit").disabled=locked;$("elevation").disabled=locked;if(locked){campaign.event("tracking_lock",{tracking:"marker",vehicle});releaseControls();physics.speed=0;offscreen=false;if(!deskEverLocked){physics.x=0;physics.z=0;deskEverLocked=true}$("sceneStatus").textContent="Marker locked";$("scenePrompt").textContent="Vehicle anchored. Keep the marker visible.";feedback.cue("place",vehicle)}
   else{campaign.event("tracking_lost",{tracking:"marker",vehicle});releaseControls();physics.speed=0;feedback.stopAll();$("sceneStatus").textContent="Marker lost · position saved";$("scenePrompt").textContent="Show the same marker again. Vehicle position is preserved."}refreshHint()}
  if(!locked&&now-markerStartedAt>7000&&$("sceneStatus").textContent==="Marker scan · preview visible"){$("scenePrompt").textContent="No marker found. You can continue driving in camera preview."}
 }
 if(!spatial.session&&!(desk.active&&deskEverLocked&&!deskTracked)&&!graphicsFailed){for(let left=dt;left>0;){const step=Math.min(.033,left);stepDrive(step);left-=step}realAudio(dt)}
 if(physics.gear!==previousGear){previousGear=physics.gear;feedback.pulse("shift")}
 refreshControls();
 // Keep angles smooth, with shortest signed circular interpolation across the 0/360 seam.
 if(motion){const delta=mod(motionTarget-motionYaw+Math.PI,Math.PI*2)-Math.PI;motionYaw+=delta*Math.min(1,dt*8)}
 const target=manualOrbit+motionYaw;const delta=mod(target-orbit+Math.PI,Math.PI*2)-Math.PI;orbit+=delta*Math.min(1,dt*9);
 const relative=mod(physics.heading-orbit,Math.PI*2);$("viewAngle").textContent=Math.round(mod(orbit/DEG,360))%360+"°";
 if(!spatial.session){
 const b=c.getBoundingClientRect(),W=b.width,H=b.height;g.clearRect(0,0,W,H);
 if(stream&&now-lastLightSample>450&&$("camera").readyState>=2){lastLightSample=now;try{sampleCtx.drawImage($("camera"),0,0,24,24);const d=sampleCtx.getImageData(0,0,24,24).data;let l=0;for(let i=0;i<d.length;i+=4)l+=d[i]*.2126+d[i+1]*.7152+d[i+2]*.0722;lightLevel=approach(lightLevel,limit(l/(24*24)/132,.66,1.18),.10)}catch{}}
 const modelCanvas=$("modelCanvas");
 if(desk.active&&deskEverLocked&&!deskTracked){
  modelCanvas.hidden=true;$("vehicleFallback").hidden=true;
 }else if(graphics3d){
  const painted=deskTracked?graphics3d.renderMarker(desk,physics,vehicle,scale,W,H,lightLevel):graphics3d.renderPreview(physics,vehicle,scale,orbit,motion?motionElevation:elevation,W,H,pos,lightLevel);
  modelCanvas.hidden=!painted;$("vehicleFallback").hidden=true;if(painted&&(captureRequested||recording))captureRenderedFrame();
  if(!painted&&deskTracked){$("sceneStatus").textContent="Marker view unavailable";$("scenePrompt").textContent="Keep the marker flat and visible. Position saved."}
  else if(painted){
   const outside=graphics3d.isOutside();
   if(outside!==offscreen){offscreen=outside;$("sceneStatus").textContent=outside?"Vehicle off-screen":deskTracked?"Marker locked":stream?"3D camera preview":"3D preview";$("scenePrompt").textContent=outside?(deskTracked?"Pan your camera to find the vehicle. Keep the marker visible.":"Tap Find vehicle to recenter the preview camera."):"Vehicle in view · drive or inspect";}
   else if(deskTracked&&$("sceneStatus").textContent==="Marker view unavailable")$("sceneStatus").textContent="Marker locked";
  }
 }else{
  modelCanvas.hidden=true;$("vehicleFallback").hidden=false;
  if(graphicsFailed)$("sceneStatus").textContent="3D unavailable · still image";
  else $("sceneStatus").textContent="Loading 3D vehicle";
 }
 }
 }catch(error){$("modelCanvas").hidden=true;$("vehicleFallback").hidden=deskEverLocked;if(now-lastRenderFailure>3000){lastRenderFailure=now;console.warn("Preview rendering recovered",error);$("sceneStatus").textContent="3D rendering interrupted";$("scenePrompt").textContent="Could not render this frame. Reset to retry."}}
}
const TECH={steering:{title:"Steering & handling",copy:"Steering systems translate driver input into precise wheel movement. Watch the inner and outer front wheels take different angles through a turn."},braking:{title:"Braking & safety",copy:"Braking systems help control speed and stability. Try the precision stopping challenge to explore smooth braking and responsibility."},driveline:{title:"Transmission & driveline",copy:"A driveline transfers power to the wheels. Listen for engine load as you accelerate, and observe how the tractor and trailer articulate."},digital:{title:"Digital solutions",copy:"Connected commercial vehicles can use data to improve fleet visibility, efficiency and safety. This model is an illustrative experience, not a live telematics feed."}};
function showTechnology(id){const t=TECH[id];if(!t)return;$("techTitle").textContent=t.title;$("techCopy").textContent=t.copy;}
function toggleTech(on){options.technology=physics.technology=!!on;$("techPanel").hidden=!on;$("exploreTech").setAttribute("aria-pressed",String(on));if(on){releaseControls();physics.speed=0;showTechnology("steering");$("scenePrompt").textContent="Tap a cyan marker or select a technology"}}
$("exploreTech").onclick=()=>toggleTech(!physics.technology);$("closeTech").onclick=()=>toggleTech(false);
document.querySelectorAll("[data-tech]").forEach(b=>b.onclick=()=>showTechnology(b.dataset.tech));
$("lights").onclick=()=>{const list=["auto","low","high","fog","off"];options.headlights=physics.headlights=list[(list.indexOf(options.headlights)+1)%list.length];$("lights").textContent="Lights "+options.headlights;feedback.cue("light",vehicle)};
$("signal").onclick=()=>{const list=["off","left","right","hazard"];options.signal=physics.signal=list[(list.indexOf(options.signal)+1)%list.length];$("signal").textContent="Signals "+options.signal;feedback.pulse("select")};
$("horn").onclick=()=>{feedback.activate();feedback.cue("horn",vehicle)};
$("night").onclick=()=>{options.night=physics.night=!options.night;$("scene").classList.toggle("night",options.night);$("night").setAttribute("aria-pressed",String(options.night));$("night").textContent=options.night?"Day":"Night";feedback.cue("light",vehicle)};
function captureCanvas(){const model=$("modelCanvas"),out=document.createElement("canvas");out.width=Math.min(1080,model.width||800);out.height=Math.round(out.width*(model.height||540)/(model.width||800));return out}
function paintCapture(out){const cx=out.getContext("2d"),w=out.width,h=out.height,video=$("camera"),model=$("modelCanvas");
 if(stream&&video.videoWidth>0&&video.readyState>=2){const k=Math.max(w/video.videoWidth,h/video.videoHeight);cx.drawImage(video,(w-video.videoWidth*k)/2,(h-video.videoHeight*k)/2,video.videoWidth*k,video.videoHeight*k)}else{const gr=cx.createLinearGradient(0,0,0,h);gr.addColorStop(0,"#203947");gr.addColorStop(.49,"#546b76");gr.addColorStop(.5,"#314b56");gr.addColorStop(1,"#091e2a");cx.fillStyle=gr;cx.fillRect(0,0,w,h)}
 cx.drawImage(model,0,0,w,h);cx.fillStyle="#051b28bc";cx.fillRect(0,h-52,w,52);cx.fillStyle="#e9faff";cx.font="bold "+Math.max(14,Math.round(w*.024))+"px Arial";cx.fillText("ZF  •  LEAP FORWARD WITH ZEAL 2027",16,h-19)
}
function captureAllowed(){return graphics3d&&!spatial.session&&!offscreen&&(!deskEverLocked||deskTracked)}
$("capture").onclick=()=>{if(!captureAllowed()){$("scenePrompt").textContent="Capture is available when the vehicle is visible in camera or desktop preview.";return}campaign.event("photo",{vehicle});captureRequested=true;$("scenePrompt").textContent="Capturing photo locally…"};
function captureRenderedFrame(){try{if(captureRequested){captureRequested=false;const out=captureCanvas();paintCapture(out);out.toBlob(b=>b&&downloadBlob(b,"ZF-My-Leap-photo.png"),"image/png");$("scenePrompt").textContent="Photo saved locally";feedback.pulse("select")}if(recording)paintCapture(recording.canvas)}catch(e){captureRequested=false;stopRecording();$("scenePrompt").textContent="Capture was unavailable. Try again in camera preview."}}
$("record").onclick=()=>{
 if(recording){stopRecording();return}
 if(!captureAllowed()||typeof MediaRecorder==="undefined"){$("scenePrompt").textContent="Video capture is available in supported camera/desktop preview browsers.";return}
 try{const canvas=captureCanvas();if(!canvas.captureStream)throw Error("capture unsupported");const stream=canvas.captureStream(24),mime=["video/webm;codecs=vp9","video/webm","video/mp4"].find(t=>MediaRecorder.isTypeSupported(t));const recorder=new MediaRecorder(stream,mime?{mimeType:mime}:undefined),chunks=[];
 recording={canvas,recorder,stream,chunks};recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};recorder.onstop=()=>{stream.getTracks().forEach(t=>t.stop());if(chunks.length)downloadBlob(new Blob(chunks,{type:recorder.mimeType}),"ZF-My-Leap."+ (recorder.mimeType.includes("mp4")?"mp4":"webm"))};recorder.start();campaign.event("video",{vehicle});$("record").textContent="Stop recording";$("scenePrompt").textContent="Recording 7 seconds locally · drive your vehicle";recTimer=setTimeout(stopRecording,7000)
 }catch{$("scenePrompt").textContent="This browser cannot record the scene. Try Photo."}
};
function stopRecording(){clearTimeout(recTimer);if(!recording)return;const rec=recording;recording=null;try{rec.recorder.stop()}catch{}$("record").textContent="Video"}
function updateFeedbackControls(){
 $("soundBtn").textContent=feedback.sound?"Sound on":"Sound off";$("soundBtn").setAttribute("aria-pressed",String(feedback.sound));
 const label=feedback.haptic?(feedback.hapticSupported?"Haptics on":"Visual feedback on"):"Haptics off";
 for(const id of ["hapticBtn","driveHaptic"]){const el=$(id);el.textContent=label;el.setAttribute("aria-pressed",String(feedback.haptic))}
 $("hapticTest").disabled=!feedback.haptic;
 $("feedbackMode").textContent=!feedback.haptic?"Feedback disabled":!feedback.hapticSupported?"Visual feedback · browser vibration unavailable":feedback.lastVibrationResult===false?"Visual feedback · vibration blocked by browser/device":"Vibration + visual feedback · where supported";
}
let hapticAnimation=null;
feedback.onPulse=(name,duration)=>{
 const el=$("hapticGlow");hapticAnimation?.cancel();hapticAnimation=null;
 if(!name){el.style.opacity="0";return}
 const strength=name==="road"?.14:name==="steer"||name==="accelerator"?.32:.64;
 if(el.animate)hapticAnimation=el.animate([{opacity:strength},{opacity:0}],{duration:Math.max(130,Math.min(550,duration+80)),easing:"ease-out"});
};
feedback.onHapticStatus=()=>updateFeedbackControls();
updateFeedbackControls();
$("soundBtn").onclick=()=>{feedback.setSound(!feedback.sound);updateFeedbackControls();if(feedback.sound){feedback.cue("select",vehicle);if(physics.ignition)feedback.startDrive(vehicle,0,false)}};
function toggleHaptic(){feedback.setHaptic(!feedback.haptic);updateFeedbackControls();if(feedback.haptic)feedback.pulse("test")}
$("hapticBtn").onclick=$("driveHaptic").onclick=toggleHaptic;
$("hapticTest").onclick=()=>{if(!feedback.haptic)return;feedback.pulse("test");$("scenePrompt").textContent=feedback.hapticSupported&&feedback.lastVibrationResult!==false?"Test sent · feel the two pulses if supported":"Visual test pulse · vibration unavailable on this browser."};
$("revealTheme").onclick=async()=>{
 if(revealAt||revealFinishing)return;campaign.event("reveal",{vehicle,mode:mission.mode});releaseControls();physics.speed=0;physics.ignition=false;feedback.stopAll();feedback.activate();feedback.cue("pass",vehicle);physics.technology=false;options.technology=false;$("techPanel").hidden=true;
 if(graphics3d&&(!deskEverLocked||deskTracked)&&(!spatial.session||spatial.anchor)&&!offscreen){
  revealAt=performance.now();$("scenePrompt").textContent="Your leap begins now";refreshControls();
  await new Promise(r=>setTimeout(r,1800));
 }
 if(page!=="experience")return;revealFinishing=true;if(spatial.session)await spatial.end();revealAt=0;revealFinishing=false;beginReveal()
};
function clearReveal(){revealTimers.forEach(clearTimeout);revealTimers=[]}
const later=(fn,ms)=>revealTimers.push(setTimeout(fn,ms));
function showWord(word,caption){const old=$("revealWord");old.style.display="block";old.classList.remove("zeal");old.textContent=word;if(word==="ZEAL")old.classList.add("zeal");$("revealCaption").textContent=caption;old.style.animation="none";void old.offsetWidth;old.style.animation="slam .55s cubic-bezier(.15,.8,.2,1) both";feedback.cue(word.toLowerCase(),vehicle)}
function beginReveal(){show("reveal");clearReveal();$("revealFinal").classList.remove("show");$("revealWord").style.display="block";$("revealCaption").style.display="block";$("revealProgress").style.transition="none";$("revealProgress").style.width="0";void $("revealProgress").offsetWidth;$("revealProgress").style.transition="width 6500ms linear";$("revealProgress").style.width="100%";
 showWord("LEAP","Ambition starts with action.");later(()=>showWord("FORWARD","Move with direction."),1200);later(()=>showWord("WITH","Together, we go further."),2600);later(()=>showWord("ZEAL","Make your commitment count."),3300);
 later(()=>{$("revealWord").style.display="none";$("revealCaption").style.display="none";$("revealFinal").classList.add("show");feedback.cue("resolve",vehicle)},4850);
}
for(let i=0;i<10;i++){const l=document.createElement("div");l.className="speedline";l.style.top=(i*10)+"%";l.style.animationDelay=(-i*.11)+"s";$("speedlines").append(l)}
$("skip").onclick=$("makeCommitment").onclick=()=>{campaign.event("commit_open",{vehicle});show("commit")};
$("pledge").oninput=()=>{$("counter").textContent=$("pledge").value.length+" / 280"};
const storageKey="zf-leap-2027-local-demo";
function readRecords(){try{const v=JSON.parse(localStorage.getItem(storageKey)||"[]");return Array.isArray(v)?v:[]}catch{return []}}
function writeRecords(v){try{localStorage.setItem(storageKey,JSON.stringify(v));return true}catch{return false}}
$("submissionMode").onchange=()=>{$("consent").checked=false;$("consentCopy").textContent=$("submissionMode").value==="central"?"I agree to share my name, department, commitment, focus and coarse session/device data with the authorised campaign administrator. Use sample data for this prototype.":"I understand my commitment will be stored on this browser only. No commitment text will be sent.";};
$("commitForm").onsubmit=async e=>{e.preventDefault();const name=$("name").value.trim(),dept=$("dept").value,pledge=$("pledge").value.trim(),theme=$("themeSelect").value,central=$("submissionMode").value==="central";if(!name||!pledge||!dept||!theme||!$("consent").checked)return;
 const key=JSON.stringify([name,dept,pledge,theme,vehicle,completedChallenge]);if(pendingSubmission?.key!==key)pendingSubmission={key,id:crypto.randomUUID()};
 current={id:pendingSubmission.id,name,dept,pledge,theme,challenge:completedChallenge,date:new Date().toISOString()};$("submitCommit").disabled=true;$("submitStatus").textContent=central?"Submitting securely…":"Saving on this device…";
 try{if(central){await campaign.submit({id:current.id,name,department:dept,focus:theme,commitment:pledge,vehicle,challenge:completedChallenge?.mode,score:completedChallenge?.score});campaign.event("commit_saved",{vehicle});}else{const records=readRecords();if(!writeRecords([...records.filter(r=>r.id!==current.id),current]))throw Error("Local storage unavailable")}
 $("pledgeDisplay").textContent="“"+pledge+"”";$("nameDisplay").textContent=name+" · "+dept;$("savedScope").textContent=central?"Submitted to the authorised campaign administrator. Your card can be downloaded.":"Saved on this device only.";show("success");refreshWall();feedback.activate();feedback.cue("success",vehicle);$("commitForm").reset();$("submissionMode").onchange();$("counter").textContent="0 / 280";$("submitStatus").textContent="";pendingSubmission=null;
 }catch(err){$("submitStatus").textContent="Could not confirm "+(central?"campaign submission. Retry or choose Save on this device only.":"local save. Please allow local storage.");}finally{$("submitCommit").disabled=false}};
function wrapText(ctx,text,maxWidth){const lines=[];let line="";for(const word of text.split(/\s+/)){if(ctx.measureText(word).width>maxWidth){if(line){lines.push(line);line=""}let part="";for(const ch of word){if(ctx.measureText(part+ch).width>maxWidth&&part){lines.push(part);part=ch}else part+=ch}line=part;continue}const test=line?line+" "+word:word;if(ctx.measureText(test).width>maxWidth&&line){lines.push(line);line=word}else line=test}if(line)lines.push(line);return lines}
function downloadBlob(blob,name){const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000)}
$("download").onclick=async()=>{if(!current)return;const img=new Image(),logo=new Image();logo.src="brand/zf-white.webp";await Promise.all([document.fonts.ready,logo.decode().catch(()=>{})]);img.onload=()=>{const out=document.createElement("canvas");out.width=1200;out.height=800;const ctx=out.getContext("2d");ctx.drawImage(img,0,0,1200,800);const grad=ctx.createLinearGradient(0,0,1200,0);grad.addColorStop(0,"#021525");grad.addColorStop(1,"#021525c4");ctx.fillStyle=grad;ctx.fillRect(0,0,1200,800);ctx.fillStyle="#fff";if(logo.naturalWidth)ctx.drawImage(logo,65,32,94,94);else{ctx.font="500 44px ZFPrometo, Arial";ctx.fillText("ZF",64,90);}ctx.fillStyle="#57d6ff";ctx.font="500 26px ZFPrometo, Arial";ctx.fillText("MY LEAP 2027",65,185);ctx.fillStyle="#fff";let font=54,lines;do{ctx.font="500 "+font+"px ZFPrometo, Arial";lines=wrapText(ctx,"“"+current.pledge+"”",1060);if(lines.length*(font+10)<385)break;font-=2}while(font>24);lines.forEach((line,i)=>ctx.fillText(line,65,264+i*(font+10)));ctx.font="27px ZFPrometo, Arial";ctx.fillStyle="#b5d3e3";ctx.fillText(current.name+" · "+current.dept,65,670,1070);ctx.fillStyle="#5ed8ff";ctx.font="500 34px ZFPrometo, Arial";ctx.fillText("LEAP FORWARD WITH ZEAL",65,750);out.toBlob(b=>b&&downloadBlob(b,"My-Leap-2027.png"),"image/png")};img.src="card.png"};
$("newLeap").onclick=()=>{reset();show("intro")};
$("adminLink").onclick=()=>{reset();show("admin")};$("exitAdmin").onclick=()=>show("intro");
function renderAdmin(){refreshWall();const records=readRecords();$("total").textContent=records.length;$("export").disabled=!records.length;const root=$("entries");root.replaceChildren();if(!records.length){const e=document.createElement("div");e.className="empty";e.textContent="No commitments yet. Complete the experience to add one.";root.append(e);return}for(const rec of records.slice().reverse()){const e=document.createElement("article");e.className="entry";const name=document.createElement("strong");name.textContent=rec.name+" · "+rec.dept;const p=document.createElement("p");p.textContent=rec.pledge;const date=document.createElement("div");date.className="hint";date.textContent=new Date(rec.date).toLocaleString();const del=document.createElement("button");del.className="quiet";del.textContent="Delete";del.onclick=()=>{if(confirm("Delete this local sample commitment?")){writeRecords(readRecords().filter(r=>r.id!==rec.id));renderAdmin()}};e.append(name,p,date,del);root.append(e)}}
$("export").onclick=()=>{const escape=s=>'"'+String(s).replace(/^[=+@-]/,"'$&").replaceAll('"','""')+'"';const rows=[["Name","Department","Focus","Commitment","Submitted"],...readRecords().map(r=>[r.name,r.dept,r.theme||"Other",r.pledge,r.date])];downloadBlob(new Blob(["\uFEFF"+rows.map(row=>row.map(escape).join(",")).join("\r\n")],{type:"text/csv;charset=utf-8"}),"My-Leap-2027-commitments.csv")};
function displayWall(n,counts,central){$("wallScope").textContent=central?"Campaign-wide anonymous totals; names and commitments are private.":"Local commitments · this device only."; $("wallStatus").textContent=n+" "+(central?"campaign":"local")+" commitment"+(n===1?"":"s"); $("wallCount").textContent=n+" "+(central?"campaign":"local")+" commitment"+(n===1?"":"s");const root=$("themeBars");root.replaceChildren();
 for(const [theme,count] of Object.entries(counts).sort((a,b)=>b[1]-a[1])){const row=document.createElement("div");row.className="theme-row";const name=document.createElement("span");name.textContent=theme;const bar=document.createElement("span");bar.className="theme-fill";const fill=document.createElement("i");fill.style.width=(count/Math.max(1,n)*100)+"%";bar.append(fill);const val=document.createElement("strong");val.textContent=count;row.append(name,bar,val);root.append(row)}
 if(!n){const msg=document.createElement("p");msg.className="hint";msg.textContent="Make a commitment to light up the wall.";root.append(msg)}
 document.querySelectorAll(".wall-particles").forEach(el=>{el.replaceChildren();const count=Math.min(180,Math.max(18,n*12));for(let i=0;i<count;i++){const dot=document.createElement("i");dot.style.left=(Math.sin(i*31.3)*.5+.5)*100+"%";dot.style.top=(Math.cos(i*17.7)*.5+.5)*100+"%";dot.style.width=dot.style.height=(2+i%3)+"px";dot.style.animationDelay=-(i%30)/10+"s";el.append(dot)}})
}
async function refreshWall(){try{if(!window.ZF_PAGES?.central)throw Error("Local-only edition");const r=await fetch("/api/wall",{cache:"no-store"});if(!r.ok)throw Error();const data=await r.json();displayWall(data.total,Object.fromEntries(data.themes.map(r=>[r.focus,r.count])),true)}catch{const records=readRecords(),counts={};records.forEach(r=>{const theme=r.theme||"Other";counts[theme]=(counts[theme]||0)+1});displayWall(records.length,counts,false)}}
$("wallButton").onclick=()=>show("admin");
for(let i=0;i<44;i++){const dot=document.createElement("i");dot.style.left=(Math.sin(i*29.3)*.5+.5)*100+"%";dot.style.top=(Math.cos(i*23.7)*.5+.5)*100+"%";dot.style.animationDelay=-(i%25)/10+"s";$("revealParticles").append(dot)}
document.addEventListener("visibilitychange",()=>{if(page!=="experience")return;if(spatial.session){if(document.hidden){releaseControls();feedback.stopAll()}return}if(document.hidden){stopRecording();releaseControls();physics.speed=0;physics.ignition=false;feedback.stopAll();refreshControls()}else if(stream&&$("camera").paused){$("camera").play().catch(()=>{$("cameraToggle").textContent="Resume camera"})}});
window.addEventListener("pagehide",()=>{campaign.end();stopCamera();feedback.stopAll();if(spatial.session)spatial.end()});
