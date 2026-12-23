import {THREE as C,VehicleScene3D} from './vehicle3d-v15.js?v=26';
import {GLTFLoader} from './vendor/three-addons/loaders/GLTFLoader.js';
import {KTX2Loader} from './vendor/three-addons/loaders/KTX2Loader.js';
import {MeshoptDecoder} from './vendor/three-addons/libs/meshopt_decoder.module.js';
const unit=(x,y,z)=>new C.Vector3(x,y,z);
function texture(kind){
 const canvas=document.createElement('canvas');canvas.width=256;canvas.height=128;const c=canvas.getContext('2d');let g;
 if(kind==='beam'){g=c.createRadialGradient(100,64,4,118,64,105);g.addColorStop(0,'rgba(255,253,235,.91)');g.addColorStop(.3,'rgba(252,248,223,.56)');g.addColorStop(1,'rgba(246,250,255,0)')}
 else{g=c.createRadialGradient(128,64,2,128,64,63);g.addColorStop(0,'rgba(0,0,0,.73)');g.addColorStop(.5,'rgba(0,0,0,.43)');g.addColorStop(1,'rgba(0,0,0,0)')}
 c.save();c.translate(128,0);c.scale(2,1);c.translate(-128,0);c.fillStyle=g;c.fillRect(0,0,256,128);c.restore();const t=new C.CanvasTexture(canvas);t.colorSpace=C.SRGBColorSpace;return t
}
function floorPlane(parent,name,w,d,x,z,tex,opacity=.65){
 const o=new C.Mesh(new C.PlaneGeometry(w,d),new C.MeshBasicMaterial({map:tex,transparent:true,opacity,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,blending:name==='Ground light pool'?C.AdditiveBlending:C.NormalBlending}));
 o.name=name;o.rotation.x=-Math.PI/2;o.position.set(x,name==='Ground light pool'?.018:.006,z);o.renderOrder=name==='Ground light pool'?3:1;parent.add(o);return o
}
const axisX=unit(1,0,0),axisY=unit(0,1,0);
export function makeImported(kind,root,{software=false}={}){
 const body=new C.Group(),rotor=new C.Group();body.add(rotor);rotor.rotation.y=Math.PI/2;rotor.add(root);
 body.updateMatrixWorld(true);
 const b=new C.Box3().setFromObject(root),center=b.getCenter(unit(0,0,0)),extent=b.getSize(unit(0,0,0));
 rotor.position.set(-center.x,-b.min.y,-center.z);body.updateMatrixWorld(true);
 const length=extent.x, minX=-length/2,maxX=length/2;
 if(!Number.isFinite(length)||length<5||length>30||extent.y<2)throw Error('Unexpected imported vehicle scale');
 const m={body,length,wheels:[],realWheels:[],lights:[],tail:[],reverse:[],beams:[],fogs:[],signals:[],hotspots:[],real:true,trailer:root.getObjectByName('trailer')||null,paint:[],articulationSign:1};
 const frontLamps=[],rearLamps=[],paint=new Set(),materials=new Set();
 body.traverse(o=>{
  if(!o.isMesh)return;
  o.castShadow=true;o.receiveShadow=true;o.userData.realGeometry=true;
  let mat=o.material;if(!mat?.color)return;
  if(software&&kind==='truck'&&/semi-truck_body|tyre/.test(mat.name||'')){
   // CPU-only color fallback if a hardware texture is not readable.
   const data=mat.map?.mipmaps?.[0]||mat.map?.image;
   if(!data?.data){mat=mat.clone();o.material=mat;let n=o,ancestry='';while(n&&n!==body){ancestry+=' '+n.name;n=n.parent}
    mat.color.setHex(/tyre/.test(mat.name)?0x22272d:/trailer|landing_leg|rear_/.test(ancestry)?0xc2cdd2:0x005da4);mat.map=null
   }
  }
  materials.add(mat);
  const name=mat.name||'';
  if(/^(paint(_body)?|roof_paint(_body)?|skirt(_body)?|accent(_body)?)$/i.test(name)){
   if(/^accent/.test(name))mat.color.setHex(0x82d5f3);else if(/skirt/.test(name))mat.color.setHex(0x034d77);else mat.color.setHex(0x0069ad);
   paint.add(mat)
  }
  if(kind==='truck'&&/semi-truck_body/.test(name)){paint.add(mat);if(!mat.map)mat.color.setHex(0x2367a5)}
  if(/glass/.test(name)&&!/mirror/.test(name)){
   // Real glazing materials: avoid costly transmission on mobile; preserve blue-tinted reflective windows.
   if('transmission' in mat){mat.transmission=0;mat.transparent=true;mat.opacity=.82;mat.depthWrite=false}
   mat.roughness=.13;mat.color.setHex(0x203945)
  }
  if(/^(lamp|light_front(_body)?)$/.test(name)){mat.emissive?.setHex(0xfff0ce);m.lights.push(mat);frontLamps.push(o)}
  if(/^(red|lamp_red(_body)?|light_rear(_body)?)$/.test(name)){mat.emissive?.setHex(0xdb1020);m.tail.push(mat);rearLamps.push(o)}
 });
 m.paint=[...paint];
 const shadow=texture('shadow'),beam=texture('beam');
 // Tie every wheel to its imported pivot (including trailer axle hierarchy).
 const wheels=[];root.traverse(o=>{if(/^(wheel_[FMR][LR]|trailer_wheel_[123][LR])$/.test(o.name))wheels.push(o)});
 for(const wheel of wheels){
  const front=/^wheel_F/.test(wheel.name),parent=wheel.parent;
  let steer=null;
  if(front&&/^steer_/.test(parent.name))steer=parent;
  else if(front){steer=new C.Group();steer.name='steer_'+wheel.name;steer.position.copy(wheel.position);parent.add(steer);wheel.position.set(0,0,0);steer.add(wheel)}
  body.updateMatrixWorld(true);
  const wp=wheel.getWorldPosition(unit(0,0,0)),wb=new C.Box3().setFromObject(wheel),radius=(wb.max.y-wb.min.y)/2;
  const rest=wheel.quaternion.clone(),turnRest=steer?.quaternion.clone();
  const wheelSign=wheel.name.endsWith('R')&&wheel.quaternion.y**2>.5?-1:1;
  m.realWheels.push({wheel,steer,rest,turnRest,radius:Math.max(.28,radius),side:Math.sign(wp.z),wheelSign});
  // Ground contact plane follows trailer articulation through a separate world update.
  const contact=floorPlane(body,'Tire contact',Math.max(.45,radius*2.1),.60,wp.x,wp.z,shadow,.52);m.realWheels.at(-1).contact=contact;
 }
 if(m.realWheels.length<(kind==='truck'?10:4))throw Error('Required rotating wheel pivots missing');
 // Actual emitter meshes determine the front lamp center; if merged, split by left/right.
 let lampX=maxX-.06,lampZ=extent.z*.33,lampY=extent.y*.27;
 const boxes=frontLamps.map(o=>new C.Box3().setFromObject(o)).filter(bb=>bb.max.x>maxX-length*.10);
 if(boxes.length){const bb=new C.Box3();for(const n of boxes)bb.union(n);lampX=bb.max.x;lampZ=Math.min(extent.z*.43,Math.max(.50,Math.abs(bb.max.z-bb.min.z)*.36));lampY=(bb.max.y+bb.min.y)/2}
 for(const side of [-1,1]){
  const z=side*lampZ,span=Math.min(length*.72,8.8);
  const p=floorPlane(body,'Ground light pool',span,extent.z*1.05,lampX+span/2+.07,z,beam,.70);m.beams.push(p);p.visible=false;
 }
 floorPlane(body,'Body contact shadow',length*1.10,extent.z*1.37,0,0,shadow,.64);
 body.name=kind==='truck'?'Detailed articulated semi truck':'Detailed low-floor city bus';
 // Campaign identifier on the body, not a manufacturer claim. Geometry faces both sides.
 const can=document.createElement('canvas');can.width=512;can.height=128;const ctx=can.getContext('2d');ctx.fillStyle='#ecf7ff';ctx.font='bold 60px Arial';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('ZF  ·  2027',256,64);const logo=new C.CanvasTexture(can);logo.colorSpace=C.SRGBColorSpace;
 for(const side of [-1,1]){const badge=new C.Mesh(new C.PlaneGeometry(kind==='truck'?2.9:2.2,.56),new C.MeshBasicMaterial({map:logo,transparent:true,depthWrite:false,side:C.FrontSide}));badge.name='ZF theme badge';badge.position.set(kind==='truck'?-2.1:0,kind==='truck'?2.8:1.16,side*1.26);if(side<0)badge.rotation.y=Math.PI;body.add(badge)}
 body.visible=false;return m
}
export class DetailedScene extends VehicleScene3D {
 constructor(canvas,onAsset){super(canvas);this.onAsset=onAsset;this.realReady={truck:false,bus:false};this.realError={};this.loadingModel={};
  this.ktx=new KTX2Loader().setTranscoderPath('./vendor/three-addons/libs/basis/').setWorkerLimit(2);
  if(this.renderer.software)this.ktx.workerConfig={astcSupported:false,astcHDRSupported:false,etc1Supported:false,etc2Supported:false,dxtSupported:false,bptcSupported:false,pvrtcSupported:false};
  else this.ktx.detectSupport(this.renderer);
  this.loader=new GLTFLoader().setKTX2Loader(this.ktx).setMeshoptDecoder(MeshoptDecoder);
 }
 load(kind){
  if(this.loadingModel[kind])return this.loadingModel[kind];
  this.onAsset?.(kind,'loading');
  const filename=kind+(this.renderer.software?'-lite':'')+'-v15.glb';
  this.loadingModel[kind]=this.loader.loadAsync('./models/'+filename).then(gltf=>{
   const m=makeImported(kind,gltf.scene,{software:this.renderer.software}),old=this.models[kind];this.scene.remove(old.body);this.models[kind]=m;this.scene.add(m.body);this.realReady[kind]=true;this.onAsset?.(kind,'ready');return m
  }).catch(e=>{console.error('Detailed '+kind+' load',e);this.realError[kind]=String(e);this.onAsset?.(kind,'error');return null});
  return this.loadingModel[kind]
 }
 setVehicle(state,kind,world,heading,length,ambient=1,travelScale=.70){
  const m=super.setVehicle(state,kind,world,heading,length,ambient,travelScale);
  if(!m.real)return m;
  const s=m.body.scale.x,spinDistance=(state.wheelSpin||0)*.035*travelScale/s;
  for(const w of m.realWheels){
   if(w.steer){const st=(state.steer||0)*Math.PI/180,inner=w.side===Math.sign(st);const angle=Math.abs(st)>.001?Math.atan2(1,1/Math.tan(Math.abs(st))+(inner?-.15:.15))*Math.sign(st):0;w.steer.quaternion.copy(w.turnRest).multiply(new C.Quaternion().setFromAxisAngle(axisY,-angle))}
   w.wheel.quaternion.copy(w.rest).multiply(new C.Quaternion().setFromAxisAngle(axisX,spinDistance/w.radius*w.wheelSign))
  }
  m.body.updateMatrixWorld(true);
  for(const w of m.realWheels){const p=m.body.worldToLocal(w.wheel.getWorldPosition(unit(0,0,0)));w.contact.position.x=p.x;w.contact.position.z=p.z}
  return m
 }
 // No visual substitution in camera modes: an invalid pose is a blank transparent canvas.
 clearFrame(w,h){if(w&&h)this.setSize(w,h);this.hideVehicle();this.course.root.visible=false;this.effects.visible=false;this.ring.visible=false;this.renderer.clear?.();if(this.renderer.software)this.renderer.ctx.clearRect(0,0,this.canvas.width,this.canvas.height)}
 renderMarker(desk,...args){if(!desk.pose())return false;return super.renderMarker(desk,...args)}
}
