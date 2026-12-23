import {THREE} from './vehicle3d-v15.js';
import {EuropeanStudio as DetailedScene} from './eu-studio-v26.js';
import {probeNative,tableAction} from './surface-mode-v16.js';
import {NativeSurface} from './native-v16.js';
import {VerifiedDesk} from './desk-v16.js?v=1503';
import {WorldReveal} from './reveal-v13.js?v=14';
import {EngineAudio} from './engine-v13.js';
import {wrapAngle,coverPoint,markerPoint} from './gesture-v10.js';
import {RotationGesture,HandWorker,handIntent,tipFor} from './hand-v15.js?v=1503';
import {openCommitment} from './commit-v25.js?v=26';
const $=id=>document.getElementById(id),stage=$('stage'),canvas=$('view'),video=$('camera');
const status=$('status'),hint=$('hint'),cursor=$('cursor'),state=new window.VehiclePhysics(),feedback=new window.LeapFeedback();
const assetState={truck:'loading',bus:'loading'};let handContext=null,handWorker=null,lastHandResult=-Infinity;
let scene,desk,vehicle='truck',mode='inspect',source='studio',stream=null,generation=0,opening=false,locked=false,hadLock=false,trackerState='idle',hands=true,glow=false,lights=false,drag=null,gestureMode='idle',lastFrame=0,lastTick=0,lastPointerTime=0,error='',targetHeading=0;
const gesture=new RotationGesture(),held=new Map(),materials=[];
let halo,worldReveal,native,hasNative=false,nativeCapability={state:"checking",detail:"Checking native AR support…"},nativeProbeId=0,nativeProgress=0,nativeHit=false,renderNow=0,nativeEye=null,nativePlaced=false,nativePoseLost=false,revealActive=false,revealDone=false;
const engine=new EngineAudio(msg=>text($('audioInfo'),msg));
engine.on=feedback.sound;
const supportedHaptics=typeof navigator.vibrate==='function';
const hapticReport=()=>text($('hapticInfo'),supportedHaptics?'Vibration enabled on supported devices. Use Vibration test to check.':'Physical vibration is unavailable in this browser (including iPhone Safari). Visual and sound feedback remain available.');

const text=(e,v)=>{if(e.textContent!==v)e.textContent=v};const press=(id,on)=>$(id).setAttribute('aria-pressed',String(on));
function flash(){const e=$('edgeLight');e.classList.remove('pulse');void e.offsetWidth;e.classList.add('pulse')}
feedback.onPulse=name=>{if(name)flash()};
function resetGesture(){gesture.reset();gestureMode='idle';cursor.hidden=true}
function notify(name){feedback.activate();feedback.cue(name,vehicle)}
function tableReady(){return source==='desk'?locked:source==='native'?nativePlaced&&!nativePoseLost:true}
function modelReady(){return scene?.realReady?.[vehicle]===true}
function ui(){
 $('deck').hidden=!$('welcome').hidden||!$('surfaceSetup').hidden||!!document.querySelector('.commit-overlay');
 const active=mode==='inspect'&&gestureMode==='active',ready=!opening&&tableReady()&&modelReady();hint.classList.toggle('active',active);status.classList.toggle('ready',ready);
 const label=opening?'CONNECTING':source==='native'?(nativePoseLost?'TRACKING LOST':nativePlaced?'ANCHORED':'SCAN FLAT SURFACE'):source==='desk'?(locked?(desk.method==='marker'?'ANCHORED':'FOLLOWING SURFACE'):hadLock?'TRACKING LOST':'SCAN FLAT SURFACE'):source==='hand'?(trackerState==='ready'?'HAND DEMO':'HAND DEMO'):'STUDIO';
 text(status,label);
 let message;
 if(error)message=error;else if(opening)message='Opening camera…';else if(source==='native'&&nativePoseLost)message=native?.needsReanchor?'AR origin changed · rescan to place again':'Tracking lost · return to the anchored area';
 else if(source==='native'&&!nativePlaced)message=nativeHit?'Flat plane detected · hold steady ('+Math.round(nativeProgress*100)+'%)':'No horizontal plane yet · slowly sweep a well-lit table or floor';
 else if(source==='desk'&&hadLock&&!locked)message='Anchor paused · return to the same printed marker';
 else if(source==='desk'&&!hadLock)message=desk?.reason||'Lay the printed anchor flat on your table';
 else if(assetState[vehicle]==='loading')message='Loading high-detail '+vehicle+'…';
 else if(assetState[vehicle]==='error')message='Detailed vehicle could not load · reload to retry. Camera placement disabled.';
 else if(revealActive&&!revealDone)message='Your 2027 theme is forming above the vehicle';else if(revealDone&&mode==='inspect')message='Move around the vehicle to experience the 2027 theme';
 else if(mode==='drive')message=!state.ignition?'Start the engine, then hold Go':state.requestedGear!==state.gear?'Braking before changing gear…':'Hold Go or Brake · steer with either hand';
 else if(drag)message='Release to stop';else if(trackerState==='loading'&&stream)message='Loading hand tracking · screen swipe still works';else if(trackerState==='error'&&stream)message='Hand engine unavailable · swipe the screen';
 else if(source==='native')message='Anchored · walk around it or swipe to rotate';
 else if(active)message=source==='desk'?'Hand connected · move finger around the vehicle':'Hand connected · slide left or right';else if(gestureMode==='hover')message='Hold briefly to engage';
 else if(stream&&hands&&trackerState==='ready')message=source==='desk'?'Point or pinch near vehicle · move around it to rotate':'Point or pinch · slide left/right';
 else message=scene?.renderer.software?'Software preview · swipe to inspect':'Swipe left or right to rotate';
 for(const b of document.querySelectorAll('[data-kind]'))b.disabled=assetState[b.dataset.kind]!=='ready';$('startDesk').disabled=!modelReady()||nativeCapability.state==='checking';$('nativeTry').disabled=!modelReady()||nativeCapability.state!=='ready';$('startMarker').disabled=!modelReady()||scene?.renderer.software; text($('surfaceCapability'),nativeCapability.detail);text($('startDesk'),nativeCapability.state==='ready'?'Place in AR':nativeCapability.state==='checking'?'Checking AR…':'Check AR availability');
 const scanning=(source==='desk'||source==='native')&&!tableReady();$('scanGuide').hidden=!scanning||opening;$('scanGuide').classList.toggle('lost',hadLock||nativePoseLost);$('rescan').hidden=!(source==='native'&&native?.needsReanchor);
 $('place').hidden=source!=='desk'||!stream||hadLock; $('place').textContent='Enable motion sensing'; $('markerLink').hidden=source!=='desk'||hadLock;
 $('reveal').disabled=!ready;$('revealSettings').disabled=!ready;$('ignition').disabled=!ready;for(const id of ['accelerate','brake','left','right','gearD','gearR'])$(id).disabled=!ready;
 text(hint,message);text($('gearHud'),state.gear);text($('speed'),String(Math.round(Math.abs(state.speed)*(source==='native'?18:source==='desk'?12:70))));press('gearD',state.requestedGear==='D');press('gearR',state.requestedGear==='R');
}
function setupModel(){halo=new THREE.Mesh(new THREE.RingGeometry(.94,1,72),new THREE.MeshBasicMaterial({color:0x8feeff,transparent:true,opacity:.42,side:THREE.DoubleSide,depthWrite:false}));halo.rotation.x=-Math.PI/2;halo.position.y=.008;scene.scene.add(halo);halo.visible=false}
function addModelGlow(kind){const m=scene.models[kind];m.body.traverse(o=>{if(!o.isMesh||!m.paint?.includes(o.material))return;const normal=o.material,lit=normal.clone();if(lit.emissive){lit.emissive.setHex(0x0078a9);lit.emissiveIntensity=.3}materials.push({o,normal,lit,edge:null})});setGlow(glow)}
function setGlow(on){glow=on;for(const m of materials){m.o.material=on?m.lit:m.normal;if(m.edge)m.edge.visible=on}press('holoToggle',on)}
function toggleLights(){lights=!lights;press('lights',lights);press('lightQuick',lights);notify('light')}
function brakeAll(){held.clear();document.querySelectorAll('.held').forEach(e=>e.classList.remove('held'));state.stop()}
function ignition(on){if(on&&(!tableReady()||!modelReady()||opening))return;state.ignition=on;press('ignition',on);text($('ignition'),on?'⏻ On':'⏻ Start');if(on&&!tableReady()){state.ignition=false;press('ignition',false);return}if(on){feedback.activate();feedback.pulse('ignition');engine.start(vehicle,true)}else{brakeAll();engine.stop();feedback.cue('engineOff',vehicle)}ui()}
function selectMode(next){if(next===mode)return;mode=next;resetGesture();brakeAll();state.speed=0;state.steer=0;state.pitch=0;state.roll=0;state.trailerHeading=state.heading;state.articulation=0;targetHeading=state.heading;
 if(next==='inspect')ignition(false);
 press('inspect',next==='inspect');press('drive',next==='drive');$('driveControls').hidden=next!=='drive';$('driveHUD').hidden=next!=='drive';notify('select');ui()}
function setHeading(next){targetHeading=wrapAngle(next);state.trailerHeading=targetHeading;state.articulation=0}
function center(){if(!tableReady())return;brakeAll();state.speed=0;state.steer=0;state.x=state.z=0;state.articulation=0;state.trailerHeading=state.heading;scene?.resetCenter();targetHeading=state.heading;resetGesture();$('outside').hidden=true;notify('reset')}
function chooseVehicle(kind){if(vehicle===kind)return;if(!scene?.realReady?.[kind]){error='Wait for the detailed '+kind+' to load';ui();return}error='';vehicle=kind;const on=state.ignition;brakeAll();state.speed=0;state.steer=state.articulation=state.pitch=state.roll=0;state.trailerHeading=state.heading;document.querySelectorAll('[data-kind]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.kind===kind)));if(on)engine.start(kind,true);else notify('select')}
function applyHeld(){const values=[...held.values()];state.accel=values.includes('accelerate');state.brake=values.includes('brake');state.turn=(values.includes('right')?1:0)-(values.includes('left')?1:0)}
function bindHold(id){const el=$(id);const begin=(key)=>{if(!modelReady()||mode!=='drive'||held.has(key)||(source==='desk'&&!locked)||(source==='native'&&(!nativePlaced||nativePoseLost))||(revealActive&&!revealDone))return;held.set(key,id);el.classList.add('held');applyHeld();feedback.activate();feedback.pulse(id==='accelerate'?'accelerator':id==='brake'?'brakePress':'steer');if(id==='accelerate'&&state.ignition)engine.update(Math.abs(state.speed),true,true);if(id==='brake'&&state.ignition)engine.brake()};const end=key=>{held.delete(key);if(![...held.values()].includes(id))el.classList.remove('held');applyHeld();if(id==='accelerate'&&state.ignition)engine.update(Math.abs(state.speed),state.accel,true)};el.addEventListener('pointerdown',e=>{e.preventDefault();el.setPointerCapture?.(e.pointerId);begin(e.pointerId)});for(const k of ['pointerup','pointercancel','lostpointercapture'])el.addEventListener(k,e=>end(e.pointerId));el.addEventListener('keydown',e=>{if(e.key===' '||e.key==='Enter'){e.preventDefault();begin('key-'+id)}});el.addEventListener('keyup',e=>{if(e.key===' '||e.key==='Enter')end('key-'+id)});el.addEventListener('blur',()=>end('key-'+id))}
function gear(g){state.requestedGear=g;feedback.activate();feedback.cue(g==='R'?'reverse':'shift',vehicle);ui()}
function setupHands(){
 if(handWorker)return;
 handWorker=new HandWorker(next=>{trackerState=next;text($('engineInfo'),next==='loading'?'Loading local MediaPipe inference…':next==='ready'?'Hand recognition active · movement is processed on your phone.':'Hand recognition failed to initialize · toggle to retry or swipe');ui()},receivedHand);
}
function receivedHand(m){
 const now=performance.now(),context=handContext;
 if(!context||m.time!==context.time||now-m.time>220||drag||mode!=='inspect'||!hands||!stream||!tableReady()){resetGesture();return}
 lastHandResult=now;
 const intent=handIntent(m.world||m.landmarks),tip=intent&&m.landmarks?tipFor(m.landmarks,intent):null,w=stage.clientWidth,h=stage.clientHeight;
 let p=null,point=null,world=false;
 if(tip&&tip.x>=0&&tip.x<=1&&tip.y>=0&&tip.y<=1){
  if(source==='desk'&&context.H){point=coverPoint(tip,video.videoWidth,video.videoHeight,w,h);p=markerPoint(context,tip);world=true}
  else if(source==='hand'){p={x:1-tip.x};point={x:p.x*w,y:tip.y*h}}
 }
 const hit=gesture.update(p,m.time,{intent,world,center:{x:state.x*.82,z:state.z*.82}});gestureMode=hit.mode;
 cursor.hidden=!point||hit.mode==='idle';if(!cursor.hidden){cursor.style.left=point.x+'px';cursor.style.top=point.y+'px'}
 if(hit.engaged)feedback.pulse('place',18);
 if(hit.delta){setHeading(targetHeading+hit.delta);if(now-lastTick>350&&Math.abs(hit.delta)>.025){feedback.pulse('steer',10);lastTick=now}}
}
function stopCamera(){generation++;opening=false;stream?.getTracks().forEach(t=>t.stop());stream=null;video.pause();video.srcObject=null;video.hidden=true;video.style.opacity='';desk?.reset();if(desk)desk.active=false;locked=hadLock=false;handWorker?.stop();trackerState='idle';handContext=null;resetGesture()}
function showSurfaceSetup(){ $('welcome').hidden=true;$('surfaceSetup').hidden=false;settings(false);ui() }
async function checkNative(){const id=++nativeProbeId;nativeCapability={state:'checking',detail:'Checking native surface AR…'};ui();const result=await probeNative(navigator.xr,!!scene?.renderer.software);if(id!==nativeProbeId)return;nativeCapability=result;hasNative=result.state==='ready';ui()}
function chooseTable(){const action=tableAction(nativeCapability);if(action==='native')setSource('native');else {showSurfaceSetup();if(action==='wait')checkNative()}}
function chooseMarker(){showSurfaceSetup()}

async function setSource(next){
 error='';if(opening)return;$('surfaceSetup').hidden=true;
 if(next!=='studio'&&!modelReady()){error='Wait for the detailed vehicle to finish loading';ui();return}
 if(next==='desk'&&scene.renderer.software){error='Tabletop AR requires WebGL · use a compatible mobile browser';ui();return}
 // Sensor permission must be requested from the current tap, before other async work.
 const motion=next==='desk'?desk.requestMotion():Promise.resolve(true);
 brakeAll();state.speed=0;ignition(false);
 if(native?.session&&next!=='native')await native.end();
 stopCamera();scene?.resetCenter();source=next;
 for(const [id,value] of [['studioCam','studio'],['handCam','hand'],['deskCam','desk'],['nativeCam','native']])press(id,next===value);
 text($('cameraButton'),next==='studio'?'Camera':'Stop cam');$('outside').hidden=true;
 state.x=state.z=0;state.steer=state.roll=state.pitch=state.articulation=0;state.trailerHeading=state.heading;
 if(next==='studio'){ui();return}
 if(next==='native'){opening=true;ui();try{await native.start();opening=false;ui();return}catch(e){console.warn('Native AR unavailable',e);opening=false;source='studio';press('nativeCam',false);press('studioCam',true);text($('cameraButton'),'Camera');nativeCapability={state:'error',detail:'Native AR could not start ('+(e?.name||'session error')+'). Retry in Chrome with AR services enabled, or use the interactive 3D studio.'};error='Native AR session could not start';showSurfaceSetup();ui();return}}
 if(!navigator.mediaDevices?.getUserMedia){source='studio';press('studioCam',true);error='Camera unavailable · use studio';ui();return}
 opening=true;ui();const gen=++generation;
 try{
  const acquired=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:next==='hand'?'user':'environment'},width:{ideal:960},height:{ideal:720}},audio:false});
  if(gen!==generation){acquired.getTracks().forEach(t=>t.stop());return}
  stream=acquired;video.srcObject=stream;video.hidden=false;video.style.opacity=next==='hand'?'0':'1';await video.play();
  if(gen!==generation)return;desk.active=next==='desk';opening=false;
  if(next==='desk'&&!await motion)desk.reason='Allow motion sensing, then show the printed marker';
  if(hands&&next==='hand'){setupHands();handWorker.start()}
  stream.getVideoTracks().forEach(track=>track.addEventListener('ended',()=>{if(stream===acquired){stopCamera();source='studio';error='Camera stopped · restart when ready';ui()}}));ui()
 }catch(e){if(gen!==generation)return;stopCamera();source='studio';press('studioCam',true);press('handCam',false);press('deskCam',false);text($('cameraButton'),'Camera');error='Camera unavailable or denied · check camera permissions';ui()}
}
function updateTracking(now,w,h){
 if(mode!=='inspect'||!stream||!hands||!handWorker?.ready||!tableReady()||drag||now-lastPointerTime<300){if(gestureMode!=='idle')resetGesture();return}
 if(now-lastHandResult>350&&gestureMode!=='idle')resetGesture();
 if(handWorker.busy||now-handWorker.last<55||video.currentTime===handWorker.videoTime)return;
 if(source==='desk'&&(!desk.H||now-desk.seenAt>200))return;
 handContext={time:now,H:source==='desk'?desk.H.slice():null,w:desk.w,h:desk.h};handWorker.frame(video,now)
}
function updateSimulation(now,dt){
 renderNow=now;
 if(mode==='drive'){if(opening||!modelReady()||!tableReady()||revealActive&&!revealDone){brakeAll();state.speed=0}state.update(dt,vehicle);targetHeading=state.heading;engine.update(Math.abs(state.speed),state.accel);feedback.updateHapticDrive(vehicle,state)}
 else{state.simTime+=dt;const diff=wrapAngle(targetHeading-state.heading);state.heading=wrapAngle(state.heading+diff*(1-Math.exp(-dt*24)));state.trailerHeading=state.heading;state.articulation=0}
 state.headlights=lights?'low':'off';
 if(revealActive&&worldReveal.complete&&!revealDone){revealDone=true;feedback.cue('resolve',vehicle);$('commitLink').hidden=false;text($('reveal'),'Replay reveal')}
}
function followIndicator(camera,visible,tracking=true){const e=$('outside');$('find').hidden=source==='native';e.hidden=visible||!tracking||!scene.active?.body.visible;if(e.hidden)return;const p=scene.active.body.position.clone();p.y+=scene.active.body.scale.x*.85;const q=p.clone().applyMatrix4(camera.matrixWorldInverse),v=p.clone().project(camera);let dx=v.x,dy=-v.y;if(q.z>=0){dx=q.x>=0?1:-1;dy=0}const angle=Math.atan2(dx,-dy)*180/Math.PI;$('directionArrow').style.transform='rotate('+angle+'deg)';text($('directionText'),source==='studio'||source==='hand'?'Vehicle outside view':'Follow vehicle · '+(Math.abs(dx)>Math.abs(dy)?(dx>0?'right':'left'):(dy>0?'down':'up')))}
function runReveal(){settings(false);if(source==='desk'&&!locked){text(hint,'Place or recover the vehicle before revealing');return}if(!tableReady()||!modelReady())return;feedback.activate();brakeAll();state.speed=0;ignition(false);revealActive=true;revealDone=false;$('commitLink').hidden=false;worldReveal.start(performance.now());press('reveal',true);feedback.cue('zeal',vehicle);ui()}
function frame(now){requestAnimationFrame(frame);if(!scene||document.hidden||native?.session)return;
 const interval=scene.renderer.software?48:16;if(now-lastFrame<interval)return;const dt=Math.min(.07,Math.max(.001,(now-(lastFrame||now-16))/1000));lastFrame=now;const w=stage.clientWidth,h=stage.clientHeight;if(!w||!h)return;
 if(source==='desk'&&stream){desk.scan(video,now);const next=desk.ready(now);if(next!==locked){locked=next;resetGesture();if(locked){if(!hadLock){notify('place');if(hands){setupHands();handWorker.start()}}hadLock=true}else if(hadLock){brakeAll();state.speed=0;state.steer=0}}}
 updateSimulation(now,dt);const scale=.48*Math.min(1.06,w/h*1.52),markerScale=.40;let rendered=false;
 const mayRender=modelReady()&&!opening&&tableReady();
 if(mayRender&&source==='desk')rendered=scene.renderMarker(desk,state,vehicle,markerScale,w,h,1);
 else if(mayRender&&(source==='studio'||source==='hand'))rendered=scene.renderPreview(state,vehicle,scale,0,.40,w,h,{x:.5,y:mode==='drive'?.50:.53},.96);
 if(!rendered){scene.clearFrame(w,h);worldReveal.root.visible=false;halo.visible=false;$('outside').hidden=true}
 else{updateTracking(now,w,h);followIndicator(scene.camera,!scene.isOutside(),true)}
 ui();
}
function settings(on){$('settingsPanel').hidden=!on;$('settings').setAttribute('aria-expanded',String(on))}
async function fullscreen(){try{if(document.fullscreenElement){await document.exitFullscreen();return}if(stage.requestFullscreen)await stage.requestFullscreen();else if(stage.webkitRequestFullscreen)await stage.webkitRequestFullscreen()}catch{}}
function enter(){ $('welcome').hidden=true;feedback.activate();fullscreen();ui()}
async function studioCommit(e){e.preventDefault();brakeAll();ignition(false);if(native?.session)await native.end();stopCamera();$('welcome').hidden=true;$('surfaceSetup').hidden=true;openCommitment({vehicle,onDone:()=>{location.href='./'},onSkip:()=>{location.href='./'}})}
$('studioExit').onclick=$('commitLink').onclick=studioCommit;
$('start').onclick=enter;$('startDesk').onclick=()=>{$('welcome').hidden=true;feedback.activate();chooseTable();ui()};$('full').onclick=fullscreen;$('settings').onclick=()=>settings($('settingsPanel').hidden);$('closeSettings').onclick=()=>settings(false);
$('studioCam').onclick=()=>setSource('studio');$('handCam').onclick=()=>{settings(false);setSource('hand')};$('deskCam').onclick=chooseMarker;$('nativeCam').onclick=()=>{showSurfaceSetup();checkNative()};$('nativeTry').onclick=()=>setSource('native');$('checkNative').onclick=checkNative;$('startMarker').onclick=()=>setSource('desk');$('cancelSurface').onclick=()=>{$('surfaceSetup').hidden=true;enter();ui()};$('cameraButton').onclick=()=>source==='studio'?chooseTable():setSource('studio');
$('handToggle').onclick=()=>{hands=!hands;press('handToggle',hands);resetGesture();if(hands&&stream&&tableReady()){setupHands();handWorker.start()}else handWorker?.stop();ui()};
$('holoToggle').onclick=()=>{setGlow(!glow);notify('select')};$('lights').onclick=$('lightQuick').onclick=toggleLights;
$('soundToggle').onclick=()=>{feedback.setSound(!feedback.sound);engine.setEnabled(feedback.sound);press('soundToggle',feedback.sound)};
$('soundTest').onclick=()=>{feedback.setSound(true);engine.on=true;press('soundToggle',true);engine.test(vehicle)};
$('hapticTest').onclick=()=>{feedback.setHaptic(true);press('hapticToggle',true);if(supportedHaptics){let ok=false;try{ok=navigator.vibrate([100,60,100])!==false}catch{}text($('hapticInfo'),ok?'Vibration requested · confirm you felt it on your phone.':'Browser blocked vibration · check device settings.')}else hapticReport();flash()};
$('hapticToggle').onclick=()=>{feedback.setHaptic(!feedback.haptic);press('hapticToggle',feedback.haptic);if(feedback.haptic)hapticReport();else text($('hapticInfo'),'Haptics off')};
$('inspect').onclick=()=>selectMode('inspect');$('drive').onclick=()=>selectMode('drive');$('ignition').onclick=()=>ignition(!state.ignition);$('gearD').onclick=()=>gear('D');$('gearR').onclick=()=>gear('R');$('find').onclick=()=>{if(source==='native'){text(hint,'Move the camera in the indicated direction to recover the vehicle');return}center()};$('recenter').onclick=center;$('rescan').onclick=()=>{if(source==='native'&&native?.needsReanchor){state.x=state.z=0;native.reset();hadLock=false;ui()}};$('reveal').onclick=$('revealSettings').onclick=runReveal;$('place').onclick=()=>desk.requestMotion().then(ok=>{desk.reason=ok?'Show the printed marker on a flat desk':'Motion permission is required';ui()});
for(const id of ['left','right','accelerate','brake'])bindHold(id);document.querySelectorAll('[data-kind]').forEach(b=>b.onclick=()=>chooseVehicle(b.dataset.kind));
canvas.addEventListener('pointerdown',e=>{if(!tableReady()||!modelReady()||mode!=='inspect')return;drag={id:e.pointerId,x:e.clientX};lastPointerTime=performance.now();canvas.setPointerCapture?.(e.pointerId);resetGesture();$('welcome').hidden=true;feedback.activate()});
stage.addEventListener('pointermove',e=>{if(drag?.id!==e.pointerId)return;setHeading(targetHeading+(e.clientX-drag.x)/Math.max(280,stage.clientWidth)*6.4);drag.x=e.clientX;lastPointerTime=performance.now()});for(const k of ['pointerup','pointercancel','lostpointercapture'])stage.addEventListener(k,e=>{if(drag?.id===e.pointerId){drag=null;lastPointerTime=performance.now()}});
stage.addEventListener('pointerdown',e=>{if(source==='native'&&tableReady()&&mode==='inspect'&&!e.target.closest('button,a,section,header,#deck')){drag={id:e.pointerId,x:e.clientX};stage.setPointerCapture?.(e.pointerId);lastPointerTime=performance.now()}});stage.addEventListener('beforexrselect',e=>e.preventDefault());window.addEventListener('blur',brakeAll);document.addEventListener('visibilitychange',()=>{if(document.hidden&&!native?.session&&source!=='native'){brakeAll();state.speed=0;ignition(false);resetGesture()}});window.addEventListener('pagehide',()=>{brakeAll();feedback.stopAll();engine.stop();stopCamera();handWorker?.stop();native?.end()});
try{scene=new DetailedScene(canvas,(kind,next)=>{assetState[kind]=next;if(next==='ready'){addModelGlow(kind);if(error.startsWith('Wait for the detailed'))error='';}ui()});desk=new VerifiedDesk();setupModel();worldReveal=new WorldReveal(scene.scene);scene.beforeDraw=c=>{const m=scene.active;halo.visible=!!m?.body.visible&&glow&&mode==='inspect';if(halo.visible){halo.position.copy(m.body.position);halo.position.y+=.002;halo.scale.setScalar(m.body.scale.x*m.length*.58)}worldReveal.update(renderNow||performance.now(),m,c,source==='native'?nativeEye:null)};
 native=new NativeSurface({getOverlay:()=>stage,getState:()=>state,getVehicle:()=>vehicle,getScale:()=>.48,onStart(){opening=false;nativePlaced=false;nativePoseLost=false;document.body.classList.add('native-ar');ui()},onPlace(){nativePlaced=true;hadLock=true;feedback.cue('place',vehicle);ui()},onScan(){nativePlaced=false;nativePoseLost=false;ui()},onPoseLost(){nativePoseLost=true;brakeAll();state.speed=0;ui()},onTracking(hit,placed,progress){nativePoseLost=false;nativeHit=hit;nativeProgress=progress;nativePlaced=placed;nativeEye=native.latest;ui()},onFrame(t){const dt=Math.min(.12,Math.max(.001,(t-(lastFrame||t-16))/1000));lastFrame=t;updateSimulation(t,dt)},onVisibility(visible){followIndicator(scene.renderer.xr.getCamera().cameras[0]||scene.renderer.xr.getCamera(),visible,!nativePoseLost)},onEnd(){opening=false;document.body.classList.remove('native-ar');nativePlaced=false;nativePoseLost=false;if(source==='native'){source='studio';hadLock=false;press('nativeCam',false);press('studioCam',true);text($('cameraButton'),'Camera')}ui()}},scene);
 checkNative();scene.load('truck');scene.load('bus');hapticReport();setHeading(.26);state.heading=.26;requestAnimationFrame(frame);ui();const params=new URLSearchParams(location.search);if(params.get('mode')==='drive'){selectMode('drive');$('welcome').hidden=params.get('camera')!=='table';if(params.get('camera')==='table'){text($('start'),'Enter driving studio');text($('startDesk'),'Start tabletop driving')}}}catch(e){console.error('Studio unavailable',e);text($('hint'),'3D unavailable · return to the previous experience');$('welcome').hidden=true}
