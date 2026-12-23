import * as THREE from './vendor/three.module.min.js';
import {RoundedBoxGeometry} from './vendor/RoundedBoxGeometry.js';
import {RoomEnvironment} from './vendor/RoomEnvironment.js';
import {SoftwareRenderer} from './software3d-v15.js?v=26';
import {CourseScene} from './course3d-v9.js';

// Original articulated scale models. Forward is +X, vertical +Y, axle direction +Z.
const C=THREE;
const std=(color,metalness=.15,roughness=.43)=>new C.MeshStandardMaterial({color,metalness,roughness});
const mat={
 blue:new C.MeshPhysicalMaterial({color:0x0064b1,metalness:.34,roughness:.24,clearcoat:1,clearcoatRoughness:.13}),
 darkBlue:std(0x03427a,.34,.36), roof:std(0x147bbe,.38,.35), black:std(0x0a1118,.12,.66),
 chassis:std(0x303b44,.5,.38), rubber:std(0x15191b,.02,.83), tread:std(0x303438,.02,.7),
 silver:std(0xc4ccd1,.68,.28), rim:std(0x9caab5,.68,.28), darkRim:std(0x434b53,.6,.38),
 glass:new C.MeshPhysicalMaterial({color:0x132d3e,metalness:.37,roughness:.08,clearcoat:1}), seal:std(0x101a23,.16,.5),
 amber:new C.MeshStandardMaterial({color:0xf3a518,emissive:0xe06500,emissiveIntensity:.15}),
 white:new C.MeshStandardMaterial({color:0xfff6dc,emissive:0xfff2cb,emissiveIntensity:0,roughness:.24}),
 red:new C.MeshStandardMaterial({color:0xb31923,emissive:0xff1515,emissiveIntensity:0,roughness:.28}),
 reverse:new C.MeshStandardMaterial({color:0xe9f1f7,emissive:0xffffff,emissiveIntensity:0,roughness:.25}),
};
const cache=new Map();
function geometry(w,h,d,r=0){const key=[w,h,d,r].join(',');if(!cache.has(key)){const rr=Math.min(r,w*.48,h*.48,d*.48);cache.set(key,rr>.001?new RoundedBoxGeometry(w,h,d,3,rr):new C.BoxGeometry(w,h,d))}return cache.get(key)}
function box(parent,name,w,h,d,x,y,z,material,r=0,rotZ=0){const m=new C.Mesh(geometry(w,h,d,r),material);m.name=name;m.position.set(x,y,z);m.rotation.z=rotZ;m.castShadow=true;m.receiveShadow=true;parent.add(m);return m}
function cyl(parent,name,r,h,x,y,z,material,axis='z',segments=24){const o=new C.Mesh(new C.CylinderGeometry(r,r,h,segments),material);o.name=name;o.position.set(x,y,z);if(axis==='z')o.rotation.x=Math.PI/2;else if(axis==='x')o.rotation.z=Math.PI/2;o.castShadow=true;o.receiveShadow=true;parent.add(o);return o}
function flatTexture(kind){
 const c=document.createElement('canvas');c.width=256;c.height=128;const x=c.getContext('2d');
 if(kind==='beam'){
   // This texture is the light falling onto the ground, not a glowing beam in the air.
   const g=x.createRadialGradient(100,64,6,118,64,105);g.addColorStop(0,'rgba(255,253,225,.91)');g.addColorStop(.18,'rgba(255,249,215,.85)');g.addColorStop(.46,'rgba(246,245,218,.49)');g.addColorStop(.75,'rgba(235,246,255,.15)');g.addColorStop(1,'rgba(235,246,255,0)');
   x.fillStyle=g;x.save();x.translate(0,20);x.scale(1,.69);x.fillRect(0,-30,256,168);x.restore();
   x.globalCompositeOperation='destination-in';const fade=x.createLinearGradient(0,0,256,0);fade.addColorStop(0,'transparent');fade.addColorStop(.10,'white');fade.addColorStop(.80,'white');fade.addColorStop(1,'transparent');x.fillStyle=fade;x.fillRect(0,0,256,128);x.globalCompositeOperation='source-over';
 }else{
   const g=x.createRadialGradient(128,64,2,128,64,62);g.addColorStop(0,'rgba(0,0,0,.78)');g.addColorStop(.4,'rgba(0,0,0,.55)');g.addColorStop(1,'rgba(0,0,0,0)');x.save();x.translate(128,0);x.scale(2,1);x.translate(-128,0);x.fillStyle=g;x.fillRect(0,0,256,128);x.restore()
 }
 const t=new C.CanvasTexture(c);t.colorSpace=C.SRGBColorSpace;return t
}
let textures=null;
function plane(parent,name,w,d,x,y,z,material){const p=new C.Mesh(new C.PlaneGeometry(w,d),material);p.name=name;p.rotation.x=-Math.PI/2;p.position.set(x,y,z);p.renderOrder=1;parent.add(p);return p}
function logoTexture(){
 const a=document.createElement('canvas');a.width=a.height=256;const ctx=a.getContext('2d');ctx.clearRect(0,0,256,256);ctx.strokeStyle='#e9f6ff';ctx.lineWidth=15;ctx.beginPath();ctx.arc(128,128,106,0,2*Math.PI);ctx.stroke();ctx.font='bold 99px Arial';ctx.fillStyle='#e9f6ff';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('ZF',128,129);
 const t=new C.CanvasTexture(a);t.colorSpace=C.SRGBColorSpace;return t
}
let logo;
function mark(parent,x,y,z,size,front=false){if(!logo)logo=logoTexture();const m=new C.Mesh(new C.PlaneGeometry(size,size),new C.MeshBasicMaterial({map:logo,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1}));m.name='ZF theme badge';m.position.set(x,y,z);if(front)m.rotation.y=Math.PI/2;else if(z<0)m.rotation.y=Math.PI;parent.add(m)}
function wheel(model,x,side,steer,r=.51,z=1.12,width=.32,dual=false){
 const g=new C.Group();g.name=steer?'Steering knuckle':'Axle';g.position.set(x,r,side*z);model.body.add(g);
 const spin=new C.Group();g.add(spin);const outward=side;
 cyl(spin,'Rubber tire',r,width,0,0,0,mat.rubber,'z',32);
 for(const k of [-.31,.31])cyl(spin,'Tire shoulder',r*.985,width*.14,0,0,width*k,mat.tread,'z',32);
 if(dual)cyl(spin,'Inner dual tire',r,width*.9,0,0,-outward*width*.85,mat.rubber,'z',32);
 const outer=outward*(width/2+.006);
 cyl(spin,'Steel rim',r*.68,.025,0,0,outer,mat.rim,'z',32);
 cyl(spin,'Recessed hub',r*.44,.035,0,0,outer+outward*.015,mat.darkRim,'z',24);
 cyl(spin,'Axle cap',r*.26,.065,0,0,outer+outward*.036,mat.silver,'z',20);
 for(let k=0;k<8;k++){const a=k*Math.PI/4;cyl(spin,'Lug nut',r*.057,.024,Math.cos(a)*r*.37,Math.sin(a)*r*.37,outer+outward*.035,mat.silver,'z',8)}
 for(let k=0;k<6;k++){const a=k*Math.PI/3+.4;cyl(spin,'Rim vent',r*.075,.012,Math.cos(a)*r*.53,Math.sin(a)*r*.53,outer+outward*.014,mat.darkRim,'z',12)}
 // Local shadow is tied to the wheel's actual contact point, never a separate screen-space image.
 const arch=new C.Mesh(new C.TorusGeometry(r*1.15,.045,7,34,Math.PI),mat.darkBlue);arch.name='Molded wheel arch trim';arch.position.set(x,r,side*(z+width*.52));arch.castShadow=true;model.body.add(arch);
 const shade=plane(model.body,'Tire contact',r*1.8,width*2.9,x,.008,side*z,new C.MeshBasicMaterial({map:textures.shadow,transparent:true,opacity:.55,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1}));
 shade.renderOrder=2;
 model.wheels.push({knuckle:g,spin,steer,r,shadow:shade,side});
}
function lamps(model,frontX,backX,frontY,rearY,spread){
 const body=model.body;model.signals=[];model.fogs=[];
 for(const side of [-1,1]){
  const z=side*spread;
  box(body,'Headlamp housing',.20,.40,.54,frontX-.07,frontY,z,mat.black,.065);
  let lens=box(body,'Low beam lens',.10,.24,.40,frontX+.045,frontY+.035,z,mat.white.clone(),.06);
  box(body,'Daytime running light',.10,.068,.38,frontX+.055,frontY-.16,z,mat.white.clone(),.022);
  model.lights.push(lens.material);
  const indicator=box(body,'Front turn signal',.11,.105,.24,frontX+.10,frontY+.22,z,mat.amber.clone(),.025);model.signals.push({side,material:indicator.material});
  const fog=box(body,'Fog lamp',.09,.14,.20,frontX+.06,frontY-.32,z*.81,mat.white.clone(),.025);model.fogs.push(fog.material);
  // Elongated falloff, precisely aligned to the same lamp's world-space x and z.
  const beam=plane(body,'Ground light pool',model.length*.84,model.length*.27,frontX+model.length*.46,.018,z+side*.14,new C.MeshBasicMaterial({map:textures.beam,transparent:true,depthWrite:false,opacity:.7,blending:C.AdditiveBlending,polygonOffset:true,polygonOffsetFactor:-2}));
  beam.renderOrder=3;model.beams.push(beam);
  const tail=box(body,'Tail lamp housing',.16,.36,.46,backX,rearY,z,mat.black,.045);
  const red=box(body,'Tail and brake lens',.074,.25,.30,backX-.10,rearY+.02,z,mat.red.clone(),.04);model.tail.push(red.material);const indicatorRear=box(body,'Rear turn signal',.075,.10,.21,backX-.102,rearY+.18,z,mat.amber.clone(),.02);model.signals.push({side,material:indicatorRear.material});
  const rev=box(body,'Reverse lamp',.077,.10,.14,backX-.106,rearY-.10,z+side*.14,mat.reverse.clone(),.02);model.reverse.push(rev.material);
 }
}
function truck(){
 const length=16.2,body=new C.Group(),m={body,length,wheels:[],lights:[],tail:[],reverse:[],beams:[]};
 body.name='Cobalt articulated tractor trailer';
 // Trailer and load-bearing structure.
 box(body,'Trailer chassis',11.85,.28,2.4,-1.88,.78,0,mat.chassis,.05);
 box(body,'Cargo box',11.92,2.54,2.50,-1.89,2.11,0,mat.blue,.10);
 box(body,'Trailer roof',12.0,.10,2.53,-1.89,3.42,0,mat.roof,.04);
 for(const side of [-1,1]){
  const z=side*1.26;
  box(body,'Top aluminum rail',11.91,.075,.06,-1.89,3.37,z,mat.silver,.022);
  box(body,'Lower aluminum rail',11.91,.09,.06,-1.89,.87,z,mat.silver,.021);
  for(const x of [-7.75,3.97])box(body,'Corner trim',.075,2.49,.06,x,2.11,z,mat.silver,.018);
  // long subtle ribs and under-run side protection
  for(let i=0;i<8;i++){const x=-7.1+i*1.45;box(body,'Panel joint',.018,2.35,.017,x,2.12,z,mat.darkBlue)}
  box(body,'Side under-run guard',4.45,.10,.12,.65,.59,side*1.05,mat.silver,.026);
  box(body,'Side skirt',3.92,.34,.08,.7,.64,side*1.15,mat.darkBlue,.04);
  for(let i=0;i<21;i++)box(body,'Reflective side conspicuity tape',.35,.048,.022,-7.48+i*.53,.99,z+side*.025,i%2?mat.white:mat.red,.005);
  for(const x of [-7.2,-3.5,0,3.55])box(body,'Amber side marker',.20,.09,.045,x,.93,z,mat.amber,.024);
  mark(body,-1.9,2.25,side*1.278,.94)
 }
 // Split rear doors, lock rods and under-run bumper.
 box(body,'Rear door left',.065,2.42,1.18,-7.89,2.1,-.61,mat.darkBlue,.025);
 box(body,'Rear door right',.065,2.42,1.18,-7.89,2.1,.61,mat.darkBlue,.025);
 for(const z of [-.88,-.32,.32,.88]){cyl(body,'Rear locking rod',.028,2.26,-7.95,2.12,z,mat.silver,'y',10);box(body,'Door latch',.13,.08,.23,-8.0,1.83,z,mat.silver,.015)}
 box(body,'Rear bumper',.18,.24,2.48,-7.93,.56,0,mat.chassis,.045);
 box(body,'Licence plate',.018,.18,.48,-8.036,.65,0,mat.silver,.012);
 const trailer=new C.Group();trailer.name='Independent trailer kingpin';trailer.position.x=3.5;body.updateMatrixWorld(true);const cargo=[...body.children];body.add(trailer);trailer.updateMatrixWorld(true);for(const mesh of cargo)trailer.attach(mesh);m.trailer=trailer;
 // Tractor main frame, exhaust tanks, steps.
 box(body,'Tractor frame',5.1,.43,1.95,4.91,.78,0,mat.chassis,.07);
 for(const side of [-1,1]){
  cyl(body,'Fuel tank',.35,1.65,4.45,.64,side*.94,mat.silver,'x',20);
  box(body,'Cab steps',1.17,.20,.44,5.58,.70,side*1.04,mat.chassis,.04);
  box(body,'Anti-slip step',.98,.055,.38,5.58,.82,side*1.05,mat.silver,.015);
 }
 // Rounded cab body, separate high-roof sleeper, windshield and side glazing.
 box(body,'Cab lower body',2.88,1.30,2.48,6.45,1.72,0,mat.blue,.21);
 box(body,'Cab rear skirt',1.02,.40,2.46,5.52,.86,0,mat.blue,.08);
 box(body,'Sleeper cab upper',2.63,1.51,2.40,6.31,2.81,0,mat.blue,.26);
 box(body,'Cab aerodynamic roof',2.46,.45,2.37,6.22,3.63,0,mat.roof,.20);
 box(body,'Front windshield seal',.15,1.17,2.22,7.633,2.84,0,mat.seal,.075,.12);
 box(body,'Front windshield glass',.082,1.04,2.10,7.717,2.845,0,mat.glass,.055,.12);
 box(body,'Windshield division',.10,.99,.05,7.77,2.84,0,mat.seal,.018,.12);
 for(const z of [-.50,.50]){const wiper=box(body,'Windshield wiper',.025,.62,.047,7.79,2.61,z,mat.black,.008);wiper.rotation.x=z<0?-.69:.69}
 box(body,'Front visor',.47,.15,2.23,7.57,3.43,0,mat.darkBlue,.055);
 for(const side of [-1,1]){
  const z=side*1.23;
  box(body,'Side window seal',1.37,1.02,.095,6.94,2.85,z,mat.seal,.09);
  box(body,'Side door glass',1.23,.88,.062,6.96,2.86,z+side*.056,mat.glass,.075);
  box(body,'Sleeper window',.57,.59,.064,5.65,2.86,z+side*.028,mat.glass,.08);
  box(body,'Door seam',.025,1.31,.028,6.19,1.67,z+.026*side,mat.darkBlue);
  box(body,'Door handle',.25,.066,.042,6.27,2.12,z+.04*side,mat.silver,.02);
  box(body,'Mirror support',.13,.09,.49,7.39,2.91,side*1.42,mat.black,.035);
  box(body,'Mirror housing',.22,.45,.28,7.39,2.83,side*1.65,mat.black,.07);
  box(body,'Rear-facing mirror',.028,.36,.19,7.27,2.83,side*1.65,mat.silver,.03);
 }
 box(body,'Grille surround',.19,1.02,1.88,7.87,1.67,0,mat.darkBlue,.15);
 box(body,'Radiator grille',.11,.90,1.72,7.995,1.67,0,mat.black,.085);
 for(let i=0;i<5;i++)box(body,'Grille slat',.06,.065,1.66,8.061,1.30+i*.18,0,i===0||i===4?mat.silver:mat.chassis,.017);
 box(body,'Lower front bumper',.30,.39,2.46,7.88, .77,0,mat.darkBlue,.10);
 box(body,'Front air intake',.12,.17,1.24,8.055,.79,0,mat.black,.045);
 mark(body,8.13,2.19,0,.34,true);
 for(const side of [-1,1])for(const x of [-6.54,-5.29,-4.04,3.51,6.72])wheel(m,x,side,x===6.72,.50,1.085,.36,x!==6.72);
 lamps(m,8.02,-7.96,1.15,.65,.96);
 body.updateMatrixWorld(true);for(const w of m.wheels)if(w.knuckle.position.x<0){trailer.attach(w.knuckle);trailer.attach(w.shadow)}for(const o of [...body.children])if(o.name==='Molded wheel arch trim'&&o.position.x<0)trailer.attach(o)
 for(const obj of [...body.children])if(obj.position.x<-6&&obj!==trailer)trailer.attach(obj);
 return m
}
function bus(){
 const length=12.8,body=new C.Group(),m={body,length,wheels:[],lights:[],tail:[],reverse:[],beams:[]};
 body.name='Cobalt premium intercity coach';
 box(body,'Coach underframe',11.95,.42,2.27,0,.68,0,mat.chassis,.10);
 box(body,'Coach lower shell',12.7,1.10,2.50,0,1.61,0,mat.blue,.18);
 for(const [a,b] of [[-6.32,-4.10],[-2.84,3.57],[4.87,6.32]])box(body,'Wheel-clearance side skirt',b-a,.53,2.47,(a+b)/2,.86,0,mat.blue,.095);
 box(body,'Continuous upper shell',12.6,1.54,2.46,-.015,2.78,0,mat.blue,.28);
 box(body,'Coach rounded roof',12.44,.30,2.40,-.02,3.62,0,mat.roof,.13);
 box(body,'Air conditioning cover',2.3,.17,1.62,-1.0,3.84,0,mat.darkBlue,.08);
 for(let i=0;i<7;i++)box(body,'Roof vent',.11,.025,1.15,-1.85+i*.28,3.94,0,mat.chassis,.007);
 for(const side of [-1,1]){
  const z=side*1.236;
  box(body,'Continuous black window surround',11.83,1.08,.082,-.14,2.82,z,mat.seal,.105);
  for(let i=0;i<8;i++){const x=-5.35+i*1.36;box(body,'Passenger window',1.27,.94,.065,x,2.82,z+.048*side,mat.glass,.063)}
  box(body,'Driver side glazing',1.00,1.08,.065,5.67,2.82,z+.05*side,mat.glass,.11);
  box(body,'Passenger entry door',.97,2.17,.060,5.42,1.83,z+.032*side,mat.darkBlue,.06);
  box(body,'Entry door glass upper',.79,.91,.042,5.42,2.45,z+.069*side,mat.glass,.07);
  box(body,'Entry door handle',.18,.07,.035,5.01,1.61,z+.10*side,mat.silver,.015);
  for(let i=0;i<4;i++){const x=-3.98+i*1.83;box(body,'Luggage bay',1.76,.80,.034,x,1.40,z+.035*side,mat.darkBlue,.034);box(body,'Luggage latch',.22,.07,.028,x,1.68,z+.058*side,mat.silver,.021)}
  box(body,'Body beltline',12.20,.065,.040,0,2.22,z+.03*side,mat.silver,.018);
  for(const [a,b] of [[-6,-4.15],[-2.8,3.55],[4.9,6]])box(body,'Lower sill',b-a,.07,.06,(a+b)/2,.87,z+.02*side,mat.darkBlue,.022);
  for(let i=0;i<7;i++)box(body,'Engine ventilation detail',.18,.07,.028,-5.73+i*.18,1.76,z+side*.025,mat.black,.008);
  for(const x of [-5.55,-2.1,1.1,4.05])box(body,'Amber marker',.20,.10,.044,x,.82,z+.025*side,mat.amber,.025);
  mark(body,-.7,1.78,z+.063*side,.72);
  box(body,'Mirror arm',.24,.10,.52,5.96,3.13,side*1.44,mat.black,.04);box(body,'Tall mirror pod',.24,.58,.26,6.07,3.01,side*1.67,mat.black,.075);box(body,'Mirror glass',.032,.47,.18,5.946,3.01,side*1.67,mat.silver,.03);
 }
 box(body,'Panoramic windshield seal',.18,1.55,2.22,6.18,2.75,0,mat.seal,.14,.14);
 box(body,'Panoramic curved windshield',.093,1.39,2.10,6.284,2.76,0,mat.glass,.12,.14);
 box(body,'Wiper left',.035,.48,.043,6.358,2.30,-.58,mat.black,.01,.14);
 box(body,'Wiper right',.035,.48,.043,6.358,2.30,.58,mat.black,.01,.14);
 box(body,'Front fascia',.21,.73,2.42,6.32,1.17,0,mat.darkBlue,.15);
 box(body,'Front chrome accent',.075,.063,1.55,6.448,1.45,0,mat.silver,.027);
 box(body,'Front intake',.095,.24,1.33,6.449,.91,0,mat.black,.05);
 mark(body,6.47,1.66,0,.30,true);
 box(body,'Rear glazing seal',.16,1.04,2.13,-6.30,2.79,0,mat.seal,.12,-.06);
 box(body,'Rear window',.093,.91,2.02,-6.41,2.79,0,mat.glass,.09,-.06);
 box(body,'Engine access panel',.08,.95,1.93,-6.42,1.49,0,mat.darkBlue,.055);
 for(let i=0;i<4;i++)box(body,'Rear ventilation slat',.05,.087,1.68,-6.48,1.35+i*.17,0,mat.black,.016);
 box(body,'Rear bumper',.23,.31,2.42,-6.29,.69,0,mat.darkBlue,.10);
 for(const side of [-1,1])for(const x of [-3.48,4.22])wheel(m,x,side,x===4.22,.52,1.08,.37,x!==4.22);
 lamps(m,6.40,-6.37,1.28,.93,.94);
 return m
}
function createModel(kind){if(!textures)textures={beam:flatTexture('beam'),shadow:flatTexture('shadow')};const m=kind==='truck'?truck():bus();const sm=new C.MeshBasicMaterial({map:textures.shadow,transparent:true,opacity:.30,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1});const shade=plane(m.body,'Body contact shadow',kind==='truck'?5.5:m.length*1.13,3.6,kind==='truck'?5.4:0,.004,0,sm);shade.renderOrder=1;if(m.trailer){const shadow=plane(m.trailer,'Body contact shadow',12.5,3.6,-5.5,.004,0,sm);shadow.renderOrder=1}m.hotspots=[];for(const [id,x,y,z] of [['steering',m.length*.35,1.7,1.40],['braking',m.length*.25,.65,-1.36],['driveline',0,1.2,1.4],['digital',m.length*.40,3.4,0]]){const gem=new C.Mesh(new C.SphereGeometry(.15,12,8),new C.MeshBasicMaterial({color:0x54dcff}));gem.position.set(x,y,z);gem.name='Technology hotspot';gem.userData.id=id;gem.visible=false;m.body.add(gem);m.hotspots.push(gem)}return m}
function createRenderer(canvas){const r=new C.WebGLRenderer({canvas,alpha:true,antialias:true,premultipliedAlpha:true,powerPreference:'high-performance'});r.outputColorSpace=C.SRGBColorSpace;r.toneMapping=C.ACESFilmicToneMapping;r.toneMappingExposure=1.24;r.setClearColor(0x000000,0);r.shadowMap.enabled=true;r.shadowMap.type=C.PCFSoftShadowMap;return r}
export class VehicleScene3D{
 constructor(canvas){
  this.canvas=canvas;try{this.renderer=createRenderer(canvas)}catch{this.renderer=new SoftwareRenderer(canvas)};this.scene=new C.Scene();this.camera=new C.PerspectiveCamera(41,1,.015,150);this.camera.position.set(.9,1.25,2.4);
  if(!this.renderer.software){const room=new RoomEnvironment(),pmrem=new C.PMREMGenerator(this.renderer);this.scene.environment=pmrem.fromScene(room,.04).texture;this.scene.environmentIntensity=1.05;room.dispose();pmrem.dispose();}
  this.models={truck:createModel('truck'),bus:createModel('bus')};
  for(const m of Object.values(this.models)){m.body.visible=false;this.scene.add(m.body)}
  // A world-space receiver follows the vehicle only to keep the shadow-map precision high.
  this.floor=new C.Mesh(new C.PlaneGeometry(1,1),new C.ShadowMaterial({color:0x15222d,opacity:.34,depthWrite:false}));this.floor.rotation.x=-Math.PI/2;this.floor.receiveShadow=true;this.floor.renderOrder=0;this.scene.add(this.floor);
  this.hemi=new C.HemisphereLight(0xdbeaff,0x63717e,2.25);this.scene.add(this.hemi);
  this.sun=new C.DirectionalLight(0xffeed4,2.25);this.sun.castShadow=true;this.sun.shadow.mapSize.set(2048,2048);this.sun.shadow.normalBias=.01;this.sun.shadow.bias=-.00015;this.scene.add(this.sun,this.sun.target);
  this.fill=new C.DirectionalLight(0x9ed5ff,1.20);this.scene.add(this.fill,this.fill.target);
  this.ring=new C.Mesh(new C.RingGeometry(.035,.044,40),new C.MeshBasicMaterial({color:0x5fe7ff,side:C.DoubleSide,transparent:true,opacity:.95}));this.ring.rotation.x=-Math.PI/2;this.ring.visible=false;this.scene.add(this.ring);
  this.course=new CourseScene(this.scene);this.effects=new C.Group();this.scene.add(this.effects);this.effects.visible=false;this.sparks=[];for(let i=0;i<36;i++){const mesh=new C.Mesh(new C.BoxGeometry(.032,.032,.032),new C.MeshBasicMaterial({color:i%3===0?0xffffff:0x27cfff}));this.effects.add(mesh);this.sparks.push(mesh)}
  this.target=new C.Vector3();this.previewCenter={x:0,z:0};this.size={w:0,h:0};this.lastMode='';
 }
 setSize(w,h){if(!w||!h||(!this.renderer.xr.isPresenting&&w===this.size.w&&h===this.size.h))return;this.size={w,h};this.renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.6));this.renderer.setSize(w,h,false)}
 setVehicle(state,kind,world,heading,length,ambient=1,travelScale=.70){
  for(const [key,m] of Object.entries(this.models))m.body.visible=key===kind;
  const m=this.models[kind],s=length/m.length;this.active=m;m.body.scale.setScalar(s);m.body.position.set(world.x,world.y+(state.height||0)*travelScale,world.z);m.body.rotation.set(state.roll||0,-heading,(state.slope||0)+(state.pitch||0)*.012,'YXZ');if(m.trailer)m.trailer.rotation.y=state.articulation||0;
  for(const h of m.hotspots){h.visible=!!state.technology;h.scale.setScalar(1+.18*Math.sin(state.simTime*5||0))}
  for(const w of m.wheels){const st=state.steer*Math.PI/180||0,inner=w.side===Math.sign(st),turn= Math.abs(st)>.001? Math.atan2(1,1/Math.tan(Math.abs(st))+(inner?-.15:.15))*Math.sign(st):0;w.knuckle.rotation.y=w.steer?-turn:0;w.spin.rotation.z=-state.wheelSpin*.035*travelScale/(w.r*s);w.shadow.rotation.z=w.steer?state.steer*Math.PI/180:0}
  const light=state.headlights==='off'?false:state.headlights&&state.headlights!=='auto'?true:state.ignition,high=state.headlights==='high';
  for(const l of m.lights)l.emissiveIntensity=light?(high?5:3.5):0;
  for(const l of m.fogs)l.emissiveIntensity=state.headlights==='fog'?3:0;
  for(const sig of m.signals){const blink=Math.floor((state.simTime||0)*2)%2===0,side=state.signal==='left'?-1:state.signal==='right'?1:0;sig.material.emissiveIntensity=blink&&(state.signal==='hazard'||side===sig.side)?5:.10}
  for(const l of m.tail)l.emissiveIntensity=state.brake?3.4:state.ignition?.65:0;
  for(const l of m.reverse)l.emissiveIntensity=state.ignition&&state.gear==='R'?2.9:0;
  for(const b of m.beams){b.visible=!!light;b.scale.x=high?1.55:1;b.scale.y=state.headlights==='fog'?1.4:1;b.material.opacity=Math.max(.40,Math.min(.88,1.05-ambient*.3))}
  this.floor.position.set(world.x,world.y-.0015*length,world.z);this.floor.scale.set(length*4.6,length*4.6,1);this.floor.visible=true;
  this.sun.target.position.set(world.x,world.y,world.z);this.sun.position.set(world.x-length*1.8,world.y+length*3.1,world.z+length*1.55);
  const ortho=this.sun.shadow.camera;ortho.left=ortho.bottom=-length*1.65;ortho.top=ortho.right=length*1.65;ortho.near=length*.06;ortho.far=length*7.6;ortho.updateProjectionMatrix();this.sun.shadow.normalBias=length*.0025;
  this.fill.target.position.copy(this.sun.target.position);this.fill.position.set(world.x+length*1.7,world.y+length*.95,world.z-length*2.2);
  this.hemi.intensity=state.night?.58:Math.max(1.15,ambient*2.1);this.sun.intensity=state.night?.65:Math.max(1.4,ambient*2.0);
  const t=state.reveal||0;this.effects.visible=t>0;this.effects.position.copy(m.body.position);this.effects.scale.setScalar(length);for(let i=0;i<this.sparks.length;i++){const a=i*2.399+t*4,r=(.12+t*.70)*((i%9+1)/9);this.sparks[i].position.set(Math.cos(a)*r,.03+t*.4+(i%7)*.028,Math.sin(a)*r);this.sparks[i].scale.setScalar(1.2-t*.5)}if(t>.70)m.body.visible=false;
  return m;
 }
 hideVehicle(){for(const m of Object.values(this.models))m.body.visible=false;this.floor.visible=false}
 resetCenter(){this.previewCenter={x:0,z:0}}
 centerOn(state){this.previewCenter={x:state.x*.70,z:state.z*.70}}
 renderPreview(state,kind,scale,orbit,elevation,w,h,pos,ambient){
  if(this.renderer.xr.isPresenting)return false;this.setSize(w,h);
  this.ring.visible=false;
  const len=scale/.48*1.23,world={x:state.x*.70,y:0,z:state.z*.70};
  this.setVehicle(state,kind,world,state.heading,len,ambient);this.course.update(state,.70,{x:0,y:0,z:0},0,this.renderer.software);
  const c=this.camera;c.matrixAutoUpdate=true;c.aspect=w/h;c.fov=41;c.near=.015;c.far=150;c.clearViewOffset();c.updateProjectionMatrix();
  const p=this.previewCenter,theta=.48+orbit,el=Math.max(.16,Math.min(1.35,elevation||.47)),horizontal=2.52*Math.cos(el);
  c.position.set(p.x+Math.sin(theta)*horizontal,2.52*Math.sin(el)+.12,p.z+Math.cos(theta)*horizontal);c.lookAt(p.x,.04,p.z);
  // Moving the preview anchor changes the camera crop, not the vehicle's coordinates.
  c.setViewOffset(w,h,(.5-pos.x)*w,(.55-pos.y)*h,w,h);c.updateMatrixWorld(true);
  this.beforeDraw?.(c);this.renderer.render(this.scene,c);this.lastMode='preview';
  return true;
 }
 renderMarker(desk,state,kind,scale,w,h,ambient){
  if(!desk.H||!desk.w||!desk.h||this.renderer.xr.isPresenting)return false;
  this.setSize(w,h);this.ring.visible=false;const pose=desk.pose(),{X,Y,Z,T,f,cx,cy}=pose;
  if(![...X,...Y,...Z,...T,f,cx,cy].every(Number.isFinite))return false;
  // CV coordinates: x right, y down, z forward. Three camera: x right, y up, z backwards.
  // Marker plane's +u maps to X, +v to world Z; normal -Z maps to world Y-up.
  const origin=T.map((v,i)=>v+.5*(X[i]+Y[i]));
  const view=new C.Matrix4().set(X[0],-Z[0],Y[0],origin[0], -X[1],Z[1],-Y[1],-origin[1], -X[2],Z[2],-Y[2],-origin[2], 0,0,0,1);
  const c=this.camera;c.matrixAutoUpdate=false;c.matrixWorld.copy(view).invert();c.matrixWorldInverse.copy(view);c.matrix.copy(c.matrixWorld);c.matrixWorldNeedsUpdate=false;
  const k=Math.max(w/desk.w,h/desk.h),px=cx*k+(w-desk.w*k)/2,py=cy*k+(h-desk.h*k)/2,fx=f*k,fy=f*k,near=.02,far=100;
  c.projectionMatrix.set(2*fx/w,0,1-2*px/w,0,0,2*fy/h,2*py/h-1,0,0,0,-(far+near)/(far-near),-2*far*near/(far-near),0,0,-1,0);c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
  const world={x:state.x*.82,y:0,z:state.z*.82};this.setVehicle(state,kind,world,state.heading,scale/.48*1.13,ambient,.82);this.course.update(state,.82,{x:0,y:0,z:0},0,this.renderer.software);
  this.beforeDraw?.(c);this.renderer.render(this.scene,c);this.lastMode='marker';return true;
 }
 renderXR(state,kind,scale,anchor,hit,time){
  if(anchor){const l=.18*scale/.48,heading=anchor.heading+state.heading,dx=state.x*.18,dz=state.z*.18,co=Math.cos(anchor.heading),si=Math.sin(anchor.heading);
   this.setVehicle(state,kind,{x:anchor.x+co*dx-si*dz,y:anchor.y,z:anchor.z+si*dx+co*dz},heading,l,1,.18);
   this.course.update(state,.18,anchor,anchor.heading,false);this.ring.visible=false;
  }else{this.hideVehicle();this.course.root.visible=false;this.effects.visible=false;this.ring.visible=!!hit;if(hit)this.ring.position.set(hit.x,hit.y+.003,hit.z)}
  this.camera.matrixAutoUpdate=true;this.camera.clearViewOffset();this.beforeDraw?.(this.camera);this.renderer.render(this.scene,this.camera);this.lastMode='native';
 }
 pickHotspot(x,y,w,h){if(!this.active)return null;this.scene.updateMatrixWorld(true);let nearest=null,distance=48;for(const hspot of this.active.hotspots){if(!hspot.visible)continue;const p=hspot.getWorldPosition(new C.Vector3()).project(this.camera);const d=Math.hypot((p.x*.5+.5)*w-x,(.5-p.y*.5)*h-y);if(p.z>-1&&p.z<1&&d<distance){nearest=hspot.userData.id;distance=d}}return nearest}
 isOutside(){if(!this.active||!this.active.body.visible)return false;const p=new C.Vector3().copy(this.active.body.position);p.y+=this.active.body.scale.x*.8;p.project(this.camera);return p.z>1||p.z<-1||Math.abs(p.x)>1.2||Math.abs(p.y)>1.2}
}

export class Spatial3D{
 constructor(callbacks,graphics){this.cb=callbacks;this.graphics=graphics;this.session=null;this.anchor=null;this.hit=null;this.lastHit=null;this.stableSince=null;this.latest=null;this.trackingLost=false}
 static async supported(){try{return !!navigator.xr&&await navigator.xr.isSessionSupported('immersive-ar')}catch{return false}}
 async start(){
  if(this.session)return;
  const renderer=this.graphics.renderer;let session;
  try{
   session=await navigator.xr.requestSession('immersive-ar',{requiredFeatures:['hit-test','dom-overlay'],domOverlay:{root:this.cb.getOverlay?.()||document.getElementById('experience')}});
   this.session=session;this.anchor=this.hit=this.lastHit=null;this.stableSince=null;this.trackingLost=false;
   renderer.xr.enabled=true;renderer.xr.setReferenceSpaceType('local');await renderer.xr.setSession(session);
   this.ref=renderer.xr.getReferenceSpace();
   const viewer=await session.requestReferenceSpace('viewer');this.source=await session.requestHitTestSource({space:viewer});
   session.addEventListener('end',()=>this.cleanup(),{once:true});session.addEventListener('select',()=>{if(!this.anchor)this.place()});
   document.documentElement.classList.add('xr-driving');this.cb.onStart();
   renderer.setAnimationLoop((t,f)=>this.frame(t,f))
  }catch(e){try{await session?.end()}catch{}this.cleanup();throw e}
 }
 place(){
  if(!this.hit||!this.latest||this.anchor)return false;const p=this.hit,cam=this.latest;
  // Start facing camera-right, on the physical plane. The frame is fixed; camera movement never changes it.
  const dx=cam.x-p.x,dz=cam.z-p.z,l=Math.hypot(dx,dz);
  const heading=l>.035?Math.atan2(-dx,dz):0;
  this.anchor={x:p.x,y:p.y,z:p.z,heading};this.cb.onPlace();return true
 }
 reset(){this.anchor=null;this.hit=null;this.lastHit=null;this.stableSince=null;this.cb.onScan()}
 async end(){const s=this.session;if(s)try{await s.end()}catch{this.cleanup()}}
 cleanup(){
  const alive=!!this.session;this.session=null;try{this.source?.cancel()}catch{}this.source=null;this.anchor=this.hit=null;this.graphics.renderer.setAnimationLoop(null);this.graphics.renderer.xr.enabled=false;this.graphics.size={w:0,h:0};document.documentElement.classList.remove('xr-driving');if(alive)this.cb.onEnd()
 }
 frame(t,f){
  if(!this.session||!f)return;
  try{
   const pose=f.getViewerPose(this.ref);if(!pose){if(!this.trackingLost){this.trackingLost=true;this.cb.onPoseLost?.()}return}
   this.trackingLost=false;this.latest=pose.transform.position;this.cb.onFrame?.(t);
   // Only look for surfaces until placed. Once placed, the vehicle location remains in world coordinates.
   if(!this.anchor){
    const hit=f.getHitTestResults(this.source).map(h=>h.getPose(this.ref)).find(p=>p&&Math.abs(p.transform.matrix[5])>.8&&p.transform.position.y<this.latest.y-.025);this.hit=hit?hit.transform.position:null;
    if(this.hit){const p=this.hit,n=this.lastHit;if(!n||Math.hypot(p.x-n.x,p.y-n.y,p.z-n.z)>.065)this.stableSince=t;this.lastHit={x:p.x,y:p.y,z:p.z};if(this.stableSince!==null&&t-this.stableSince>260)this.place()}
    else{this.lastHit=null;this.stableSince=null}
   }
   this.cb.onTracking(!!this.hit,!!this.anchor);
   this.graphics.renderXR(this.cb.getState(),this.cb.getVehicle(),this.cb.getScale(),this.anchor,this.hit,t);
   if(this.anchor){const camera=this.graphics.renderer.xr.getCamera().cameras[0]||this.graphics.renderer.xr.getCamera(),p=this.graphics.active.body.position.clone();p.y+=.025;p.project(camera);this.cb.onVisibility?.(p.z>=-1&&p.z<=1&&Math.abs(p.x)<=1.25&&Math.abs(p.y)<=1.25)}
  }catch(e){console.warn('3D surface AR stopped',e);this.end()}
 }
}
export {THREE,createModel};
