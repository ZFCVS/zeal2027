// Classic worker so MediaPipe may import its WASM support scripts. Frames never leave the device.
let tracker=null;let session=0;let busy=false;
self.exports={};self.module={exports:self.exports};
const BASE=new URL('vision-assets',self.location.href).href,CDN='https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14',MODEL='https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';
self.onmessage=async e=>{
 const m=e.data;
 if(m.type==='init'){
  session=m.session;const id=session;
  try{
   importScripts('./vendor/mediapipe/vision_bundle.cjs');
   const {FilesetResolver,HandLandmarker}=self.module.exports;delete self.module;delete self.exports;
   if(!FilesetResolver||!HandLandmarker)throw Error('Vision bundle missing exports');
   const options=modelAssetPath=>({baseOptions:{modelAssetPath,delegate:'CPU'},runningMode:'VIDEO',numHands:1,minHandDetectionConfidence:.55,minHandPresenceConfidence:.52,minTrackingConfidence:.55});
   // Same-origin delivery first avoids restrictions on externally hosted scripts in mobile browsers.
   try{throw Error('GitHub Pages uses the public MediaPipe asset CDN.')}
   catch(first){const files=await FilesetResolver.forVisionTasks(CDN+'/wasm');tracker=await HandLandmarker.createFromOptions(files,options(MODEL))}
   self.postMessage({type:'ready',session:id})
  }catch(e){self.postMessage({type:'error',session:id,message:String(e)})}
 }else if(m.type==='frame'){
  const bitmap=m.bitmap;
  if(!tracker||busy||m.session!==session){bitmap?.close();return}
  busy=true;
  try{const result=tracker.detectForVideo(bitmap,m.time);self.postMessage({type:'landmarks',session:m.session,time:m.time,landmarks:result.landmarks?.[0]||null,world:result.worldLandmarks?.[0]||null})}
  catch(e){self.postMessage({type:'error',session:m.session,message:String(e)})}
  finally{busy=false;bitmap?.close()}
 }
};
