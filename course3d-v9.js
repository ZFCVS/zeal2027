import * as C from './vendor/three.module.min.js';
const cyan=new C.MeshBasicMaterial({color:0x42d9fa}),white=new C.MeshBasicMaterial({color:0xb4d9e7}),road=new C.MeshStandardMaterial({color:0x213340,roughness:.95,metalness:.03}),orange=new C.MeshStandardMaterial({color:0xf07321,roughness:.7}),dark=new C.MeshStandardMaterial({color:0x192632});
const G=(w,h,d)=>new C.BoxGeometry(w,h,d);
function block(parent,w,h,d,x,y,z,m,rotation=0){const o=new C.Mesh(G(w,h,d),m);o.position.set(x,y,z);o.rotation.z=rotation;o.receiveShadow=true;parent.add(o);return o}
function cone(parent,x,z,y=0){block(parent,.13,.02,.13,x,y+.012,z,dark);const o=new C.Mesh(new C.ConeGeometry(.045,.13,12),orange);o.position.set(x,y+.08,z);parent.add(o);block(parent,.047,.021,.047,x,y+.065,z,white)}
function gate(parent,x,z){const o=new C.Group();o.position.set(x,.007,z);parent.add(o);
 for(const d of [-1,1]){block(o,.05,.018,.48,0,.005,d*.26,cyan);block(o,.08,.20,.06,0,.10,d*.32,white);cone(o,0,d*.37)}
 block(o,.08,.018,.60,0,.006,0,cyan);return o}
function boxOutline(p,x,z,w,d,y=.01){for(const sign of [-1,1]){block(p,w,.014,.025,x,y,z+sign*d/2,cyan);block(p,.025,.014,d,x+sign*w/2,y,z,cyan)}}
export class CourseScene{
 constructor(scene){this.root=new C.Group();this.root.name='Virtual proving ground';scene.add(this.root);this.mode='free';this.root.visible=false;this.gates=[]}
 build(mode,software=false){this.root.clear();this.gates=[];this.mode=mode;if(mode==='free')return;
  // Low segmented virtual road with markings, not a screen-space texture.
  if(mode!=='gradient'){for(let i=0;i<13;i++){const x=-.63+i*.30;if(!software)block(this.root,.298,.014,.92,x,-.012,0,road)}
   for(let i=0;i<13;i++){const x=-.63+i*.30;for(const s of [-1,1])block(this.root,.27,.011,.023,x,.004,s*.47,white);if(i%2===0)block(this.root,.14,.009,.018,x,.005,0,white)}
  }
  if(mode==='brake'){boxOutline(this.root,1.85,0,.57,.82);cone(this.root,1.55,.50);cone(this.root,1.55,-.50);cone(this.root,2.13,.50);cone(this.root,2.13,-.50)}
  if(mode==='slalom'){for(const [x,z] of [[.85,.28],[1.65,-.28],[2.5,.28]])this.gates.push(gate(this.root,x,z));for(let i=0;i<4;i++)cone(this.root,.45+i*.65,i%2===0?-.41:.41)}
  if(mode==='gradient'){
   for(let i=0;i<5;i++)block(this.root,.30,.016,.92,-.93+i*.3,-.012,0,road);
   // Raised slope and plateau. Ramp top matches the physics surface exactly.
   const a=.45,b=1.95,rise=.18,slope=Math.atan2(rise,b-a);
   const ramp=block(this.root,Math.hypot(b-a,rise),.035,.92,(a+b)/2,rise/2-.018,0,road,slope);
   for(let i=0;i<6;i++){const x=a+(i+.5)*(b-a)/6,y=(x-a)*.12+.008;
    for(const z of [-.44,.44])block(this.root,.24,.016,.025,x,y,z,cyan,slope);
    block(this.root,.10,.01,.025,x,y+.005,0,white,slope)}
   block(this.root,1.1,.18,.92,2.50,.09,0,road);boxOutline(this.root,2.45,0,.60,.84,.19);
   for(const z of [-.49,.49])cone(this.root,2.45,z,.18)
  }
 }
 update(state,unit,origin,heading,software){const mode=state.course||'free';if(mode!==this.mode)this.build(mode,software);this.root.visible=mode!=='free';if(!this.root.visible)return;this.root.position.set(origin.x,origin.y,origin.z);this.root.rotation.y=-heading;this.root.scale.setScalar(unit);for(let i=0;i<this.gates.length;i++)this.gates[i].visible=i>=state.gate}
}
