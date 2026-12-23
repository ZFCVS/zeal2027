import * as T from './vendor/three.module.min.js';
import {RoundedBoxGeometry} from './vendor/RoundedBoxGeometry.js';
import {BRIDGE,GATES,LENGTH,HILL,BUMPS,MUD,surface,gateOpen,SEESAW,ICE,ROCKS,WIND,LEAP,rockHeight,seesawPitch} from './zeal-physics.js?v=22';
import {BUMP_HALF,BUMP_SEGMENTS,bumpHeight,AXLES,WHEEL_RADIUS} from './zeal-contact.js?v=22';
const C={blue:0x0057b7,cyan:0x00abe7,navy:0x000828,glass:0x132935,black:0x182028,silver:0xb4c4d0,white:0xe9f9ff,road:0x3c4954,edge:0x8c9aa1,wood:0xa77449,orange:0xff8b22,green:0x82a54c};
const materials=new Map();
function mat(col){if(!materials.has(col))materials.set(col,new T.MeshStandardMaterial({color:col,roughness:.69,metalness:col===C.silver?.35:.05}));return materials.get(col)}
function place(g,geometry,color,x,y,z){const m=new T.Mesh(geometry,typeof color==='number'?mat(color):color);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;g.add(m);return m}
function box(g,x,y,z,w,h,d,c,r=0){return place(g,r?new RoundedBoxGeometry(w,h,d,1,r):new T.BoxGeometry(w,h,d),c,x,y,z)}
function cyl(g,x,y,z,r,d,c,seg=12){return place(g,new T.CylinderGeometry(r,r,d,seg),c,x,y,z)}
function label(g,text,x,y,z,w,h,side=1,logo=false){const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=256;const p=canvas.getContext('2d');p.clearRect(0,0,1024,256);p.fillStyle='#ffffff';p.textBaseline='middle';const paint=(img)=>{p.clearRect(0,0,1024,256);p.fillStyle='white';p.textBaseline='middle';if(logo){if(img)p.drawImage(img,23,40,176,176);p.textAlign='left';p.font='500 72px ZFPrometo, sans-serif';p.fillText('Leap forward',230,89);p.fillText('with Zeal',230,171)}else{p.textAlign='center';p.font='500 144px ZFPrometo, sans-serif';p.fillText(text,512,128)}};paint(null);
 const tx=new T.CanvasTexture(canvas);tx.colorSpace=T.SRGBColorSpace;const m=place(g,new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:tx,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-4}),x,y,z);m.name='ZF theme badge';const refresh=img=>{paint(img);tx.needsUpdate=true};if(logo){const img=new Image();img.onload=()=>{document.fonts.ready.then(()=>refresh(img))};img.src='brand/zf-white.webp'}else document.fonts.ready.then(()=>refresh(null));if(side<0)m.rotation.y=Math.PI;return m}
function wheel(g,x,z,wheels){const holder=new T.Group();holder.position.set(x,WHEEL_RADIUS,z);g.add(holder);const obj=new T.Group();holder.add(obj);const tire=cyl(obj,0,0,0,.22,.16,C.black,14);tire.rotation.x=Math.PI/2;const rim=cyl(obj,0,0,Math.sign(z)*.085,.135,.025,C.silver,12);rim.rotation.x=Math.PI/2;const hub=cyl(obj,0,0,Math.sign(z)*.103,.056,.016,C.navy,8);hub.rotation.x=Math.PI/2;obj.userData.rest={x,y:WHEEL_RADIUS,z};wheels.push(obj)}
function lights(g,x,back=false){for(let s of [-1,1]){box(g,x,.46,s*.30,.045,.14,.24,back?0xdb1834:C.white,.018);if(!back)box(g,x+.01,.54,s*.29,.024,.028,.24,0xd5f6ff)}}
function markSide(g,kind,x,y,z,w,h){label(g,'',x,y,z,w,h,Math.sign(z),true)}
export function model(kind){
 const g=new T.Group(),wheels=[];const isTruck=kind==='truck';
 const l=isTruck?2.55:2.15; box(g,0,.28,0,l,.16,.72,C.black,.02);
 if(isTruck){
  box(g,.81,.71,0,.87,.72,.85,C.blue,.075);box(g,.82,1.085,0,.84,.12,.82,C.blue,.05);box(g,1.242,.86,0,.034,.31,.73,C.glass,.017);
  box(g,1.264,.40,0,.065,.24,.77,C.navy,.025);
  for(let j=0;j<3;j++)box(g,1.30,.35+j*.069,0,.025,.024,.50,C.silver);
  for(const side of [-1,1]){box(g,.89,.875,side*.432,.48,.29,.025,C.glass,.018);box(g,.83,.54,side*.434,.65,.12,.024,C.cyan);box(g,1.02,.83,side*.53,.11,.25,.13,C.black,.02);box(g,.52,.41,side*.415,.28,.17,.11,C.silver,.025);}
  box(g,-.49,.77,0,1.54,.84,.83,C.blue,.04);box(g,-.49,1.205,0,1.56,.05,.86,C.silver,.01);
  for(const side of [-1,1]){box(g,-.49,.47,side*.425,1.50,.15,.024,C.cyan);box(g,-.49,.555,side*.429,1.50,.026,.02,C.white);markSide(g,'truck',-.48,.82,side*.444,1.45,.36);box(g,-.56,.30,side*.385,1.05,.055,.05,C.silver)}
  box(g,-1.29,.78,0,.05,.79,.80,C.navy,.018);for(let i of [-1,1]){box(g,-1.32,.77,i*.20,.02,.72,.025,C.silver);box(g,-1.32,.65,i*.12,.03,.08,.04,C.silver)}
  for(const x of AXLES.truck)for(const s of [-1,1])wheel(g,x,s*.38,wheels);lights(g,1.30);lights(g,-1.32,true);
 }else{
  box(g,0,.70,0,2.17,.79,.83,C.blue,.07);box(g,0,1.12,0,2.10,.10,.80,C.blue,.04);box(g,-.25,1.21,0,.62,.12,.52,C.navy,.04);
  for(const side of [-1,1]){box(g,0,.89,side*.424,2.03,.34,.032,C.glass,.024);for(let i=0;i<5;i++)box(g,-.88+i*.40,.90,side*.449,.022,.32,.012,C.black);box(g,0,.46,side*.424,2.04,.24,.026,C.cyan);box(g,0,.595,side*.44,2.04,.026,.015,C.white);markSide(g,'bus',-.05,.49,side*.445,1.52,.25);box(g,.77,.70,side*.45,.21,.66,.022,C.black,.01);box(g,.77,.88,side*.463,.16,.30,.012,C.glass);box(g,1.01,.90,side*.54,.12,.20,.12,C.black,.02)}
  box(g,1.09,.88,0,.045,.37,.73,C.glass,.03);box(g,1.105,1.09,0,.025,.07,.66,C.black);box(g,-1.095,.90,0,.04,.26,.72,C.glass,.025);box(g,-1.1,.48,0,.05,.18,.74,C.navy,.02);lights(g,1.13);lights(g,-1.13,true);
  for(const x of AXLES.bus)for(const s of [-1,1])wheel(g,x,s*.38,wheels)
 }
 // Flat, subtle shadow follows the wheel footprint.
 const canvas=document.createElement('canvas');canvas.width=128;canvas.height=64;const c=canvas.getContext('2d');let grad=c.createRadialGradient(64,32,3,64,32,62);grad.addColorStop(0,'rgba(0,0,0,.7)');grad.addColorStop(1,'rgba(0,0,0,0)');c.fillStyle=grad;c.fillRect(0,0,128,64);const tx=new T.CanvasTexture(canvas);
 const sh=place(g,new T.PlaneGeometry(l*1.3,1.5),new T.MeshBasicMaterial({map:tx,transparent:true,opacity:.55,depthWrite:false}),0,.012,0);sh.rotation.x=-Math.PI/2;sh.name='Body contact shadow';return {body:g,wheels,length:l,shadow:sh};
}
export function environment(root){
 const roadWidth=1.84;
 // Precisely matching top surfaces: the road runs through the exact sample
 // coordinates used by wheel contact, without rotated-box gaps at slope joins.
 function strip(a,b,y1,y2,z1,z2,colour,depth=.24){if(b-a>1.26){const n=Math.ceil((b-a)/1.25);for(let i=0;i<n;i++){const f=i/n,g=(i+1)/n;strip(a+(b-a)*f,a+(b-a)*g,y1+(y2-y1)*f,y1+(y2-y1)*g,z1,z2,colour,depth)}return}const v=[a,y1,z1,b,y2,z1,b,y2,z2,a,y1,z2,a,y1-depth,z1,b,y2-depth,z1,b,y2-depth,z2,a,y1-depth,z2];const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(v,3));geo.setIndex([0,3,2,0,2,1,4,5,6,4,6,7,0,1,5,0,5,4,3,7,6,3,6,2,0,4,7,0,7,3,1,2,6,1,6,5]);geo.computeVertexNormals();return place(root,geo,colour,0,0,0)}
 function road(a,b,y1=0,y2=y1){const dx=b-a,dy=y2-y1;strip(a,b,y1,y2,-.92,.92,C.road);for(const side of [-1,1]){const z=side*.87;strip(a,b,y1+.012,y2+.012,z-.0375,z+.0375,C.edge,.035)}for(let x=a+.5;x<b-.3;x+=1.12){const y=y1+(y2-y1)*(x-a)/dx;strip(x-.24,x+.24,y-dy/dx*.24+.012,y+dy/dx*.24+.012,-.0225,.0225,C.white,.012)}}
 road(0,12);road(22,24);road(24,30,0,1.68);road(30,32,1.68,1.68);road(32,37,1.68,0);road(37,65);road(75,79);road(90,94);road(102,114);road(125,132);road(132,135,0,.72);road(138.5,141.5,.72,0);road(141.5,LENGTH+2);
 const balance=new T.Group();balance.position.set(70,0,0);root.add(balance);
 box(balance,0,-.10,0,10,.20,1.84,0x566a79);for(let x=-4.85;x<5;x+=.5){box(balance,x,.016,0,.28,.025,.055,C.white);for(const z of [-.87,.87])box(balance,x,.025,z,.48,.05,.06,C.orange)}
 box(root,70,-.37,0,1.1,.65,1.6,C.navy);box(root,70,-.66,0,10.5,.08,4,0x2189a4);
 strip(79,90,.006,.006,-.92,.92,0x8fdae9);for(let n=0;n<20;n++){let x=79.25+n*.53;box(root,x,.014,Math.sin(n*1.9)*.55,.35,.004,.045,0xe1faff)}
 for(let j=0;j<80;j++){let x=94+j*.1,x2=x+.1;for(let k=0;k<4;k++){let z=-.92+k*.46,z2=z+.46,y=rockHeight(x,z+.23),y2=rockHeight(x2,z+.23);strip(x,x2,y,y2,z,z2,0x776e61,.17)}}
 // Railway crossing has parallel tracks and sleepers across the driving lane.
 for(let z=-2.2;z<=2.2;z+=.28)box(root,108,.012,z,1.0,.022,.12,0x806347);
 for(const x of [107.65,108.35])box(root,x,.035,0,.055,.045,4.6,C.silver);
 const railwayLights=[];for(let z of [-1.15,1.15]){box(root,107,.58,z,.08,1.16,.08,C.navy);box(root,107,1.12,z,.34,.12,.1,C.white);railwayLights.push(box(root,107,1.26,z,.12,.1,.1,new T.MeshBasicMaterial({color:0xe54337})))}
 const windDeck=new T.Group();root.add(windDeck);box(windDeck,119.5,-.10,0,11,.2,1.84,0x586a79);box(root,119.5,-.63,0,11,.08,4.5,0x168bb0);
 const flags=[];for(let x=114.5;x<=125;x+=2.6){for(let z of [-.95,.95])box(windDeck,x,.26,z,.07,.52,.07,C.silver);box(root,x,.7,-1.3,.07,1.4,.07,C.navy);const flag=new T.Group();flag.position.set(x,1.33,-1.3);root.add(flag);box(flag,0,0,.3,.035,.2,.6,C.orange);flags.push(flag)}
 for(const z of [-.97,.97])box(windDeck,119.5,.45,z,11,.05,.05,C.silver);
 box(root,136.75,-.59,0,3.5,.12,4.3,0x168bb0);for(let x=130;x<135;x+=.55){let y=surface(x).y;box(root,x,y+.035,0,.18,.04,1.66,C.cyan)}
 for(let x=142;x<146;x+=.6)box(root,x,.02,0,.32,.02,.05,C.white);

 const water=box(root,17,-.55,0,10.6,.10,4.8,0x168bb0,.04);for(let i=0;i<18;i++)box(root,12.4+i*.54,-.486,Math.sin(i*2.4)*1.8,.32,.012,.065,0x7fe5ed);
 const bridge=new T.Group();bridge.position.set(17,0,0);root.add(bridge);
 for(let x=-4.9;x<5;x+=.29)box(bridge,x,-.055,0,.267,.12,1.68,C.wood,.012);
 for(const side of [-1,1]){for(let x=-4.8;x<=4.9;x+=2.4)box(bridge,x,.30,side*.87,.07,.64,.07,C.navy);for(let x=-3.6;x<4.9;x+=2.4){box(bridge,x,.55,side*.87,2.4,.025,.025,C.silver);box(bridge,x,.25,side*.87,2.4,.022,.022,C.silver)}}
 const gates=GATES.map((x,i)=>{const p=new T.Group();p.position.set(x,surface(x).y,0);root.add(p);for(const h of [-1,1]){box(p,0,.32,h*.94,.20,.64,.20,C.navy,.025);box(p,0,.63,h*.94,.15,.12,.16,C.orange,.025)}const arm=new T.Group();arm.position.set(0,.61,-.91);p.add(arm);box(arm,0,0,.92,.12,.17,1.84,C.white,.01);for(let j=0;j<5;j++)box(arm,.067,0,.20+j*.34,.024,.17,.18,C.orange);return arm});
 for(const x of BUMPS)for(let z=0;z<6;z++){const a=-.825+z*.275,b=a+.275,v=[],idx=[];for(let j=0;j<=BUMP_SEGMENTS;j++){const u=-BUMP_HALF+j*2*BUMP_HALF/BUMP_SEGMENTS,y=bumpHeight(u);v.push(x+u,y,a,x+u,y,b,x+u,0,a,x+u,0,b);if(j<BUMP_SEGMENTS){const i=j*4;idx.push(i,i+1,i+5,i,i+5,i+4,i,i+4,i+6,i,i+6,i+2,i+1,i+3,i+7,i+1,i+7,i+5)}}const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(v,3));geo.setIndex(idx);geo.computeVertexNormals();place(root,geo,z%2?C.orange:C.black,0,0,0)}
 box(root,(MUD[0]+MUD[1])/2,.014,0,MUD[1]-MUD[0],.025,1.65,0x74513a,.01);for(let i=0;i<12;i++)box(root,48.2+i*.39,.027,Math.sin(i*2.2)*.55,.23,.001,.22,0x4d392d,.01);
 for(let n=0;n<88;n++){const x=2+n*1.68;if(x>11&&x<23||x>64&&x<76||x>113&&x<126||x>134&&x<140)continue;const s=n%2?1:-1,z=s*(1.23+(n%3)*.22);const rock=place(root,new T.DodecahedronGeometry(.23+(n%4)*.06,0),n%3===0?C.green:0x647782,x,.14,z);rock.scale.y=.72;rock.rotation.y=n*.72}
 const finish=new T.Group();finish.position.set(LENGTH,0,0);root.add(finish);for(const s of [-1,1])box(finish,0,.87,s*1.12,.26,1.8,.30,C.navy,.035);box(finish,0,1.83,0,.34,.47,2.65,C.blue,.035);box(finish,-.185,1.60,0,.025,.045,2.52,C.cyan);
 const plate=new T.Group();plate.rotation.y=-Math.PI/2;plate.position.set(-.19,1.85,0);finish.add(plate);label(plate,'2027',0,0,0,1.85,.34);
 for(let j=0;j<8;j++)for(let i=0;i<2;i++)box(root,LENGTH-.3+j*.072,.013,-.81+i*.8,.07,.018,.78,(i+j)%2?C.black:C.white);
 const reveal=new T.Group();root.add(reveal);reveal.position.set(LENGTH-.35,2.55,0);reveal.rotation.y=-.58;reveal.visible=false;box(reveal,0,0,-.02,2.6,.65,.07,C.blue,.035);label(reveal,'',0,0,.028,2.48,.59,1,true);let revealedAt=0;
 const particles=new T.Group();root.add(particles);particles.visible=false;for(let i=0;i<45;i++)place(particles,new T.BoxGeometry(.045,.045,.045),i%3?C.cyan:C.white,0,0,0);
 const splash=new T.Group();root.add(splash);splash.visible=false;for(let i=0;i<26;i++)place(splash,new T.BoxGeometry(.07,.07,.07),i%2?0x8df4ff:0xe6ffff,0,0,0);
 return {bridge,balance,gates,particles,update(s){railwayLights.forEach(l=>l.material.color.setHex(s.passed[3]||gateOpen(s.t,3)?0x54eb83:0xe54337));if(!s.finished){revealedAt=0;reveal.visible=false}else{if(!revealedAt)revealedAt=performance.now();const elapsed=(performance.now()-revealedAt)/1000;reveal.visible=elapsed>.22;reveal.scale.setScalar(Math.min(1,.15+elapsed*2.1))}balance.rotation.z=s.x>=65&&s.x<75?seesawPitch(s.x):0;flags.forEach((f,i)=>{f.rotation.y=Math.sin(s.t*3+i)*.45});bridge.rotation.x=s.x>=BRIDGE[0]&&s.x<BRIDGE[1]?s.roll:Math.sin(s.t*1.8)*.008;gates.forEach((arm,i)=>{const open=s.passed[i]||gateOpen(s.t,i);arm.rotation.x+=((open?-Math.PI/2:0)-arm.rotation.x)*.2});splash.visible=s.fall>.55&&s.fall<1.7;if(splash.visible)splash.children.forEach((p,i)=>{let a=i*2.4,q=s.fall-.55;p.position.set(s.fallX+Math.cos(a)*q*1.2,-.46+Math.max(0,q*2.2-q*q*2.2)*(1+(i%3)*.2),1.25+Math.sin(a)*q*1.5)});particles.visible=s.finished;if(s.finished)particles.children.forEach((p,i)=>{let a=i*2.4,elapsed=Math.min(1.8,(performance.now()-revealedAt)/1000),rad=(.27+elapsed*.65)+((i*7)%13)*.055;p.position.set(LENGTH+Math.cos(a)*rad,1+(i%10)*.13+Math.sin(elapsed*2)*.4,Math.sin(a)*rad);p.rotation.set(i*.6,i,.2*i)})}};
}
