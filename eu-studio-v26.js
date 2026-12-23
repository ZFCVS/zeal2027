// Original generic European cab-over tractor; use the detailed procedural body
// from our studio engine, not the imported American conventional tractor.
import {THREE as C} from './vehicle3d-v15.js';
import {DetailedScene} from './real-vehicles-v15.js?v=26';
export function europeanTruck(model,{brand=true}={}){
 const body=model.body;body.name='European flat-front cab-over tractor and semi-trailer';
 const paint=new Set(),clones=new Map(),remove=[];
 body.traverse(o=>{
  if(!o.isMesh)return;
  o.userData.euGeometry=true;
  if(o.name==='ZF theme badge'){remove.push(o);return}
  const material=o.material;
  if(!material?.color)return;
  if(/Cargo box|Cab lower body|Cab rear skirt|Sleeper cab upper|Rear door/.test(o.name)){
   if(!clones.has(material)){const m=material.clone();m.color.setHex(0x0057B7);clones.set(material,m)}
   o.material=clones.get(material);paint.add(o.material)
  }
  if(/Trailer roof|Cab aerodynamic roof/.test(o.name)){const m=material.clone();m.color.setHex(0x0057B7);o.material=m;paint.add(m)}
 });
 for(const o of remove)o.removeFromParent();
 model.paint=[...paint];model.european=true;
 if(brand){
  const makeCanvas=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c};
  const sideCanvas=makeCanvas(1024,320),badgeCanvas=makeCanvas(256,256),sideTex=new C.CanvasTexture(sideCanvas),badgeTex=new C.CanvasTexture(badgeCanvas);
  for(const tex of [sideTex,badgeTex])tex.colorSpace=C.SRGBColorSpace;
  const sideMat=new C.MeshBasicMaterial({map:sideTex,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2});
  const badgeMat=new C.MeshBasicMaterial({map:badgeTex,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2});
  const mark=new C.Mesh(new C.PlaneGeometry(.35,.35),badgeMat);mark.position.set(8.14,2.23,0);mark.rotation.y=Math.PI/2;body.add(mark);
  body.updateMatrixWorld(true);
  for(const side of [-1,1]){
   const decal=new C.Mesh(new C.PlaneGeometry(7.2,2.25),sideMat);decal.name='ZF theme badge';decal.position.set(-1.9,2.1,side*1.285);if(side<0)decal.rotation.y=Math.PI;body.add(decal);model.trailer.attach(decal);
  }
  const draw=img=>{
   const c=sideCanvas.getContext('2d');c.clearRect(0,0,1024,320);
   if(img?.naturalWidth)c.drawImage(img,34,83,150,150);
   c.fillStyle='#FFFFFF';c.textAlign='left';c.textBaseline='middle';c.font='500 64px ZFPrometo, Arial, sans-serif';c.fillText('Leap forward',220,121);c.fillText('with Zeal.',220,196);c.font='400 31px ZFPrometo, Arial, sans-serif';c.fillText('2027',224,253);sideTex.needsUpdate=true;
   if(img?.naturalWidth){const b=badgeCanvas.getContext('2d');b.clearRect(0,0,256,256);b.drawImage(img,0,0,256,256);badgeTex.needsUpdate=true}
  };
  draw(null);if(typeof Image!=='undefined'){const img=new Image();img.onload=()=>{draw(img);document.fonts?.ready.then(()=>draw(img))};img.src='brand/zf-white.webp'}
 }
 return model
}
export class EuropeanStudio extends DetailedScene{
 load(kind){
  if(kind!=='truck')return super.load(kind);
  if(this.loadingModel.truck)return this.loadingModel.truck;
  this.onAsset?.('truck','loading');
  // No 2.6 MB model or texture download: cab-over geometry already exists in the engine.
  this.loadingModel.truck=Promise.resolve().then(()=>{
   const truck=europeanTruck(this.models.truck);this.realReady.truck=true;this.onAsset?.('truck','ready');return truck
  }).catch(e=>{this.realError.truck=String(e);this.onAsset?.('truck','error');return null});
  return this.loadingModel.truck;
 }
}
