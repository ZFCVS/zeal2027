import {THREE} from './vehicle3d-v13.js?v=14';
const ease=t=>1-Math.pow(1-Math.max(0,Math.min(1,t)),3);
export function revealProgress(elapsed){return {flight:ease(elapsed/2500),face:Math.max(0,Math.min(1,(elapsed-1900)/850)),complete:elapsed>=3100}}
function themeTexture(){const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=480;const c=canvas.getContext('2d');c.clearRect(0,0,1024,480);c.textAlign='center';c.textBaseline='middle';c.shadowColor='#1469aa';c.shadowBlur=24;
 c.font='800 62px Arial';c.fillStyle='#b6edff';c.fillText('2027',512,65);c.font='900 98px Arial';c.fillStyle='#ffffff';c.fillText('LEAP FORWARD',512,180);c.font='900 104px Arial';c.fillStyle='#75e6ff';c.fillText('WITH ZEAL',512,300);c.shadowBlur=8;c.fillStyle='#bcefff';c.fillRect(350,388,324,4);
 const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;return {texture,canvas}}
export class WorldReveal{
 constructor(scene){this.root=new THREE.Group();scene.add(this.root);this.root.visible=false;this.at=0;this.complete=false;
  const {texture,canvas}=themeTexture(),ctx=canvas.getContext('2d'),rgba=ctx.getImageData(0,0,canvas.width,canvas.height).data,targets=[];for(let y=20;y<420;y+=12)for(let x=25;x<1000;x+=12)if(rgba[(y*1024+x)*4+3]>180)targets.push([(x/1024-.5)*1.55,(.5-y/480)*.73]);
  this.face=new THREE.Mesh(new THREE.PlaneGeometry(1.55,.73),new THREE.MeshBasicMaterial({map:texture,transparent:true,opacity:0,depthWrite:false,side:THREE.DoubleSide,toneMapped:false}));this.face.name='Theme face';this.face.renderOrder=12;this.root.add(this.face);
  // Real 3D luminous cubes fly out from the body, converging into the letters.
  const geo=new THREE.BoxGeometry(.020,.020,.020),mats=[0xffffff,0x8cecff,0x009ada].map(color=>new THREE.MeshBasicMaterial({color,transparent:true,opacity:1,toneMapped:false}));
  this.pixels=[];for(let i=0;i<150;i++){const q=targets[Math.floor(i*targets.length/150)]||[0,0],a=i*2.399,rad=.08+(i%19)/19*.49;const o=new THREE.Mesh(geo,mats[i%3].clone());o.renderOrder=10;this.root.add(o);this.pixels.push({o,from:[Math.cos(a)*rad,-.78+(i%7)*.022,Math.sin(a)*rad*.6],to:[q[0],q[1],0],a,delay:(i%11)*38})}
 }
 start(now){this.at=now||1;this.complete=false;this.root.visible=true;this.face.material.opacity=0}
 clear(){this.at=0;this.complete=false;this.root.visible=false}
 update(now,model,camera,eye){if(!this.at||!model?.body.visible){this.root.visible=false;return}this.root.visible=true;const length=model.body.scale.x*model.length;const pos=model.body.position;this.root.position.set(pos.x,pos.y+length*.45,pos.z);this.root.scale.setScalar(length*.53);
 const cam=eye||camera.getWorldPosition(new THREE.Vector3());this.root.rotation.y=Math.atan2(cam.x-pos.x,cam.z-pos.z); // the label remains upright, attached to the vehicle in world space.
 const elapsed=now-this.at,p=revealProgress(elapsed);this.face.material.opacity=p.face;this.face.visible=p.face>0;
 for(const {o,from,to,a,delay} of this.pixels){const t=ease((elapsed-delay)/2350),wave=Math.sin(t*Math.PI);o.visible=elapsed<3100;o.position.set(from[0]+(to[0]-from[0])*t+Math.cos(a+4*t)*wave*.18,from[1]+(to[1]-from[1])*t+wave*.23,from[2]*(1-t)+Math.sin(a+5*t)*wave*.23);o.rotation.set(a+t*3,a+t*5,t*2);o.material.opacity=Math.max(0,Math.min(1,(elapsed-delay)/200))*Math.max(0,1-p.face);o.scale.setScalar(.65+wave*.9)}
 this.complete=p.complete;
 }
}
