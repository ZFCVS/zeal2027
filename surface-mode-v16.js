// Fail closed: unsupported or pending native capability is never silently treated as a camera anchor.
export async function probeNative(xr, software=false){
 if(software)return {state:'unavailable',detail:'3D hardware acceleration is unavailable in this browser.'};
 if(!xr||typeof xr.isSessionSupported!=='function')return {state:'unavailable',detail:'This browser does not expose native AR.'};
 try{
  const ok=await xr.isSessionSupported('immersive-ar');
  return ok?{state:'ready',detail:'Native surface scanning is available. No marker needed.'}:{state:'unavailable',detail:'This device/browser reports no native surface AR.'};
 }catch(e){return {state:'error',detail:'Native AR capability check failed. Open the link in your normal browser and retry.'}}
}
export function tableAction(capability){
 if(capability?.state==='ready')return 'native';
 if(capability?.state==='checking')return 'wait';
 return 'choose-marker';
}
