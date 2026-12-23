// CPU renderer for browsers without WebGL. The same world-space meshes, camera and motion
// are used, with lower geometry detail and a painter's algorithm. No sprites or angle atlas.
import * as C from './vendor/three.module.min.js';
const light=new C.Vector3(-.4,1,.7).normalize(),v=new C.Vector3(),normal=new C.Vector3(),viewDir=new C.Vector3();
const simpl=new WeakMap();
function lowPoly(g){if(simpl.has(g))return simpl.get(g);let q=g;
 if(g.type==='CylinderGeometry'){const p=g.parameters;q=new C.CylinderGeometry(p.radiusTop,p.radiusBottom,p.height,12)}
 else if(g.type==='TorusGeometry'){const p=g.parameters;q=new C.TorusGeometry(p.radius,p.tube,5,22,p.arc)}
 else if(g.type==='BoxGeometry'||g.type==='RoundedBoxGeometry'||g.attributes.position.count>160){g.computeBoundingBox();const b=g.boundingBox,s=b.getSize(new C.Vector3());if(s.x>0&&s.y>0&&s.z>0){q=new C.BoxGeometry(s.x,s.y,s.z,Math.max(1,Math.ceil(s.x/1.25)),Math.max(1,Math.ceil(s.y/1.25)),Math.max(1,Math.ceil(s.z/1.25)));const center=b.getCenter(new C.Vector3());q.translate(center.x,center.y,center.z)}}
 simpl.set(g,q);return q
}
function rgb(m,n){const a=m.color||new C.Color(0xffffff),diff=.45+.57*Math.max(0,n.dot(light)),em=m.emissiveIntensity||0,e=m.emissive||new C.Color(0);let mul=diff;
 if(m.metalness>.4)mul+=.11;
 const cv=k=>Math.round(255*Math.min(1,Math.max(0,k))**(1/2.2));
 return 'rgb('+cv(a.r*mul+em*e.r*.5)+','+cv(a.g*mul+em*e.g*.5)+','+cv(a.b*mul+em*e.b*.5)+')'
}
export class SoftwareRenderer {
 constructor(canvas){this.canvas=canvas;this.ctx=canvas.getContext('2d');if(!this.ctx)throw Error('Canvas drawing is disabled');this.xr={isPresenting:false,enabled:false};this.shadowMap={enabled:false};this.pixel=1;this.software=true}
 setPixelRatio(x){this.pixel=Math.min(x,1.25)}setSize(w,h){this.w=w;this.h=h;this.canvas.width=Math.round(w*this.pixel);this.canvas.height=Math.round(h*this.pixel)}
 render(scene,camera){const ctx=this.ctx,w=this.w,h=this.h;if(!w||!h)return;scene.updateMatrixWorld(true);camera.updateMatrixWorld(true);camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
  const vp=new C.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse),eye=new C.Vector3().setFromMatrixPosition(camera.matrixWorld);
  const triangles=[],ground=[],textures=[];
  const project=(p)=>{const q=new C.Vector4(p.x,p.y,p.z,1).applyMatrix4(vp);if(q.w<=.012)return null;return [(q.x/q.w*.5+.5)*w,(.5-q.y/q.w*.5)*h,q.w]};
  scene.traverseVisible(o=>{if(!o.isMesh||o.material.isShadowMaterial||o.name==='Lug nut'||o.name==='Rim vent')return;const m=o.material;
   if(o.name==='Ground light pool'||o.name==='Tire contact'||o.name==='Body contact shadow'||(o.name==='ZF theme badge'||o.name==='Theme face')){
    const p=o.geometry.parameters,ww=p.width/2,hh=p.height/2,pts=[[-ww,hh],[ww,hh],[-ww,-hh],[ww,-hh]].map(([x,y])=>project(new C.Vector3(x,y,0).applyMatrix4(o.matrixWorld)));
    if(pts.every(Boolean)){if((o.name==='ZF theme badge'||o.name==='Theme face')){normal.set(0,0,1).transformDirection(o.matrixWorld);v.setFromMatrixPosition(o.matrixWorld);viewDir.copy(eye).sub(v);if(normal.dot(viewDir)<=0&&o.name!=='Theme face')return;textures.push({pts,img:m.map.image,opacity:m.opacity,depth:pts.reduce((n,p)=>n+p[2],0)/4})}
      else ground.push({pts,img:m.map.image,opacity:m.opacity})}return
   }
   const g=lowPoly(o.geometry),pos=g.attributes.position,idx=g.index,ww=o.matrixWorld,verts=[],pverts=[],nm=new C.Matrix3().getNormalMatrix(ww);
   for(let i=0;i<pos.count;i++){const pt=new C.Vector3().fromBufferAttribute(pos,i).applyMatrix4(ww);verts.push(pt);pverts.push(project(pt))}
   const n=idx?idx.count:pos.count;
   for(let i=0;i<n;i+=3){const a=idx?idx.getX(i):i,b=idx?idx.getX(i+1):i+1,c=idx?idx.getX(i+2):i+2,p=pverts[a],q=pverts[b],r=pverts[c];
    if(!p||!q||!r||Math.max(p[0],q[0],r[0])<0||Math.min(p[0],q[0],r[0])>w||Math.max(p[1],q[1],r[1])<0||Math.min(p[1],q[1],r[1])>h)continue;
    normal.copy(verts[b]).sub(verts[a]).cross(v.copy(verts[c]).sub(verts[a])).normalize();viewDir.copy(eye).sub(verts[a]);if(normal.dot(viewDir)<=0&&m.side!==C.DoubleSide)continue;
    triangles.push({p,q,r,d:(p[2]+q[2]+r[2])/3,col:rgb(m,normal)})
   }
  });
  ctx.setTransform(this.pixel,0,0,this.pixel,0,0);ctx.clearRect(0,0,w,h);
  const image=({pts,img,opacity})=>{const [a,b,c]=pts;ctx.save();ctx.globalAlpha=opacity??1;ctx.transform((b[0]-a[0])/img.width,(b[1]-a[1])/img.width,(c[0]-a[0])/img.height,(c[1]-a[1])/img.height,a[0],a[1]);ctx.drawImage(img,0,0);ctx.restore()};
  ground.forEach(image);triangles.sort((a,b)=>b.d-a.d);textures.sort((a,b)=>b.depth-a.depth);
  let j=0;
  for(const t of triangles){while(j<textures.length&&textures[j].depth>t.d)image(textures[j++]);ctx.beginPath();ctx.moveTo(t.p[0],t.p[1]);ctx.lineTo(t.q[0],t.q[1]);ctx.lineTo(t.r[0],t.r[1]);ctx.closePath();ctx.fillStyle=t.col;ctx.strokeStyle=t.col;ctx.lineWidth=.44;ctx.stroke();ctx.fill()}
  while(j<textures.length)image(textures[j++])
 }
}
