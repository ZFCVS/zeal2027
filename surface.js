"use strict";
// Marker-assisted 2D AR for camera browsers without immersive WebXR.
// A known square provides a physical coordinate system; all motion is projected onto its plane.
const DESK_BITS=[
"1111111",
"1100101",
"1010111",
"1001101",
"1110011",
"1011001",
"1111111"];
const deskDot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const deskNorm=a=>{const m=Math.hypot(...a)||1;return a.map(x=>x/m)};
const deskCross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function deskHomography(c){
 // Unit square to image, solve eight linear equations.
 const rows=[];[[0,0],[1,0],[1,1],[0,1]].forEach(([u,v],i)=>{const [x,y]=c[i];rows.push([u,v,1,0,0,0,-u*x,-v*x,x],[0,0,0,u,v,1,-u*y,-v*y,y])});
 for(let i=0;i<8;i++){let best=i;for(let j=i+1;j<8;j++)if(Math.abs(rows[j][i])>Math.abs(rows[best][i]))best=j;[rows[i],rows[best]]=[rows[best],rows[i]];const q=rows[i][i];if(Math.abs(q)<1e-8)return null;for(let k=i;k<9;k++)rows[i][k]/=q;for(let j=0;j<8;j++)if(j!==i){const f=rows[j][i];for(let k=i;k<9;k++)rows[j][k]-=f*rows[i][k]}}
 return rows.map(r=>r[8]);
}
function deskProject(h,u,v){const d=h[6]*u+h[7]*v+1;if(d<.05)return null;return [(h[0]*u+h[1]*v+h[2])/d,(h[3]*u+h[4]*v+h[5])/d]}
function deskQuad(points){
 const cross=(o,a,b)=>(a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0]);
 points.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);const lo=[],hi=[];
 for(const p of points){while(lo.length>1&&cross(lo.at(-2),lo.at(-1),p)<=0)lo.pop();lo.push(p)}
 for(let i=points.length-1;i>=0;i--){const p=points[i];while(hi.length>1&&cross(hi.at(-2),hi.at(-1),p)<=0)hi.pop();hi.push(p)}
 const hull=lo.slice(0,-1).concat(hi.slice(0,-1));if(hull.length<4)return null;
 while(hull.length>4){let k=0,min=Infinity;for(let i=0;i<hull.length;i++){const a=hull[(i+hull.length-1)%hull.length],b=hull[i],c=hull[(i+1)%hull.length],score=Math.abs(cross(a,b,c));if(score<min){min=score;k=i}}hull.splice(k,1)}
 return hull;
}
function deskDetect(gray,w,h){
 const hist=new Uint32Array(256);for(const x of gray)hist[x]++;
 let total=0;for(let i=0;i<256;i++)total+=i*hist[i];let n=0,sum=0,best=0,cut=100;
 for(let t=0;t<255;t++){n+=hist[t];sum+=t*hist[t];if(!n||n===gray.length)continue;const d=sum/n-(total-sum)/(gray.length-n),score=n*(gray.length-n)*d*d;if(score>best){best=score;cut=t}}
 cut=Math.min(185,Math.max(40,cut+8));
 const seen=new Uint8Array(w*h),queue=new Int32Array(w*h);let result=null;
 for(let start=0;start<gray.length;start++){
  if(seen[start]||gray[start]>cut)continue;seen[start]=1;let a=0,b=1;queue[0]=start;let minX=w,minY=h,maxX=0,maxY=0;const edge=[];
  while(a<b){const p=queue[a++],x=p%w,y=(p/w)|0;minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y);let boundary=false;
   const ns=[x>0?p-1:-1,x<w-1?p+1:-1,y>0?p-w:-1,y<h-1?p+w:-1];
   for(const q of ns){if(q<0||gray[q]>cut){boundary=true;continue}if(!seen[q]){seen[q]=1;queue[b++]=q}}
   if(boundary)edge.push([x,y]);
  }
  const bw=maxX-minX+1,bh=maxY-minY+1;
  if(b<180||bw<25||bh<22||bw/bh>4||bh/bw>4||minX<2||minY<2||maxX>=w-2||maxY>=h-2||b>gray.length*.62)continue;
  const quad=deskQuad(edge);if(!quad)continue;
  const area=Math.abs(quad.reduce((s,p,i)=>{const q=quad[(i+1)%4];return s+p[0]*q[1]-q[0]*p[1]},0))/2;
  if(area<500||area<b*.85||b/area<.26||b/area>.95)continue;
  for(let k=0;k<4;k++){
   const corners=quad.map((_,i)=>quad[(i+k)%4]),H=deskHomography(corners);if(!H)continue;let bad=0,borderBad=0,white=0,black=0,nw=0,nb=0;
   for(let y=0;y<7;y++)for(let x=0;x<7;x++){
    let v=0,n=0;for(const dy of [-.16,0,.16])for(const dx of [-.16,0,.16]){const p=deskProject(H,(x+.5+dx)/7,(y+.5+dy)/7);if(p){const px=Math.round(p[0]),py=Math.round(p[1]);if(px>=0&&py>=0&&px<w&&py<h){v+=gray[py*w+px];n++}}}
    v=n?v/n:255;const want=DESK_BITS[y][x]==="1";
    if(want){black+=v;nb++}else{white+=v;nw++}
    if((v<=cut)!==want){bad++;if(x===0||y===0||x===6||y===6)borderBad++}
   }
   if(bad<=3&&borderBad<=1&&white/nw-black/nb>46&&(!result||bad<result.bad||bad===result.bad&&area>result.area))result={corners,H,area,bad};
  }
 }
 return result;
}
class DeskSurface{
 constructor(){this.canvas=document.createElement("canvas");this.ctx=this.canvas.getContext("2d",{willReadFrequently:true});this.last=0;this.seenAt=-Infinity;this.corners=null;this.H=null;this.w=0;this.h=0;this.active=false}
 reset(){this.last=0;this.seenAt=-Infinity;this.corners=this.H=null}
 ready(now){return !!this.H&&now-this.seenAt<420}
 scan(video,now){
  if(!this.active||video.readyState<2||now-this.last<105)return;this.last=now;
  const ratio=Math.min(1,384/Math.max(video.videoWidth,video.videoHeight)),w=Math.round(video.videoWidth*ratio),h=Math.round(video.videoHeight*ratio);if(!w||!h)return;
  if(this.canvas.width!==w||this.canvas.height!==h){this.canvas.width=w;this.canvas.height=h;this.corners=null;this.H=null}
  this.w=w;this.h=h;
  try{this.ctx.drawImage(video,0,0,w,h);const rgba=this.ctx.getImageData(0,0,w,h).data,gray=new Uint8Array(w*h);for(let i=0;i<gray.length;i++)gray[i]=(rgba[i*4]*77+rgba[i*4+1]*150+rgba[i*4+2]*29)>>8;
   const r=deskDetect(gray,w,h);if(r){
    const snap=!this.corners||now-this.seenAt>420||Math.hypot(r.corners[0][0]-this.corners[0][0],r.corners[0][1]-this.corners[0][1])>w*.14;
    this.corners=r.corners.map((p,i)=>snap?p:p.map((v,j)=>this.corners[i][j]*.22+v*.78));this.H=deskHomography(this.corners);this.seenAt=now;
   }
  }catch{}
 }
 project(u,v,W,H){const p=deskProject(this.H,u,v);if(!p)return null;const s=Math.max(W/this.w,H/this.h);return [p[0]*s+(W-this.w*s)/2,p[1]*s+(H-this.h*s)/2]}
 pose(){
  const h=this.H,f=Math.max(this.w,this.h)*.92,cx=this.w/2,cy=this.h/2,K=(a,b,c)=>[(a-cx*c)/f,(b-cy*c)/f,c];
  const A=K(h[0],h[3],h[6]),B=K(h[1],h[4],h[7]),C=K(h[2],h[5],1),m=(Math.hypot(...A)+Math.hypot(...B))/2;
  const X=deskNorm(A),Y=deskNorm(B.map((q,i)=>q-deskDot(B,X)*X[i])),Z=deskCross(X,Y),T=C.map(q=>q/m);
  const eye=[-deskDot(T,X),-deskDot(T,Y),-deskDot(T,Z)];return {X,Y,Z,T,eye,f,cx,cy};
 }
 render(ctx,state,vehicle,views,size,W,H,lighting){
  const unit=.82,u=.5+state.x*unit,v=.5+state.z*unit,p=this.project(u,v,W,H);if(!p)return null;
  const pose=this.pose(),ex=pose.eye[0]-u,ey=pose.eye[1]-v,dist=Math.hypot(ex,ey);
  const tx=dist>.035?ex/dist:0,ty=dist>.035?ey/dist:1,rx=ty,ry=-tx;
  const angle=Math.atan2(Math.cos(state.heading)*tx+Math.sin(state.heading)*ty,Math.cos(state.heading)*rx+Math.sin(state.heading)*ry);
  const length=size/.48*1.15,a=this.project(u-rx*length/2,v-ry*length/2,W,H),b=this.project(u+rx*length/2,v+ry*length/2,W,H);if(!a||!b)return null;
  const len=Math.hypot(a[0]-b[0],a[1]-b[1]);if(!Number.isFinite(len)||len<8||len>W*1.7||p[0]<-len*.25||p[0]>W+len*.25||p[1]<0||p[1]>H+len*.12)return null;
  // Ground-space illumination uses the vehicle heading and desk homography; camera movement only changes projection.
  if(state.ignition){const f=Math.cos(state.heading),z=Math.sin(state.heading);drawHeadlightFootprints(ctx,(forward,lateral)=>this.project(u+f*forward-z*lateral,v+z*forward+f*lateral,W,H),length,lighting)}
  // Ground contact, cast onto the actual projected plane, independent of camera angle.
  const foot=[];for(let i=0;i<28;i++){const t=i/28*Math.PI*2,dx=Math.cos(t)*length*.48,dz=Math.sin(t)*length*.13;const x=u+Math.cos(state.heading)*dx-Math.sin(state.heading)*dz,y=v+Math.sin(state.heading)*dx+Math.cos(state.heading)*dz;foot.push(this.project(x,y,W,H))}
  if(foot.every(Boolean)){ctx.save();ctx.fillStyle="rgba(0,0,0,.34)";ctx.filter="blur("+Math.max(1,len*.022)+"px)";ctx.beginPath();foot.forEach((q,i)=>i?ctx.lineTo(...q):ctx.moveTo(...q));ctx.closePath();ctx.fill();ctx.restore()}
  // A photographic 2D billboard with its baseline anchored to the desk.
  const {X,Y,Z,T,f,cx,cy}=pose,sign=pose.eye[2]>0?1:-1,world=T.map((q,i)=>q+X[i]*u+Y[i]*v+Z[i]*sign*.22);
  const s=Math.max(W/this.w,H/this.h),top=[(world[0]/world[2]*f+cx)*s+(W-this.w*s)/2,(world[1]/world[2]*f+cy)*s+(H-this.h*s)/2];
  const tilt=world[2]>.05?Math.atan2(top[0]-p[0],p[1]-top[1]):0;
  ctx.save();ctx.translate(...p);ctx.rotate(Number.isFinite(tilt)?Math.max(-.75,Math.min(.75,tilt)):0);
  const painted=views.render(ctx,vehicle,state,angle,len,0,0,lighting,{shadow:false,noBeam:true});ctx.restore();
  return painted?angle:null;
 }
}
if(typeof window!=="undefined"){window.DeskSurface=DeskSurface;window.deskDetect=deskDetect;}
if(typeof module!=="undefined")module.exports={deskDetect,deskHomography,deskProject,DESK_BITS};
